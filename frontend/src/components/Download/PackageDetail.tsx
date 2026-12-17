import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import AppIcon from '../common/AppIcon';
import AppStoreLink from '../common/AppStoreLink';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import ProgressBar from '../common/ProgressBar';
import LocalIpaGate from '../Auth/LocalIpaGate';
import PackageQrModal from './PackageQrModal';
import PackageQuickActions from './PackageQuickActions';
import {
  isDownloadPreviewEnabled,
  isPreviewDownloadTask,
  previewDownloadTasks,
} from './previewTasks';
import { useAccounts } from '../../hooks/useAccounts';
import { useDownloadAction } from '../../hooks/useDownloadAction';
import { useDownloads } from '../../hooks/useDownloads';
import { useSettingsStore } from '../../store/settings';
import { useToastStore } from '../../store/toast';
import { listVersions } from '../../apple/versionFinder';
import { lookupApp } from '../../api/search';
import {
  analyzeDownloadSigning,
  updateDownloadDisplayName,
  updateDownloadVisibility,
  updateDownloadFavorite,
} from '../../api/downloads';
import { formatBytes } from '../../utils/format';
import { packageCountry } from '../../utils/packageRegion';
import { getAccountContext } from '../../utils/toast';
import { isNewerVersion } from '../../utils/version';
import { storeIdToCountry } from '../../apple/config';
import { LOCAL_UPLOAD_ACCOUNT_HASH } from '../../constants/downloads';
import type { IpaSigningInfo, Software } from '../../types';

function PackageDetailContent() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const {
    tasks,
    deleteDownload,
    pauseDownload,
    resumeDownload,
    hashToEmail,
    fetchTasks,
  } = useDownloads();
  const { accounts } = useAccounts();
  const { startDownload } = useDownloadAction();
  const { defaultCountry } = useSettingsStore();
  const addToast = useToastStore((state) => state.addToast);

  const [savingFavorite, setSavingFavorite] = useState(false);
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [latestApp, setLatestApp] = useState<Software | null>(null);
  const [availableVersions, setAvailableVersions] = useState<string[]>([]);
  const [selectedVersion, setSelectedVersion] = useState('');
  const [checkingSigning, setCheckingSigning] = useState(false);
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [savingDisplayName, setSavingDisplayName] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const previewEnabled = isDownloadPreviewEnabled(location.search);
  const taskPool = previewEnabled ? previewDownloadTasks : tasks;
  const task = taskPool.find((item) => item.id === id);

  useEffect(() => {
    setDisplayNameInput(task?.displayName ?? '');
  }, [task?.id, task?.displayName]);

  if (!task) {
    return (
      <PageContainer title={t('downloads.package.title')}>
        <div className="py-12 text-center text-gray-500 dark:text-gray-400">
          {tasks.length === 0 ? t('loading') : t('downloads.package.notFound')}
        </div>
      </PageContainer>
    );
  }

  const isActive = task.status === 'downloading' || task.status === 'injecting';
  const isPaused = task.status === 'paused';
  const isCompleted = task.status === 'completed';
  const canManage = task.canManage !== false;
  const isLocalUpload = task.accountHash === LOCAL_UPLOAD_ACCOUNT_HASH;
  const isPreview = isPreviewDownloadTask(task);
  const accountEmail = isPreview
    ? t('downloads.preview.account')
    : isLocalUpload
      ? t('downloads.upload.localSource')
      : hashToEmail[task.accountHash];
  const account = accounts.find((item) => item.email === accountEmail);
  const country = task.storefrontId ? packageCountry(task) : (account && storeIdToCountry(account.store));
  const appDetailCountry = country || defaultCountry || 'US';
  const accountLabel = accountEmail || task.accountHash || t('downloads.visibility.title');
  const appName = task.displayName || task.software.name;
  const taskId = task.id;
  const bundleID = task.software.bundleID;
  const currentVersion = task.software.version;

  function showPreviewNotice() {
    addToast(
      t('downloads.preview.actionHint'),
      'info',
      t('downloads.preview.badge'),
    );
  }

  async function handleFavoriteChange() {
    if (!task || !canManage || savingFavorite) return;
    setSavingFavorite(true);
    try {
      await updateDownloadFavorite(task.id, task.accountHash, !task.favorite);
      await fetchTasks();
    } catch { addToast(t('downloads.favorite.failed'), 'error'); }
    finally { setSavingFavorite(false); }
  }

  async function handleVisibilityChange() {
    if (!task || !canManage || savingVisibility) return;
    setSavingVisibility(true);
    try {
      await updateDownloadVisibility(task.id, task.accountHash, !task.globallyVisible);
      await fetchTasks();
    } catch {
      addToast(t('downloads.visibility.failed'), 'error');
    } finally { setSavingVisibility(false); }
  }

  async function handleDelete() {
    if (isPreview) {
      showPreviewNotice();
      return;
    }
    if (!confirm(t('downloads.package.deleteConfirm'))) return;

    await deleteDownload(taskId);
    const context = getAccountContext(account, t);
    addToast(
      t('toast.msg', { appName, ...context }),
      'success',
      t('toast.title.deleteSuccess'),
    );
    navigate('/downloads');
  }

  function handlePause() {
    if (isPreview) {
      showPreviewNotice();
      return;
    }
    pauseDownload(taskId);
  }

  function handleResume() {
    if (isPreview) {
      showPreviewNotice();
      return;
    }
    resumeDownload(taskId);
  }

  async function handleAnalyzeSigning() {
    if (!task || checkingSigning) return;
    setCheckingSigning(true);
    try {
      await analyzeDownloadSigning(task.id, task.accountHash);
      await fetchTasks();
      addToast(t('downloads.signing.checkSuccess'), 'success');
    } catch {
      addToast(t('downloads.signing.checkFailed'), 'error');
    } finally {
      setCheckingSigning(false);
    }
  }

  async function handleSaveDisplayName() {
    if (!isLocalUpload || savingDisplayName) return;
    setSavingDisplayName(true);
    try {
      await updateDownloadDisplayName(taskId, displayNameInput);
      await fetchTasks();
      addToast(t('downloads.package.displayNameSaved'), 'success');
    } catch {
      addToast(t('downloads.package.displayNameFailed'), 'error');
    } finally {
      setSavingDisplayName(false);
    }
  }

  async function handleCheckUpdate() {
    if (isPreview) {
      showPreviewNotice();
      return;
    }
    if (!account) return;

    setCheckingUpdate(true);
    try {
      const country = storeIdToCountry(account.store) ?? 'US';
      const app = await lookupApp(bundleID, country);

      if (app && isNewerVersion(app.version, currentVersion)) {
        setLatestApp(app);
        const result = await listVersions(account, app);
        setAvailableVersions(result.versions);
        setSelectedVersion(result.versions[0] || '');
        setShowUpdateModal(true);
      } else {
        addToast(t('downloads.package.noUpdate'), 'info');
      }
    } catch {
      addToast(t('downloads.package.checkUpdateFailed'), 'error');
    } finally {
      setCheckingUpdate(false);
    }
  }

  async function handleConfirmUpdate() {
    if (!account || !latestApp) return;

    setShowUpdateModal(false);
    try {
      const isLatest =
        availableVersions.length > 0 &&
        selectedVersion === availableVersions[0];
      await startDownload(
        account,
        latestApp,
        isLatest ? undefined : selectedVersion,
      );
      await deleteDownload(taskId);
      navigate('/downloads');
    } catch {
      addToast(t('downloads.package.updateFailed'), 'error');
    }
  }

  return (
    <PageContainer title={t('downloads.package.title')}>
      <div className="min-w-0 space-y-5">
        {isPreview && (
          <div className="flex min-w-0 items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-3 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300">
            <span className="mt-0.5 inline-flex h-5 shrink-0 items-center rounded-full bg-blue-600 px-2 text-[10px] font-semibold uppercase tracking-wide text-white">
              {t('downloads.preview.badge')}
            </span>
            <p className="min-w-0 leading-5">
              {t('downloads.preview.description')}
            </p>
          </div>
        )}

        <section className="bento-card min-w-0 p-5 sm:p-6">
          <div className="flex min-w-0 items-start gap-4">
            <AppIcon
              url={task.software.artworkUrl}
              name={appName}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <h2
                title={appName}
                className="break-words text-xl font-semibold text-gray-900 [overflow-wrap:anywhere] dark:text-white"
              >
                {appName}
              </h2>
              <p
                title={task.software.artistName}
                className="mt-0.5 break-words text-sm text-gray-500 [overflow-wrap:anywhere] dark:text-gray-400"
              >
                {task.software.artistName}
              </p>
              <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2">
                <Badge status={task.status} />
                <span className="min-w-0 break-all text-sm text-gray-500 dark:text-gray-400">
                  v{task.software.version}
                </span>
              </div>
            </div>
          </div>
          {!isLocalUpload && !isPreview && task.software.id > 0 && (
            <div className="mt-4 grid w-full min-w-0 grid-cols-2 gap-2 sm:max-w-lg">
              <Link
                to={`/search/${task.software.id}`}
                state={{ app: task.software, country: appDetailCountry }}
                className="bento-btn-primary bento-btn-sm min-w-0 px-3 text-center transition-colors"
              >
                <span className="truncate">
                  {t('downloads.package.openSiteAppDetail')}
                </span>
              </Link>
              <Link
                to={`/search/${task.software.id}/versions`}
                state={{ app: task.software, country: appDetailCountry }}
                className="bento-btn-secondary bento-btn-sm min-w-0 px-3 text-center transition-colors"
              >
                <span className="truncate">
                  {t('search.product.versionHistory')}
                </span>
              </Link>
            </div>
          )}
          {!isLocalUpload && !isPreview && (
            <AppStoreLink
              appId={task.software.id}
              country={country}
            />
          )}

          {(isActive || isPaused) && (
            <div className="mt-4 min-w-0 border-t border-gray-100 pt-4 dark:border-gray-800">
              <ProgressBar
                progress={task.progress}
                label={appName}
              />
              <div className="mt-1.5 flex min-w-0 justify-between gap-3 text-sm text-gray-500 dark:text-gray-400">
                <span>{Math.round(task.progress)}%</span>
                {task.speed && isActive && (
                  <span className="min-w-0 truncate text-right">
                    {task.speed}
                  </span>
                )}
              </div>
            </div>
          )}

          {task.error && (
            <p
              role="alert"
              className="mt-4 min-w-0 break-words rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 [overflow-wrap:anywhere] dark:bg-red-950/30 dark:text-red-400"
            >
              {task.error}
            </p>
          )}
        </section>

        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-12 @3xl:gap-6">
        <section
          aria-labelledby="package-information-title"
          className="bento-card min-w-0 p-5 sm:p-6 @3xl:col-span-7"
        >
          <h3
            id="package-information-title"
            className="text-base font-semibold text-gray-900 dark:text-white"
          >
            {t('downloads.package.information')}
          </h3>

          <dl className="mt-4 grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
            <DetailTile
              label={t('downloads.package.size')}
              value={formatBytes(task.software.fileSizeBytes)}
            />
            <DetailTile
              label={t('downloads.package.minOs')}
              value={`iOS ${task.software.minimumOsVersion || '—'}`}
            />
            <DetailTile
              label={t('downloads.package.category')}
              value={task.software.primaryGenreName || '—'}
            />
            <DetailTile
              label={t('downloads.package.released')}
              value={formatDate(task.software.releaseDate)}
            />
          </dl>

          <dl className="mt-4 min-w-0 divide-y divide-gray-100 border-t border-gray-100 text-sm dark:divide-gray-800 dark:border-gray-800">
            {isLocalUpload && (
              <PackageDetailRow label={t('downloads.package.originalFileName')}>
                {task.originalFileName || '—'}
              </PackageDetailRow>
            )}
            <PackageDetailRow
              label={t('downloads.package.developer')}
              valueTitle={task.software.sellerName}
            >
              {task.software.sellerName || task.software.artistName}
            </PackageDetailRow>
            <PackageDetailRow
              label={t('downloads.package.bundleId')}
              valueTitle={task.software.bundleID}
              mono
            >
              {task.software.bundleID}
            </PackageDetailRow>
            <PackageDetailRow
              label={t('downloads.package.version')}
              valueTitle={task.software.version}
              mono
            >
              {task.software.version}
            </PackageDetailRow>
            <PackageDetailRow
              label={t('downloads.package.account')}
              valueTitle={accountLabel}
            >
              {accountLabel}
            </PackageDetailRow>
            {!isLocalUpload && <PackageDetailRow label={t('downloads.filters.region')}>
              {country ? t(`countries.${country}`) : t('downloads.region.unknown')}
              {task.storefrontSource === 'account' && country && <span className="ml-1 text-xs text-gray-500">({t('downloads.region.inferred')})</span>}
            </PackageDetailRow>}
            <PackageDetailRow label={t('downloads.package.created')}>
              {new Date(task.createdAt).toLocaleString()}
            </PackageDetailRow>
          </dl>

          {isLocalUpload && (
            <div className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-800">
              <label
                htmlFor="package-display-name"
                className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                {t('downloads.package.displayName')}
              </label>
              <div className="flex min-w-0 items-center gap-2">
                <input
                  id="package-display-name"
                  type="text"
                  maxLength={120}
                  value={displayNameInput}
                  disabled={savingDisplayName}
                  onChange={(event) => setDisplayNameInput(event.target.value)}
                  placeholder={task.software.name}
                  className="bento-field min-w-0 flex-1 px-3.5 py-2 text-sm transition-colors disabled:opacity-55"
                />
                <button
                  type="button"
                  onClick={handleSaveDisplayName}
                  disabled={savingDisplayName}
                  className="bento-btn-primary shrink-0 px-5 transition-colors"
                >
                  {savingDisplayName
                    ? t('downloads.package.savingDisplayName')
                    : t('downloads.package.saveDisplayName')}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                {t('downloads.package.displayNameHelp', {
                  name: task.software.name,
                })}
              </p>
            </div>
          )}
        </section>



        <section
          aria-labelledby="package-actions-title"
          className="bento-card min-w-0 p-5 sm:p-6 @3xl:col-span-5"
        >
          <h3
            id="package-actions-title"
            className="text-base font-semibold text-gray-900 dark:text-white"
          >
            {t('downloads.package.quickActions')}
          </h3>

          {isCompleted && task.hasFile && (
            <div className="mt-4">
              <PackageQuickActions task={task} />
            </div>
          )}

          {isCompleted && !task.hasFile && (
            <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
              {t('downloads.package.fileUnavailable')}
            </p>
          )}

          {(canManage || (isCompleted && task.hasFile)) && (
            <div className="mt-2.5 grid min-w-0 grid-flow-col auto-cols-fr gap-2">
              {canManage && isCompleted && !isLocalUpload && (
                <button
                  type="button"
                  onClick={handleCheckUpdate}
                  disabled={checkingUpdate || (!account && !isPreview)}
                  className="bento-btn-secondary bento-btn-sm min-w-0 gap-1.5 px-3 transition-colors disabled:cursor-not-allowed sm:min-h-11 sm:text-sm"
                >
                  <svg
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
                    />
                  </svg>
                  <span className="truncate">
                    {checkingUpdate
                      ? t('downloads.package.checkingUpdate')
                      : t('downloads.package.checkUpdate')}
                  </span>
                </button>
              )}
              {isCompleted && task.hasFile && (
                <button
                  type="button"
                  onClick={() => {
                    if (isPreview) {
                      showPreviewNotice();
                      return;
                    }
                    setQrOpen(true);
                  }}
                  aria-label={t('downloads.package.qrCode')}
                  className="bento-btn-secondary bento-btn-sm min-w-0 gap-1.5 px-3 transition-colors sm:min-h-11 sm:text-sm"
                >
                  <svg
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3.75 4.5h5.25v5.25H3.75V4.5Zm0 9.75h5.25v5.25H3.75v-5.25Zm11.25-9.75h5.25v5.25H15V4.5ZM15 14.25h2.25v2.25H15v-2.25Zm3 3h2.25v2.25H18v-2.25Zm-3 2.25h2.25m3-5.25v2.25"
                    />
                  </svg>
                  <span className="truncate">
                    {t('downloads.package.qrCode')}
                  </span>
                </button>
              )}
              {canManage && isActive && (
                <button
                  type="button"
                  onClick={handlePause}
                  className="bento-btn-secondary bento-btn-sm min-w-0 px-3 transition-colors sm:min-h-11 sm:text-sm"
                >
                  <span className="truncate">
                    {t('downloads.package.pause')}
                  </span>
                </button>
              )}
              {canManage && isPaused && (
                <button
                  type="button"
                  onClick={handleResume}
                  className="bento-btn-tint bento-btn-sm min-w-0 px-3 transition-colors sm:min-h-11 sm:text-sm"
                >
                  <span className="truncate">
                    {t('downloads.package.resume')}
                  </span>
                </button>
              )}
              {canManage && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="bento-btn-danger bento-btn-sm min-w-0 gap-1.5 px-3 transition-colors sm:min-h-11 sm:text-sm"
                >
                  <svg
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                    />
                  </svg>
                  <span className="truncate">
                    {t('downloads.package.delete')}
                  </span>
                </button>
              )}
            </div>
          )}

          {isCompleted && task.hasFile && isLocalUpload && !isPreview && (
            <div className="mt-4 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={handleAnalyzeSigning}
                disabled={checkingSigning}
                className="bento-btn-secondary w-full px-4 transition-colors disabled:cursor-not-allowed"
              >
                {checkingSigning
                  ? t('downloads.signing.checking')
                  : t('downloads.signing.check')}
              </button>
            </div>
          )}
        </section>
        </div>

        {task.signingInfo && <SigningInfoPanel signingInfo={task.signingInfo} />}

        {isCompleted && task.hasFile && !isPreview && canManage && (
          <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-12 @3xl:gap-6">
            <section className={`bento-card p-5 ${!isLocalUpload ? '@3xl:col-span-6' : '@3xl:col-span-12'}`}>
              <label className="flex items-center justify-between gap-4">
                <span className="text-[15px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">{t('downloads.favorite.title')}</span>
                <span className="relative inline-flex h-6 w-11 shrink-0">
                  <input type="checkbox" role="switch" checked={task.favorite === true}
                    disabled={savingFavorite} onChange={handleFavoriteChange}
                    className="peer sr-only" />
                  <span aria-hidden="true" className="absolute inset-0 rounded-full bg-gray-300 peer-checked:bg-[#0071E3] peer-focus-visible:ring-2 peer-focus-visible:ring-[#0071E3] peer-focus-visible:ring-offset-2 peer-disabled:opacity-50 dark:bg-gray-700" />
                  <span aria-hidden="true" className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm peer-checked:translate-x-5" />
                </span>
              </label>
              <p className="mt-2 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">{t('downloads.favorite.help')}</p>
            </section>

            {!isLocalUpload && (
              <section className="bento-card p-5 @3xl:col-span-6">
                <label className="flex items-center justify-between gap-4">
                  <span className="text-[15px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">{t('downloads.visibility.title')}</span>
                  <span className="relative inline-flex h-6 w-11 shrink-0">
                    <input type="checkbox" role="switch" checked={task.globallyVisible === true}
                      disabled={savingVisibility} onChange={handleVisibilityChange}
                      className="peer sr-only" />
                    <span aria-hidden="true" className="absolute inset-0 rounded-full bg-gray-300 peer-checked:bg-[#0071E3] peer-focus-visible:ring-2 peer-focus-visible:ring-[#0071E3] peer-focus-visible:ring-offset-2 peer-disabled:opacity-50 dark:bg-gray-700" />
                    <span aria-hidden="true" className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm peer-checked:translate-x-5" />
                  </span>
                </label>
                <p className="mt-2 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">{t('downloads.visibility.help')}</p>
              </section>
            )}
          </div>
        )}
      </div>

      {isCompleted && task.hasFile && !isPreview && (
        <PackageQrModal
          open={qrOpen}
          onClose={() => setQrOpen(false)}
          task={task}
        />
      )}

      <Modal
        open={showUpdateModal}
        onClose={() => setShowUpdateModal(false)}
        title={t('downloads.package.updateAvailable')}
      >
        <div className="min-w-0 space-y-4">
          <p className="min-w-0 break-words text-sm text-gray-600 [overflow-wrap:anywhere] dark:text-gray-300">
            {t('downloads.package.updatePrompt', {
              version: latestApp?.version,
            })}
          </p>
          {availableVersions.length > 0 && (
            <div className="min-w-0">
              <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                {t('downloads.package.selectVersion')}
              </label>
              <select
                value={selectedVersion}
                onChange={(event) => setSelectedVersion(event.target.value)}
                className="bento-field w-full min-w-0 max-w-full truncate px-3.5 py-2 text-sm transition-colors"
              >
                {availableVersions.map((version, index) => (
                  <option key={version} value={version}>
                    {index === 0
                      ? t('downloads.package.latestVersion', { id: version })
                      : version}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="mt-6 grid min-w-0 grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setShowUpdateModal(false)}
              className="bento-btn-secondary min-w-0 px-4 transition-colors"
            >
              {t('settings.data.cancel')}
            </button>
            <button
              type="button"
              onClick={handleConfirmUpdate}
              className="bento-btn-primary min-w-0 px-4 transition-colors"
            >
              {t('downloads.package.update')}
            </button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}

function DetailTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="bento-subcard min-w-0 px-3 py-2.5">
      <dt className="truncate text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
        {label}
      </dt>
      <dd
        title={value}
        className="mt-1 truncate text-sm font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]"
      >
        {value}
      </dd>
    </div>
  );
}

function PackageDetailRow({
  label,
  children,
  mono = false,
  valueTitle,
}: {
  label: string;
  children: ReactNode;
  mono?: boolean;
  valueTitle?: string;
}) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)] items-start gap-4 py-2.5 sm:gap-6">
      <dt className="min-w-0 break-words text-gray-500 [overflow-wrap:anywhere] dark:text-gray-400">
        {label}
      </dt>
      <dd
        title={valueTitle}
        className={`min-w-0 max-w-full whitespace-pre-wrap break-all text-right text-gray-900 dark:text-gray-200 ${
          mono ? 'font-mono' : ''
        }`}
      >
        {children}
      </dd>
    </div>
  );
}

function formatDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
}

export default function PackageDetail() {
  const { id } = useParams<{ id: string }>();
  const { tasks } = useDownloads();
  const task = tasks.find((item) => item.id === id);
  if (task?.accountHash === LOCAL_UPLOAD_ACCOUNT_HASH) {
    return (
      <LocalIpaGate>
        <PackageDetailContent />
      </LocalIpaGate>
    );
  }
  return <PackageDetailContent />;
}

function SigningInfoPanel({ signingInfo }: { signingInfo: IpaSigningInfo }) {
  const { t } = useTranslation();
  const statusClass = signingInfo.likelyOtaInstallable
    ? 'border-green-200 bg-green-50 text-green-700 dark:border-green-900/50 dark:bg-green-900/20 dark:text-green-300'
    : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300';

  return (
    <div className="bento-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            {t('downloads.signing.title')}
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {t('downloads.signing.profileType', {
              type: t(`downloads.signing.types.${signingInfo.profileType}`),
            })}
          </p>
        </div>
        <span
          className={`inline-flex items-center rounded-full border px-2 py-1 text-xs font-medium ${statusClass}`}
        >
          {signingInfo.likelyOtaInstallable
            ? t('downloads.signing.otaLikely')
            : t('downloads.signing.otaRisk')}
        </span>
      </div>

      {signingInfo.warnings.length > 0 && (
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
          <ul className="space-y-1">
            {signingInfo.warnings.map((warning) => (
              <li key={warning}>
                {t(`downloads.signing.warnings.${warning}`)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <InfoItem label={t('downloads.signing.hasProfile')}>
          {signingInfo.hasEmbeddedProvision
            ? t('downloads.signing.yes')
            : t('downloads.signing.no')}
        </InfoItem>
        <InfoItem label={t('downloads.signing.hasSignature')}>
          {signingInfo.hasCodeSignature
            ? t('downloads.signing.yes')
            : t('downloads.signing.no')}
        </InfoItem>
        <InfoItem label={t('downloads.signing.team')}>
          {signingInfo.teamName ||
            signingInfo.teamIdentifiers.join(', ') ||
            '-'}
        </InfoItem>
        <InfoItem label={t('downloads.signing.profileName')}>
          {signingInfo.profileName || '-'}
        </InfoItem>
        <InfoItem label={t('downloads.signing.bundleId')}>
          {signingInfo.provisionBundleID || '-'}
        </InfoItem>
        <InfoItem label={t('downloads.signing.expires')}>
          {formatDate(signingInfo.expiresAt)}
        </InfoItem>
      </dl>

      {signingInfo.certificates.length > 0 && (
        <div className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-800">
          <p className="mb-2 text-xs font-medium uppercase text-gray-500 dark:text-gray-400">
            {t('downloads.signing.certificates')}
          </p>
          <div className="space-y-2">
            {signingInfo.certificates.map((cert) => (
              <div
                key={cert.fingerprint256}
                className="rounded-md bg-gray-50 p-3 text-xs dark:bg-gray-800/60"
              >
                <p className="font-medium text-gray-900 dark:text-white">
                  {certLabel(cert.subject)}
                </p>
                <p className="mt-1 text-gray-500 dark:text-gray-400">
                  {formatDate(cert.validFrom)} - {formatDate(cert.validTo)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function InfoItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="mt-1 truncate text-gray-900 dark:text-gray-200">
        {children}
      </dd>
    </div>
  );
}

function certLabel(subject: string) {
  const cn = subject
    .split('\n')
    .find((part) => part.startsWith('CN='))
    ?.slice(3);
  return cn || subject;
}
