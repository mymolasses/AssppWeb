import { useState, useRef, useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import Modal from '../common/Modal';
import ProgressBar from '../common/ProgressBar';
import Spinner from '../common/Spinner';
import LocalIpaGate, { isLocalIpaUnlocked } from '../Auth/LocalIpaGate';
import DownloadItem from './DownloadItem';
import {
  isDownloadPreviewEnabled,
  isPreviewDownloadTask,
  previewDownloadTasks,
} from './previewTasks';
import { useDownloads } from '../../hooks/useDownloads';
import { useAccounts } from '../../hooks/useAccounts';
import { useDownloadAction } from '../../hooks/useDownloadAction';
import { useToastStore } from '../../store/toast';
import { useUiPreferencesStore } from '../../store/uiPreferences';
import { lookupApp } from '../../api/search';
import { accountStoreCountry } from '../../utils/account';
import { packageCountry } from '../../utils/packageRegion';
import { getAccountContext } from '../../utils/toast';
import { isNewerVersion } from '../../utils/version';
import { LOCAL_UPLOAD_ACCOUNT_HASH } from '../../constants/downloads';
import { storeIdToCountry } from '../../apple/config';
import type { DownloadTask } from '../../types';

type SourceFilter = 'all' | 'store' | 'local';
type SortMode = 'newest' | 'nameAsc' | 'nameDesc';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const headerActionClass =
  'inline-flex min-h-10 min-w-0 items-center justify-center rounded-full px-4 text-center text-sm font-medium leading-tight transition-colors';

export default function DownloadList() {
  const { t } = useTranslation();
  const location = useLocation();
  const {
    tasks,
    loading,
    pauseDownload,
    resumeDownload,
    deleteDownload,
    hashToEmail,
    fetchTasks,
  } = useDownloads();
  const [accountFilter, setAccountFilter] = useState('all');
  const [regionFilter, setRegionFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [toolsOpen, setToolsOpen] = useState(false);
  const [localIpaUnlocked, setLocalIpaUnlocked] = useState(
    isLocalIpaUnlocked,
  );
  const addToast = useToastStore((s) => s.addToast);
  const viewMode = useUiPreferencesStore((s) => s.downloadsViewMode);
  const setViewMode = useUiPreferencesStore((s) => s.setDownloadsViewMode);
  const { accounts } = useAccounts();
  const { startDownload } = useDownloadAction();
  const previewEnabled = isDownloadPreviewEnabled(location.search);
  const allDisplayTasks = previewEnabled ? previewDownloadTasks : tasks;
  const displayTasks =
    previewEnabled || localIpaUnlocked
      ? allDisplayTasks
      : allDisplayTasks.filter(
          (task) => task.accountHash !== LOCAL_UPLOAD_ACCOUNT_HASH,
        );

  const [checkingAll, setCheckingAll] = useState(false);
  const cancelCheckRef = useRef(false);
  const [checkProgress, setCheckProgress] = useState({
    current: 0,
    total: 0,
    appName: '',
  });

  useEffect(() => {
    return () => {
      cancelCheckRef.current = true;
    };
  }, []);

  const accountByEmail = new Map(
    accounts.map((account) => [account.email, account]),
  );
  const regions = Array.from(
    new Set(
      [...accounts.map((account) => accountStoreCountry(account)), ...displayTasks.map(packageCountry)]
        .filter((country): country is string => Boolean(country)),
    ),
  ).sort((a, b) =>
    t(`countries.${a}`).localeCompare(t(`countries.${b}`)),
  );

  const filteredTasks = displayTasks.filter((task) => {
    const isLocal = task.accountHash === LOCAL_UPLOAD_ACCOUNT_HASH;
    const accountEmail = hashToEmail[task.accountHash];
    const account = accountByEmail.get(accountEmail);
    const country = task.storefrontId ? packageCountry(task) : accountStoreCountry(account);

    if (sourceFilter === 'local' && !isLocal) return false;
    if (sourceFilter === 'store' && isLocal) return false;
    if (accountFilter !== 'all' && accountEmail !== accountFilter) return false;
    if (regionFilter === 'unknown' && (country || isLocal)) return false;
    if (regionFilter !== 'all' && regionFilter !== 'unknown' && country !== regionFilter) return false;
    return true;
  });

  const sortedTasks = [...filteredTasks].sort((a, b) => {
    if (sortMode === 'nameAsc' || sortMode === 'nameDesc') {
      const nameA = a.displayName || a.software.name;
      const nameB = b.displayName || b.software.name;
      const result = nameA.localeCompare(nameB, undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      return sortMode === 'nameAsc' ? result : -result;
    }

    const timeA = new Date(a.createdAt || 0).getTime();
    const timeB = new Date(b.createdAt || 0).getTime();
    return timeB - timeA;
  });

  const hasActiveFilters =
    accountFilter !== 'all' ||
    regionFilter !== 'all' ||
    sourceFilter !== 'all';
  const hasToolbarActivity =
    hasActiveFilters || sortMode !== 'newest' || checkingAll;

  function taskCountryCode(task: DownloadTask): string | undefined {
    if (task.accountHash === LOCAL_UPLOAD_ACCOUNT_HASH) return undefined;
    if (isPreviewDownloadTask(task)) return 'US';
    const email = hashToEmail[task.accountHash];
    return task.storefrontId
      ? packageCountry(task)
      : accountStoreCountry(accountByEmail.get(email));
  }

  function taskRegionLabel(task: DownloadTask): string {
    if (task.accountHash === LOCAL_UPLOAD_ACCOUNT_HASH) {
      return t('downloads.upload.localSource');
    }
    const country = taskCountryCode(task);
    return country ? t(`countries.${country}`) : t('downloads.region.unknown');
  }

  async function handleLocalIpaUnlock() {
    setLocalIpaUnlocked(true);
    await fetchTasks();
  }

  function handleDelete(id: string) {
    const task = displayTasks.find((item) => item.id === id);
    if (task && isPreviewDownloadTask(task)) {
      showPreviewNotice();
      return;
    }

    if (!confirm(t('downloads.deleteConfirm'))) return;

    if (task) {
      const accountEmail = hashToEmail[task.accountHash];
      const account = accounts.find((a) => a.email === accountEmail);
      const ctx = getAccountContext(account, t);

      addToast(
        t('toast.msg', {
          appName: task.displayName || task.software.name,
          ...ctx,
        }),
        'success',
        t('toast.title.deleteSuccess'),
      );
    }

    deleteDownload(id);
  }

  function showPreviewNotice() {
    addToast(
      t('downloads.preview.actionHint'),
      'info',
      t('downloads.preview.badge'),
    );
  }

  function handlePause(id: string) {
    if (previewEnabled) {
      showPreviewNotice();
      return;
    }
    pauseDownload(id);
  }

  function handleResume(id: string) {
    if (previewEnabled) {
      showPreviewNotice();
      return;
    }
    resumeDownload(id);
  }

  function handleCancelCheck() {
    cancelCheckRef.current = true;
    setCheckingAll(false);
  }

  async function handleCheckAllUpdates() {
    if (previewEnabled) {
      showPreviewNotice();
      return;
    }

    cancelCheckRef.current = false;
    setCheckingAll(true);
    addToast(t('downloads.checkUpdatesStarted'), 'info');
    let count = 0;
    const completedTasks = tasks.filter(
      (t) =>
        t.status === 'completed' && t.accountHash !== LOCAL_UPLOAD_ACCOUNT_HASH,
    );

    setCheckProgress({ current: 0, total: completedTasks.length, appName: '' });

    for (let i = 0; i < completedTasks.length; i++) {
      if (cancelCheckRef.current) break;

      const task = completedTasks[i];
      const accountEmail = hashToEmail[task.accountHash];
      const account = accounts.find((a) => a.email === accountEmail);

      setCheckProgress((prev) => ({
        ...prev,
        appName: task.displayName || task.software.name,
      }));

      if (!account) {
        setCheckProgress((prev) => ({ ...prev, current: i + 1 }));
        continue;
      }

      try {
        await delay(1500);
        if (cancelCheckRef.current) break;

        const country = storeIdToCountry(account.store) ?? 'US';
        const latestApp = await lookupApp(task.software.bundleID, country);

        if (
          latestApp &&
          isNewerVersion(latestApp.version, task.software.version)
        ) {
          await startDownload(account, latestApp);
          await deleteDownload(task.id);
          count++;
        }
      } catch {
        // Continue with next item
      }

      setCheckProgress((prev) => ({ ...prev, current: i + 1 }));
    }

    if (!cancelCheckRef.current) {
      await delay(500);
      if (!cancelCheckRef.current) {
        setCheckingAll(false);
        addToast(t('downloads.checkUpdatesCompleted', { count }), 'success');
      }
    }
  }

  return (
    <PageContainer>
      <div className="mb-4 flex min-w-0 items-center justify-between gap-2 sm:mb-5">
        <h1 className="min-w-0 truncate text-[1.5rem] font-semibold leading-[1.2] tracking-[-0.028em] text-[#1D1D1F] sm:text-[1.75rem] dark:text-[#F5F5F7]">
          {t('downloads.title')}
        </h1>
        <div className="flex shrink-0 items-center gap-2">
          <div
            className="inline-grid grid-cols-2 rounded-full bg-[#E8E8ED]/90 p-1 dark:bg-[#242428]"
            role="group"
            aria-label={t('downloads.view.label')}
          >
            {(['compact', 'detailed'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                aria-pressed={viewMode === mode}
                className={`min-h-8 rounded-full px-3 text-xs font-medium transition-colors sm:min-h-9 sm:px-3.5 ${
                  viewMode === mode
                    ? 'bg-white text-[#1D1D1F] shadow-xs dark:bg-[#18181B] dark:text-[#F5F5F7]'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-[#F5F5F7]'
                }`}
              >
                {t(`downloads.view.${mode}`)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setToolsOpen((prev) => !prev)}
            aria-expanded={toolsOpen}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors sm:px-4 ${
              toolsOpen || hasToolbarActivity
                ? 'border-[#0071E3]/25 bg-[#0071E3]/[0.09] text-[#0062C7] dark:border-[#2997FF]/30 dark:bg-[#2997FF]/[0.15] dark:text-[#2997FF]'
                : 'border-black/[0.08] bg-white text-[#1D1D1F] hover:bg-[#EBEBEF] dark:border-white/[0.1] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:hover:bg-[#2C2C2E]'
            }`}
          >
            <svg
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M10.5 6h9.75M10.5 6a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-9.75 0h9.75"
              />
            </svg>
            <span>
              {toolsOpen
                ? t('downloads.toolbar.collapse')
                : t('downloads.toolbar.expand')}
            </span>
            {hasToolbarActivity && !toolsOpen && (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#0071E3] dark:bg-[#2997FF]"
              />
            )}
          </button>
        </div>
      </div>

      <div
        className={
          toolsOpen
            ? 'mb-5 space-y-3'
            : 'pointer-events-none m-0 max-h-0 overflow-hidden border-0 p-0 opacity-0'
        }
      >
        <div className="grid min-w-0 grid-cols-3 gap-2">
          <button
            onClick={handleCheckAllUpdates}
            disabled={checkingAll}
            className={`${headerActionClass} px-2.5 text-xs sm:px-4 sm:text-sm border border-black/[0.08] bg-white text-[#1D1D1F] hover:bg-[#EBEBEF] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.1] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:hover:bg-[#2C2C2E]`}
          >
            <span className="truncate">
              {checkingAll
                ? t('downloads.checkingUpdates')
                : t('downloads.checkUpdates')}
            </span>
          </button>
          <Link
            to="/downloads/add"
            className={`${headerActionClass} px-2.5 text-xs sm:px-4 sm:text-sm border border-[#0071E3]/20 bg-[#0071E3]/[0.08] text-[#0062C7] hover:bg-[#0071E3]/[0.14] dark:border-[#2997FF]/25 dark:bg-[#2997FF]/[0.14] dark:text-[#2997FF] dark:hover:bg-[#2997FF]/[0.2]`}
          >
            <span className="truncate">{t('downloads.new')}</span>
          </Link>
          <Link
            to="/downloads/upload"
            className={`${headerActionClass} px-2.5 text-xs sm:px-4 sm:text-sm bg-[#0071E3] text-white hover:shadow-[0_0_0_3px_rgb(0_119_237_/_0.25)]`}
          >
            <span className="truncate">{t('downloads.upload.button')}</span>
          </Link>
        </div>

        <div className="bento-card space-y-3.5 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label={t('downloads.filters.source')}
              className="grid w-full grid-cols-3 rounded-full bg-[#F2F2F5] p-1 sm:inline-grid sm:w-auto dark:bg-[#242428]"
            >
              {([
                { value: 'all', label: t('downloads.filters.allSources') },
                { value: 'store', label: t('downloads.filters.store') },
                { value: 'local', label: t('downloads.filters.local') },
              ] as const).map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setSourceFilter(item.value)}
                  aria-pressed={sourceFilter === item.value}
                  className={`min-h-8 rounded-full px-3 text-xs font-medium transition-colors sm:min-h-9 sm:px-4 ${
                    sourceFilter === item.value
                      ? 'bg-[#1D1D1F] text-white shadow-xs dark:bg-[#F5F5F7] dark:text-[#1D1D1F]'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-[#F5F5F7]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {(hasActiveFilters || sortMode !== 'newest') && (
              <button
                type="button"
                onClick={() => {
                  setAccountFilter('all');
                  setRegionFilter('all');
                  setSourceFilter('all');
                  setSortMode('newest');
                }}
                className="px-2 py-1 text-xs font-medium text-[#0062C7] transition-colors hover:underline dark:text-[#2997FF]"
              >
                {t('downloads.toolbar.reset')}
              </button>
            )}
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-2.5 border-t border-black/[0.05] pt-3.5 sm:grid-cols-3 sm:gap-3 dark:border-white/[0.07]">
            <div className="col-span-2 min-w-0 sm:col-span-1">
              <FilterSelect
                label={t('downloads.filters.account')}
                value={accountFilter}
                onChange={setAccountFilter}
              >
                <option value="all">
                  {t('downloads.filters.allAccounts')}
                </option>
                {accounts.map((account) => (
                  <option key={account.email} value={account.email}>
                    {account.email}
                  </option>
                ))}
              </FilterSelect>
            </div>

            <FilterSelect
              label={t('downloads.filters.region')}
              value={regionFilter}
              onChange={setRegionFilter}
            >
              <option value="all">{t('downloads.filters.allRegions')}</option>
              <option value="unknown">{t('downloads.region.unknown')}</option>
              {regions.map((country) => (
                <option key={country} value={country}>
                  {t(`countries.${country}`)}
                </option>
              ))}
            </FilterSelect>

            <FilterSelect
              label={t('downloads.sort.label')}
              value={sortMode}
              onChange={(value) => setSortMode(value as SortMode)}
            >
              <option value="newest">{t('downloads.sort.newest')}</option>
              <option value="nameAsc">{t('downloads.sort.nameAsc')}</option>
              <option value="nameDesc">{t('downloads.sort.nameDesc')}</option>
            </FilterSelect>
          </div>
        </div>
      </div>

      <div
        role="note"
        aria-label={t('downloads.warning')}
        title={t('downloads.warning')}
        className="mb-5 min-w-0 max-w-full rounded-2xl border border-amber-500/25 bg-amber-50/90 px-4 py-2.5 text-center text-xs leading-5 text-amber-800 dark:border-amber-500/25 dark:bg-amber-950/35 dark:text-amber-300"
      >
        <span aria-hidden="true" className="block xl:hidden">
          {t('downloads.warningShort')}
        </span>
        <span aria-hidden="true" className="hidden xl:block">
          {t('downloads.warning')}
        </span>
      </div>

      {previewEnabled && (
        <div className="mb-5 flex min-w-0 items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-3 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300">
          <span
            aria-hidden="true"
            className="mt-0.5 inline-flex h-5 shrink-0 items-center rounded-full bg-blue-600 px-2 text-[10px] font-semibold uppercase tracking-wide text-white"
          >
            {t('downloads.preview.badge')}
          </span>
          <p className="min-w-0 leading-5">
            {t('downloads.preview.description')}
          </p>
        </div>
      )}

      {!previewEnabled && sourceFilter === 'local' && !localIpaUnlocked ? (
        <LocalIpaGate onUnlock={handleLocalIpaUnlock}>
          <div className="py-12 text-center text-gray-500 dark:text-gray-400">
            {t('downloads.loading')}
          </div>
        </LocalIpaGate>
      ) : loading && displayTasks.length === 0 ? (
        <div className="text-center text-gray-500 dark:text-gray-400 py-12">
          {t('downloads.loading')}
        </div>
      ) : sortedTasks.length === 0 ? (
        <div className="bento-empty my-4 flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E]">
            <svg
              className="h-8 w-8 text-[#0071E3] dark:text-[#2997FF]"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z"
              />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 text-center">
            {hasActiveFilters
              ? t('downloads.emptyFiltered')
              : t('downloads.emptyAll')}
          </h3>
          <p
            className="mb-6 max-w-full overflow-hidden text-center text-gray-500 dark:text-gray-400"
            aria-label={
              hasActiveFilters
                ? t('downloads.emptyFilteredDesc')
                : t('downloads.emptyAllDesc')
            }
            title={
              hasActiveFilters
                ? t('downloads.emptyFilteredDesc')
                : t('downloads.emptyAllDesc')
            }
          >
            {!hasActiveFilters ? (
              <>
                <span
                  aria-hidden="true"
                  className="block whitespace-nowrap text-[clamp(0.625rem,3vw,0.875rem)] xl:hidden"
                >
                  {t('downloads.emptyAllDescShort')}
                </span>
                <span
                  aria-hidden="true"
                  className="hidden whitespace-nowrap text-sm xl:block"
                >
                  {t('downloads.emptyAllDesc')}
                </span>
              </>
            ) : (
              <span className="block whitespace-nowrap text-[clamp(0.625rem,3vw,0.875rem)]">
                {t('downloads.emptyFilteredDesc')}
              </span>
            )}
          </p>
          {!hasActiveFilters && (
            <Link
              to="/search"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
                />
              </svg>
              {t('downloads.searchApps')}
            </Link>
          )}
        </div>
      ) : (
        <div
          className={
            viewMode === 'compact'
              ? 'grid grid-cols-3 gap-3.5 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6'
              : 'grid grid-cols-1 gap-4 @3xl:grid-cols-2'
          }
        >
          {sortedTasks.map((task) => (
            <DownloadItem
              key={task.id}
              task={task}
              preview={previewEnabled}
              compact={viewMode === 'compact'}
              regionLabel={taskRegionLabel(task)}
              countryCode={taskCountryCode(task)}
              onPause={handlePause}
              onResume={handleResume}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <Modal
        open={checkingAll && checkProgress.total > 0}
        onClose={handleCancelCheck}
        title={t('downloads.checkingUpdates')}
      >
        <div className="space-y-4">
          <div className="flex justify-center text-blue-600 dark:text-blue-400">
            <Spinner />
          </div>
          <div className="text-center">
            <p className="text-sm text-gray-600 dark:text-gray-400 truncate">
              {checkProgress.appName
                ? `${t('downloads.checkingApp')}${checkProgress.appName}`
                : '...'}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 font-mono">
              {checkProgress.current} / {checkProgress.total}
            </p>
          </div>
          <ProgressBar
            label={t('downloads.checkingUpdates')}
            progress={
              checkProgress.total > 0
                ? (checkProgress.current / checkProgress.total) * 100
                : 0
            }
          />
          <p className="text-xs text-gray-400 dark:text-gray-500 text-center">
            {t('downloads.checkUpdatesDesc')}
          </p>
          <div className="flex justify-center">
            <button
              onClick={handleCancelCheck}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              {t('settings.data.cancel')}
            </button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block truncate text-xs font-medium text-gray-600 dark:text-gray-400">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="bento-field min-h-10 w-full min-w-0 truncate rounded-full pl-3.5 text-xs transition-colors sm:min-h-11 sm:text-sm"
      >
        {children}
      </select>
    </label>
  );
}
