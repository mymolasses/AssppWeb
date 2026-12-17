import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import AppIcon from '../common/AppIcon';
import { useAccounts } from '../../hooks/useAccounts';
import { useDownloadAction } from '../../hooks/useDownloadAction';
import { useToastStore } from '../../store/toast';
import { useUiPreferencesStore } from '../../store/uiPreferences';
import { useSettingsStore } from '../../store/settings';
import { listVersions } from '../../apple/versionFinder';
import { getVersionMetadata } from '../../apple/versionLookup';
import { usesNativeStore } from '../../apple/nativeStore';
import { getErrorMessage } from '../../utils/error';
import { preferredAccountEmail } from '../../utils/accountSelection';
import type { Software, VersionMetadata } from '../../types';

export default function VersionHistory() {
  const location = useLocation();
  const { accounts, updateAccount } = useAccounts();
  const { selectedAccountEmail, setSelectedAccountEmail } =
    useUiPreferencesStore();
  const { defaultCountry } = useSettingsStore();
  const { t } = useTranslation();
  const addToast = useToastStore((s) => s.addToast);
  const { startDownload, toastDownloadError } = useDownloadAction();

  const state = location.state as { app?: Software; country?: string };
  const stateApp = state?.app;
  const country = state?.country ?? defaultCountry ?? 'US';

  const [app] = useState<Software | null>(stateApp ?? null);
  const [selectedAccount, setSelectedAccount] = useState(selectedAccountEmail);
  const [versions, setVersions] = useState<string[]>([]);
  const [versionMeta, setVersionMeta] = useState<
    Record<string, VersionMetadata>
  >({});
  const [loading, setLoading] = useState(false);
  const [loadingMeta, setLoadingMeta] = useState<Record<string, boolean>>({});
  const [downloadingVersion, setDownloadingVersion] = useState<string | null>(
    null,
  );
  const lastAutoLoadedKey = useRef('');
  const appliedInitialAccount = useRef(false);

  const account = accounts.find((a) => a.email === selectedAccount);

  useEffect(() => {
    if (accounts.length > 0) {
      const selectedStillExists = accounts.some(
        (a) => a.email === selectedAccount,
      );
      if (appliedInitialAccount.current && selectedStillExists) return;

      const nextAccount = preferredAccountEmail(
        accounts,
        selectedAccountEmail,
        country,
      );
      appliedInitialAccount.current = true;
      if (nextAccount === selectedAccount) return;
      setSelectedAccount(nextAccount);
      setSelectedAccountEmail(nextAccount);
    }
  }, [
    accounts,
    country,
    selectedAccount,
    selectedAccountEmail,
    setSelectedAccountEmail,
  ]);

  const loadVersions = useCallback(async () => {
    if (!account || !app) return;
    setLoading(true);
    try {
      const result = await listVersions(account, app);
      setVersions(result.versions);
      if (!usesNativeStore(account)) {
        await updateAccount({ ...account, cookies: result.updatedCookies });
      }
    } catch (e) {
      addToast(getErrorMessage(e, t('search.versions.loadFailed')), 'error');
    } finally {
      setLoading(false);
    }
  }, [account, addToast, app, t, updateAccount]);

  useEffect(() => {
    if (!account || !app) return;
    const key = `${account.email}:${app.id}`;
    if (lastAutoLoadedKey.current === key) return;
    lastAutoLoadedKey.current = key;
    setVersions([]);
    setVersionMeta({});
    loadVersions();
  }, [account, app, loadVersions]);

  async function handleLoadMeta(versionId: string) {
    if (!account || !app || versionMeta[versionId]) return;
    setLoadingMeta((prev) => ({ ...prev, [versionId]: true }));
    try {
      const result = await getVersionMetadata(account, app, versionId);
      setVersionMeta((prev) => ({ ...prev, [versionId]: result.metadata }));
      if (!usesNativeStore(account)) {
        await updateAccount({ ...account, cookies: result.updatedCookies });
      }
    } catch {
      // Keep the version ID visible if Apple does not return metadata.
    } finally {
      setLoadingMeta((prev) => ({ ...prev, [versionId]: false }));
    }
  }

  async function handleDownloadVersion(versionId: string) {
    if (!account || !app) return;
    setDownloadingVersion(versionId);
    try {
      await startDownload(account, app, versionId);
    } catch (e) {
      toastDownloadError(account, app, e);
    } finally {
      setDownloadingVersion(null);
    }
  }

  if (!app) {
    return (
      <PageContainer title={t('search.versions.title')}>
        <p className="text-gray-500 [overflow-wrap:anywhere]">
          {t('search.versions.unavailable')}
        </p>
      </PageContainer>
    );
  }

  return (
    <PageContainer title={t('search.versions.title')}>
      <div className="min-w-0 space-y-4 @3xl:space-y-6">
        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-12 @3xl:gap-6">
          <section className="bento-card flex min-w-0 items-center gap-4 p-5 sm:p-6 @3xl:col-span-7">
            <div className="shrink-0">
              <AppIcon url={app.artworkUrl} name={app.name} size="md" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-[17px] font-semibold tracking-tight text-[#1D1D1F] [overflow-wrap:anywhere] dark:text-[#F5F5F7]">
                {app.name}
              </h2>
              <p className="mt-0.5 font-mono text-xs text-[#6E6E73] [overflow-wrap:anywhere] dark:text-[#A1A1A6]">
                {app.bundleID || `ID ${app.id}`}
              </p>
            </div>
          </section>

          {accounts.length > 0 && (
            <section className="bento-card flex min-w-0 flex-col justify-between gap-3 p-5 sm:flex-row sm:items-end @3xl:col-span-5">
              <div className="min-w-0 flex-1">
                <label className="mb-1.5 block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                  {t('search.versions.account')}
                </label>
                <select
                  value={selectedAccount}
                  onChange={(e) => {
                    setSelectedAccount(e.target.value);
                    setSelectedAccountEmail(e.target.value);
                  }}
                  className="bento-field w-full px-3.5 py-2 text-sm transition-colors"
                >
                  {accounts.map((a) => (
                    <option key={a.email} value={a.email}>
                      {a.firstName} {a.lastName} ({a.email})
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={loadVersions}
                disabled={loading || !account}
                className="bento-btn-primary w-full shrink-0 px-5 transition-colors sm:w-auto"
              >
                {loading
                  ? t('search.versions.loading')
                  : t('search.versions.load')}
              </button>
            </section>
          )}
        </div>

        {versions.length > 0 && (
          <div className="bento-card min-w-0 divide-y divide-black/[0.06] overflow-hidden dark:divide-white/[0.08]">
            {versions.map((versionId) => {
              const meta = versionMeta[versionId];
              const isLoadingMeta = loadingMeta[versionId];
              const isDownloading = downloadingVersion === versionId;

              return (
                <div
                  key={versionId}
                  className="flex min-w-0 items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold tabular-nums text-[#1D1D1F] [overflow-wrap:anywhere] dark:text-[#F5F5F7]">
                      {meta ? `v${meta.displayVersion}` : `ID: ${versionId}`}
                    </p>
                    {meta && (
                      <p className="mt-0.5 text-xs tabular-nums text-[#6E6E73] [overflow-wrap:anywhere] dark:text-[#A1A1A6]">
                        {meta.dateSource === 'package' ? t('search.versions.packageDate') : t('search.versions.fileModifiedDate', 'IPA ZIP 修改日期')}
                        {': '}{new Date(meta.date).toLocaleDateString(undefined, { timeZone: 'UTC' })}
                      </p>
                    )}
                    {!meta && !isLoadingMeta && (
                      <button
                        onClick={() => handleLoadMeta(versionId)}
                        className="mt-1 max-w-full py-0.5 text-left text-xs font-medium text-[#0062C7] [overflow-wrap:anywhere] transition-colors hover:underline dark:text-[#2997FF]"
                      >
                        {t('search.versions.loadDetails')}
                      </button>
                    )}
                    {!meta && isLoadingMeta && (
                      <span className="mt-1 inline-block text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                        {t('search.versions.loading')}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => handleDownloadVersion(versionId)}
                    disabled={isDownloading || downloadingVersion !== null}
                    className="bento-btn-primary bento-btn-sm max-w-[45%] shrink-0 px-4 text-center transition-colors"
                  >
                    <span className="truncate">
                      {isDownloading
                        ? t('search.versions.downloading')
                        : t('search.versions.download')}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
