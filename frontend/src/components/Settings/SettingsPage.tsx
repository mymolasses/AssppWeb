import { useState, useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import Alert from '../common/Alert';
import Modal from '../common/Modal';
import { useAccountsStore } from '../../store/accounts';
import { useToastStore } from '../../store/toast';
import { useSettingsStore, type EntityType } from '../../store/settings';
import { apiGet } from '../../api/client';
import { encryptData, decryptData } from '../../utils/crypto';
import { APP_VERSION } from '../../utils/appVersion';
import { countryCodeMap } from '../../apple/config';
import type { Account } from '../../types';

interface ServerInfo {
  uptime?: number;
  buildCommit?: string;
  buildDate?: string;
  port?: number;
  dataDir?: string;
  publicBaseUrl?: string;
  disableHttpsRedirect?: boolean;
  autoCleanupDays?: number;
  autoCleanupMaxMB?: number;
  maxDownloadMB?: number;
  downloadThreads?: number;
}

const ACCOUNT_BACKUP_FORMAT = 'asspp.accounts';
const ACCOUNT_BACKUP_VERSION = 1;

interface AccountBackup {
  format: typeof ACCOUNT_BACKUP_FORMAT;
  version: typeof ACCOUNT_BACKUP_VERSION;
  accounts: Account[];
}

const entityTypes = [
  { value: 'iPhone', label: 'iPhone' },
  { value: 'iPad', label: 'iPad' },
  { value: 'macSoftware', label: 'Mac' },
];

function readBackupFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        resolve(result);
        return;
      }
      if (result && typeof (result as ArrayBuffer).byteLength === 'number') {
        resolve(new TextDecoder('utf-8').decode(new Uint8Array(result as ArrayBuffer)));
        return;
      }
      resolve('');
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error('Failed to read backup file'));
    };
    reader.onabort = () => {
      reject(new Error('Backup file read aborted'));
    };
    reader.readAsArrayBuffer(file);
  });
}

function parseImportedAccounts(parsed: unknown): Account[] {
  // Accept the current versioned backup envelope and legacy raw arrays.
  const rawAccounts = Array.isArray(parsed)
    ? parsed
    : parsed &&
        typeof parsed === 'object' &&
        (parsed as { format?: unknown }).format === ACCOUNT_BACKUP_FORMAT &&
        (parsed as { version?: unknown }).version === ACCOUNT_BACKUP_VERSION &&
        Array.isArray((parsed as { accounts?: unknown }).accounts)
      ? (parsed as { accounts: unknown[] }).accounts
      : null;

  if (!rawAccounts) {
    throw new Error('Invalid format');
  }

  const deduplicated = new Map<string, Account>();
  for (const item of rawAccounts) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const email = typeof record.email === 'string' ? record.email.trim() : '';
    if (!email) continue;

    const cookies = Array.isArray(record.cookies)
      ? record.cookies
      : Array.isArray(record.cookie)
        ? record.cookie
        : [];

    deduplicated.set(email.toLowerCase(), {
      ...(record as unknown as Account),
      email,
      cookies,
    });
  }

  const valid = Array.from(deduplicated.values());
  if (valid.length === 0) {
    throw new Error('No valid accounts found');
  }
  return valid;
}

export default function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { accounts, loadAccounts, addAccount, updateAccount, removeAccount } =
    useAccountsStore();
  const { defaultCountry, defaultEntity, setDefaultCountry, setDefaultEntity } =
    useSettingsStore();
  const addToast = useToastStore((s) => s.addToast);

  const [serverInfo, setServerInfo] = useState<ServerInfo | null>(null);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportPassword, setExportPassword] = useState('');
  const [exportConfirmPassword, setExportConfirmPassword] = useState('');

  const importReadSeqRef = useRef(0);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importReading, setImportReading] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importFileError, setImportFileError] = useState('');
  const [importPassword, setImportPassword] = useState('');
  const [importFileData, setImportFileData] = useState('');

  const [conflictModalOpen, setConflictModalOpen] = useState(false);
  const [pendingAccounts, setPendingAccounts] = useState<Account[]>([]);
  const [conflictStats, setConflictStats] = useState({ conflict: 0, new: 0 });

  useEffect(() => {
    apiGet<ServerInfo>('/api/settings')
      .then(setServerInfo)
      .catch(() => setServerInfo(null));
  }, []);

  const sortedCountries = Object.keys(countryCodeMap).sort((a, b) =>
    t(`countries.${a}`, a).localeCompare(t(`countries.${b}`, b)),
  );

  const closeImportModal = () => {
    importReadSeqRef.current += 1;
    setImportModalOpen(false);
    setImportReading(false);
    setImportFileName('');
    setImportFileError('');
    setImportPassword('');
    setImportFileData('');
  };

  const handleExport = async () => {
    if (!exportPassword || !exportConfirmPassword) return;
    if (exportPassword !== exportConfirmPassword) {
      addToast(t('settings.data.passwordMismatch'), 'error');
      return;
    }
    try {
      const backup: AccountBackup = {
        format: ACCOUNT_BACKUP_FORMAT,
        version: ACCOUNT_BACKUP_VERSION,
        accounts,
      };
      const encrypted = await encryptData(backup, exportPassword);
      // Use a binary content type so browsers keep the .enc suffix instead of
      // appending .txt based on text/plain.
      const blob = new Blob([encrypted], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'asspp-accounts.backup.enc';
      a.click();
      URL.revokeObjectURL(url);

      setExportModalOpen(false);
      setExportPassword('');
      setExportConfirmPassword('');
      addToast(t('settings.data.exportSuccess'), 'success');
    } catch {
      addToast(t('settings.data.exportFailed'), 'error');
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    const readSeq = ++importReadSeqRef.current;
    setImportFileName(file.name);
    setImportFileData('');
    setImportFileError('');
    setImportPassword('');
    setImportReading(true);
    setImportModalOpen(true);

    try {
      const content = await readBackupFile(file);
      if (importReadSeqRef.current !== readSeq) return;
      if (!content.trim()) {
        throw new Error('Empty backup file');
      }
      setImportFileData(content);
    } catch {
      if (importReadSeqRef.current !== readSeq) return;
      const message = t('settings.data.importReadFailed');
      setImportFileError(message);
      addToast(message, 'error');
    } finally {
      if (importReadSeqRef.current === readSeq) {
        setImportReading(false);
      }
      // Reset only after FileReader finishes so iOS Safari/PWA does not revoke
      // the temporary security-scoped file reference mid-read.
      input.value = '';
    }
  };

  const handleImport = async () => {
    if (importReading || !importFileData || !importPassword) return;
    try {
      const parsed = await decryptData(importFileData, importPassword);
      const valid = parseImportedAccounts(parsed);

      await loadAccounts();
      const currentAccounts = useAccountsStore.getState().accounts;

      if (currentAccounts.length === 0) {
        for (const acc of valid) {
          await addAccount(acc);
        }
        addToast(t('settings.data.importSuccess'), 'success');
        closeImportModal();
      } else {
        const existingLower = new Set(
          currentAccounts.map((a) => a.email.toLowerCase()),
        );
        let conflictCount = 0;
        let newCount = 0;
        valid.forEach((imported) => {
          if (existingLower.has(imported.email.toLowerCase())) conflictCount++;
          else newCount++;
        });

        if (conflictCount > 0) {
          setConflictStats({ conflict: conflictCount, new: newCount });
          setPendingAccounts(valid);
          closeImportModal();
          setConflictModalOpen(true);
        } else {
          for (const acc of valid) {
            await addAccount(acc);
          }
          addToast(t('settings.data.importSuccess'), 'success');
          closeImportModal();
        }
      }
    } catch {
      addToast(t('settings.data.incorrectPassword'), 'error');
    }
  };

  const handleResolveConflict = async (overwrite: boolean) => {
    const currentAccounts = useAccountsStore.getState().accounts;
    const existingByLower = new Map(
      currentAccounts.map((a) => [a.email.toLowerCase(), a]),
    );
    for (const imported of pendingAccounts) {
      const existing = existingByLower.get(imported.email.toLowerCase());
      if (existing) {
        if (overwrite) {
          if (existing.email !== imported.email) {
            await removeAccount(existing.email);
            await addAccount(imported);
          } else {
            await updateAccount(imported);
          }
        }
      } else {
        await addAccount(imported);
      }
    }
    setConflictModalOpen(false);
    setPendingAccounts([]);
    addToast(t('settings.data.importSuccess'), 'success');
  };

  return (
    <PageContainer title={t('settings.title')}>
      <p className="mb-5 text-sm tabular-nums text-[#6E6E73] dark:text-[#A1A1A6]">AssppWeb v{APP_VERSION}</p>
      <div className="min-w-0 space-y-4 @3xl:space-y-6">
        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-12 @3xl:gap-6">
          <section className="bento-card min-w-0 p-5 sm:p-6 @3xl:col-span-4">
            <h2 className="mb-4 text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
              {t('settings.language.title')}
            </h2>
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="language"
                  className="mb-1.5 block text-sm font-medium text-[#515154] dark:text-[#D1D1D6]"
                >
                  {t('settings.language.label')}
                </label>
                <select
                  id="language"
                  value={i18n.resolvedLanguage || 'en-US'}
                  onChange={async (e) => {
                    const newLang = e.target.value;
                    await i18n.changeLanguage(newLang);
                    addToast(t('settings.language.changed'), 'success');
                  }}
                  className="bento-field block w-full min-w-0 max-w-full truncate px-3.5 py-2.5 text-[15px] transition-colors"
                >
                  <option value="en-US">English (US)</option>
                  <option value="zh-CN">简体中文</option>
                  <option value="zh-TW">繁體中文</option>
                  <option value="ja">日本語</option>
                  <option value="ko">한국어</option>
                  <option value="ru">Русский</option>
                </select>
              </div>
            </div>
          </section>

          <section className="bento-card min-w-0 p-5 sm:p-6 @3xl:col-span-8">
            <h2 className="mb-4 text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
              {t('settings.defaults.title')}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="country"
                  className="mb-1.5 block text-sm font-medium text-[#515154] dark:text-[#D1D1D6]"
                >
                  {t('settings.defaults.country')}
                </label>
                <select
                  id="country"
                  value={defaultCountry}
                  onChange={(e) => {
                    setDefaultCountry(e.target.value);
                    addToast(t('settings.defaults.countryChanged'), 'success');
                  }}
                  className="bento-field block w-full min-w-0 max-w-full truncate px-3.5 py-2.5 text-[15px] transition-colors"
                >
                  {sortedCountries.map((code) => (
                    <option key={code} value={code}>
                      {t(`countries.${code}`, code)} ({code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="entity"
                  className="mb-1.5 block text-sm font-medium text-[#515154] dark:text-[#D1D1D6]"
                >
                  {t('settings.defaults.entity')}
                </label>
                <select
                  id="entity"
                  value={defaultEntity}
                  onChange={(e) => {
                    setDefaultEntity(e.target.value as EntityType);
                    addToast(t('settings.defaults.entityChanged'), 'success');
                  }}
                  className="bento-field block w-full min-w-0 max-w-full truncate px-3.5 py-2.5 text-[15px] transition-colors"
                >
                  {entityTypes.map((et) => (
                    <option key={et.value} value={et.value}>
                      {et.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>
        </div>

        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-12 @3xl:gap-6">
          <section className="bento-card min-w-0 p-5 sm:p-6 @3xl:col-span-7">
            <h2 className="mb-4 text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
              {t('settings.server.title')}
            </h2>
          {serverInfo ? (
            <div className="min-w-0 space-y-6">
              <dl className="min-w-0 divide-y divide-gray-100 dark:divide-gray-800">
                {serverInfo.uptime != null && (
                  <SettingsInfoRow label={t('settings.server.uptime')}>
                    {formatUptime(serverInfo.uptime)}
                  </SettingsInfoRow>
                )}
              </dl>

              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
                  {t('settings.server.configuration')}
                </h3>
                <dl className="min-w-0 divide-y divide-gray-100 border-y border-gray-100 dark:divide-gray-800 dark:border-gray-800">
                  <SettingsInfoRow label="PORT" mono>
                    {serverInfo.port}
                  </SettingsInfoRow>
                  <SettingsInfoRow
                    label="DATA_DIR"
                    mono
                    valueTitle={serverInfo.dataDir}
                  >
                    {serverInfo.dataDir}
                  </SettingsInfoRow>
                  <SettingsInfoRow
                    label="PUBLIC_BASE_URL"
                    mono
                    valueTitle={serverInfo.publicBaseUrl || undefined}
                  >
                    {serverInfo.publicBaseUrl || (
                      <span className="italic text-gray-400 dark:text-gray-500">
                        {t('settings.server.notSet')}
                      </span>
                    )}
                  </SettingsInfoRow>
                  <SettingsInfoRow
                    label="UNSAFE_DANGEROUSLY_DISABLE_HTTPS_REDIRECT"
                    mono
                  >
                    {serverInfo.disableHttpsRedirect
                      ? t('settings.server.enabled')
                      : t('settings.server.disabled')}
                  </SettingsInfoRow>
                  <SettingsInfoRow label="AUTO_CLEANUP_DAYS" mono>
                    {serverInfo.autoCleanupDays ||
                      t('settings.server.disabled')}
                  </SettingsInfoRow>
                  <SettingsInfoRow label="AUTO_CLEANUP_MAX_MB" mono>
                    {serverInfo.autoCleanupMaxMB ||
                      t('settings.server.disabled')}
                  </SettingsInfoRow>
                  <SettingsInfoRow label="MAX_DOWNLOAD_MB" mono>
                    {serverInfo.maxDownloadMB || t('settings.server.disabled')}
                  </SettingsInfoRow>
                  <SettingsInfoRow label="DOWNLOAD_THREADS" mono>
                    {serverInfo.downloadThreads ?? 8}
                  </SettingsInfoRow>
                </dl>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t('settings.server.offline')}
            </p>
          )}
        </section>

          <section className="bento-card flex min-w-0 flex-col justify-between p-5 sm:p-6 @3xl:col-span-5">
            <div>
              <h2 className="mb-2 text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                {t('settings.data.title')}
              </h2>
              <p className="mb-5 text-sm leading-6 text-[#515154] dark:text-[#A1A1A6]">
                {t('settings.data.description')}
              </p>

              <div className="mb-5 grid w-full min-w-0 grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setExportModalOpen(true)}
                  className="bento-btn-primary w-full min-w-0 whitespace-normal break-words px-4 py-2 text-center text-sm transition-colors"
                >
                  {t('settings.data.exportBtn')}
                </button>
                <label className="bento-btn-secondary relative w-full min-w-0 cursor-pointer whitespace-normal break-words px-4 py-2 text-center text-sm transition-colors focus-within:ring-2 focus-within:ring-[#0071E3]/35">
                  <span>{t('settings.data.importBtn')}</span>
                  <input
                    type="file"
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    onChange={handleFileSelect}
                  />
                </label>
              </div>
            </div>

            <button
              onClick={() => {
                if (!confirm(t('settings.data.confirm'))) return;
                localStorage.clear();
                indexedDB.deleteDatabase('asspp-accounts');
                addToast(t('settings.data.cleared'), 'success');
                setTimeout(() => {
                  window.location.href = '/';
                }, 1000);
              }}
              className="inline-flex min-h-11 w-full min-w-0 items-center justify-center whitespace-normal break-words rounded-full border border-red-500/25 bg-red-50/70 px-4 py-2 text-center text-sm font-medium text-red-600 transition-colors hover:bg-red-100/80 dark:border-red-500/30 dark:bg-red-950/35 dark:text-red-400 dark:hover:bg-red-950/60"
            >
              {t('settings.data.button')}
            </button>
          </section>
        </div>

        <section className="bento-card min-w-0 p-5 sm:p-6">
          <h2 className="mb-2 text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            {t('settings.about.title')}
          </h2>
          <p className="text-sm leading-6 text-gray-600 dark:text-gray-400">
            {t('settings.about.description')}
          </p>
          {serverInfo && (
            <dl className="mt-3 min-w-0 divide-y divide-gray-100 dark:divide-gray-800">
              {serverInfo.buildCommit &&
                serverInfo.buildCommit !== 'unknown' && (
                  <SettingsInfoRow
                    label={t('settings.about.buildCommit')}
                    mono
                    compact
                    valueTitle={serverInfo.buildCommit}
                  >
                    {serverInfo.buildCommit}
                  </SettingsInfoRow>
                )}
              {serverInfo.buildDate && serverInfo.buildDate !== 'unknown' && (
                <SettingsInfoRow
                  label={t('settings.about.buildDate')}
                  compact
                  valueTitle={serverInfo.buildDate}
                >
                  {new Date(serverInfo.buildDate).toLocaleString()}
                </SettingsInfoRow>
              )}
            </dl>
          )}
        </section>
      </div>

      <Modal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        title={t('settings.data.exportBtn')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleExport();
          }}
        >
          <div className="min-w-0 space-y-4">
            <div className="min-w-0">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('settings.data.passwordPrompt')}
              </label>
              <input
                type="password"
                value={exportPassword}
                onChange={(e) => setExportPassword(e.target.value)}
                className="bento-field block w-full min-w-0 max-w-full px-3.5 py-2.5 text-base transition-colors"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-sm font-medium text-[#515154] dark:text-[#D1D1D6] mb-1">
                {t('settings.data.passwordConfirm')}
              </label>
              <input
                type="password"
                value={exportConfirmPassword}
                onChange={(e) => setExportConfirmPassword(e.target.value)}
                className="bento-field block w-full min-w-0 max-w-full px-3.5 py-2.5 text-base transition-colors"
              />
            </div>
          </div>
          <div className="mt-6 grid min-w-0 grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:justify-end sm:gap-3">
            <button
              type="button"
              onClick={() => setExportModalOpen(false)}
              className="bento-btn-secondary min-w-0 whitespace-normal break-words px-5 py-2 text-sm transition-colors sm:w-auto"
            >
              {t('settings.data.cancel')}
            </button>
            <button
              type="submit"
              disabled={!exportPassword || !exportConfirmPassword}
              className="bento-btn-primary min-w-0 whitespace-normal break-words px-5 py-2 text-sm transition-colors sm:w-auto"
            >
              {t('settings.data.confirmBtn')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={importModalOpen}
        onClose={closeImportModal}
        title={t('settings.data.importBtn')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleImport();
          }}
        >
          <div className="min-w-0 space-y-4">
            <label className="bento-subcard relative flex min-h-11 w-full min-w-0 cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-sm text-[#1D1D1F] transition-colors hover:bg-[#ECECF0] focus-within:ring-2 focus-within:ring-[#0071E3]/35 dark:text-[#F5F5F7] dark:hover:bg-[#2F2F35]">
              <span className="min-w-0 truncate">
                {importFileName || t('settings.data.chooseFile')}
              </span>
              <span className="shrink-0 text-xs font-medium text-[#0071E3] dark:text-[#2997FF]">
                {t('settings.data.chooseFile')}
              </span>
              <input
                type="file"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                onChange={handleFileSelect}
              />
            </label>
            {importReading && (
              <p className="text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                {t('settings.data.readingFile')}
              </p>
            )}
            {importFileError && <Alert type="error">{importFileError}</Alert>}
            <div className="min-w-0">
              <label
                htmlFor="import-backup-password"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                {t('settings.data.passwordPrompt')}
              </label>
              <input
                id="import-backup-password"
                type="password"
                value={importPassword}
                onChange={(e) => setImportPassword(e.target.value)}
                autoFocus
                className="bento-field block w-full min-w-0 max-w-full px-3.5 py-2.5 text-base transition-colors"
              />
            </div>
          </div>
          <div className="mt-6 grid min-w-0 grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:justify-end sm:gap-3">
            <button
              type="button"
              onClick={closeImportModal}
              className="bento-btn-secondary min-w-0 whitespace-normal break-words px-5 py-2 text-sm transition-colors sm:w-auto"
            >
              {t('settings.data.cancel')}
            </button>
            <button
              type="submit"
              disabled={importReading || !importFileData || !importPassword}
              className="bento-btn-primary min-w-0 whitespace-normal break-words px-5 py-2 text-sm transition-colors sm:w-auto"
            >
              {t('settings.data.confirmBtn')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={conflictModalOpen}
        onClose={() => setConflictModalOpen(false)}
        title={t('settings.data.conflictTitle')}
      >
        <p className="mb-6 min-w-0 break-words text-sm leading-6 text-gray-700 dark:text-gray-300">
          {t('settings.data.conflictDesc', {
            conflict: conflictStats.conflict,
            new: conflictStats.new,
          })}
        </p>
        <div className="flex min-w-0 flex-col gap-2.5">
          <button
            onClick={() => handleResolveConflict(true)}
            className="inline-flex min-h-11 w-full min-w-0 items-center justify-center whitespace-normal break-words rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700"
          >
            {t('settings.data.conflictOverwrite')}
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => handleResolveConflict(false)}
              className="bento-btn-primary min-w-0 whitespace-normal break-words px-3 py-2 text-xs transition-colors sm:text-sm"
            >
              {t('settings.data.conflictSkip')}
            </button>
            <button
              onClick={() => setConflictModalOpen(false)}
              className="bento-btn-secondary min-w-0 whitespace-normal break-words px-3 py-2 text-xs transition-colors sm:text-sm"
            >
              {t('settings.data.cancel')}
            </button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}

function SettingsInfoRow({
  label,
  children,
  mono = false,
  compact = false,
  valueTitle,
}: {
  label: string;
  children: ReactNode;
  mono?: boolean;
  compact?: boolean;
  valueTitle?: string;
}) {
  const labelSize = compact ? 'text-xs' : 'text-sm';
  const valueSize = compact ? 'text-xs' : 'text-sm';

  return (
    <div className="grid min-w-0 grid-cols-1 gap-1 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] sm:items-start sm:gap-6">
      <dt
        className={`${labelSize} min-w-0 break-all font-medium text-gray-500 dark:text-gray-400`}
      >
        {label}
      </dt>
      <dd
        title={valueTitle}
        className={`${valueSize} min-w-0 max-w-full whitespace-pre-wrap break-all text-gray-900 sm:text-right dark:text-gray-200 ${
          mono ? 'font-mono' : ''
        }`}
      >
        {children}
      </dd>
    </div>
  );
}

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const parts: string[] = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0) parts.push(`${h}h`);
  parts.push(`${m}m`);
  return parts.join(' ');
}
