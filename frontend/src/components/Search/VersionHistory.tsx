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
      <div className="min-w-0 space-y-6">
        <div className="flex min-w-0 items-center gap-4">
          <div className="shrink-0">
            <AppIcon url={app.artworkUrl} name={app.name} size="md" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-medium text-gray-900 [overflow-wrap:anywhere] dark:text-white">
              {app.name}
            </h2>
            <p className="text-sm text-gray-500 [overflow-wrap:anywhere] dark:text-gray-400">
              {app.bundleID}
            </p>
          </div>
        </div>

        {accounts.length > 0 && (
          <div className="flex min-w-0 flex-col items-stretch gap-3 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                {t('search.versions.account')}
              </label>
              <select
                value={selectedAccount}
                onChange={(e) => {
                  setSelectedAccount(e.target.value);
                  setSelectedAccountEmail(e.target.value);
                }}
                className="min-h-11 w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2 text-base text-gray-900 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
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
              className="min-h-11 w-full shrink-0 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
            >
              {loading
                ? t('search.versions.loading')
                : t('search.versions.load')}
            </button>
          </div>
        )}

        {versions.length > 0 && (
          <div className="min-w-0 divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white dark:divide-gray-800 dark:border-gray-800 dark:bg-gray-900">
            {versions.map((versionId) => {
              const meta = versionMeta[versionId];
              const isLoadingMeta = loadingMeta[versionId];
              const isDownloading = downloadingVersion === versionId;

              return (
                <div
                  key={versionId}
                  className="flex min-w-0 items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium tabular-nums text-gray-900 [overflow-wrap:anywhere] dark:text-white">
                      {meta ? `v${meta.displayVersion}` : `ID: ${versionId}`}
                    </p>
                    {meta && (
                      <p className="mt-0.5 text-xs tabular-nums text-gray-600 [overflow-wrap:anywhere] dark:text-gray-400">
                        {meta.dateSource === 'package' ? t('search.versions.packageDate') : t('search.versions.fileModifiedDate', 'IPA ZIP 修改日期')}
                        {': '}{new Date(meta.date).toLocaleDateString(undefined, { timeZone: 'UTC' })}
                      </p>
                    )}
                    {!meta && !isLoadingMeta && (
                      <button
                        onClick={() => handleLoadMeta(versionId)}
                        className="mt-0.5 max-w-full py-0.5 text-left text-xs font-medium text-blue-600 [overflow-wrap:anywhere] transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                      >
                        {t('search.versions.loadDetails')}
                      </button>
                    )}
                    {!meta && isLoadingMeta && (
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {t('search.versions.loading')}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => handleDownloadVersion(versionId)}
                    disabled={isDownloading || downloadingVersion !== null}
                    className="max-w-[45%] shrink-0 rounded-lg bg-blue-600 px-3.5 py-2 text-center text-sm font-medium leading-tight text-white [overflow-wrap:anywhere] transition-colors hover:bg-blue-700 disabled:opacity-50"
                  >
                    {isDownloading
                      ? t('search.versions.downloading')
                      : t('search.versions.download')}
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
