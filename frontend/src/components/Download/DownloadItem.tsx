import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AppIcon from '../common/AppIcon';
import Badge from '../common/Badge';
import ProgressBar from '../common/ProgressBar';
import PackageQrModal from './PackageQrModal';
import PackageQuickActions from './PackageQuickActions';
import { isPreviewDownloadTask } from './previewTasks';
import { useSettingsStore } from '../../store/settings';
import { useToastStore } from '../../store/toast';
import { formatBytes } from '../../utils/format';
import { LOCAL_UPLOAD_ACCOUNT_HASH } from '../../constants/downloads';
import type { DownloadTask } from '../../types';

interface DownloadItemProps {
  task: DownloadTask;
  preview?: boolean;
  compact?: boolean;
  regionLabel?: string;
  countryCode?: string;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onDelete: (id: string) => void;
}

export default function DownloadItem({
  task,
  preview = false,
  compact = false,
  regionLabel = '—',
  countryCode,
  onPause,
  onResume,
  onDelete,
}: DownloadItemProps) {
  const { t } = useTranslation();
  const { defaultCountry } = useSettingsStore();
  const addToast = useToastStore((state) => state.addToast);
  const [qrOpen, setQrOpen] = useState(false);

  const isActive = task.status === 'downloading' || task.status === 'injecting';
  const isPaused = task.status === 'paused';
  const isPreview = preview || isPreviewDownloadTask(task);
  const displayName = task.displayName || task.software.name;
  const detailsHref = `/downloads/${task.id}${
    preview ? '?preview=downloads' : ''
  }`;
  const isStorePackage = task.accountHash !== LOCAL_UPLOAD_ACCOUNT_HASH;
  const canOpenAppDetail =
    !preview && isStorePackage && task.software.id > 0;
  const canShowQr =
    task.status === 'completed' && task.hasFile && isStorePackage;
  const appDetailCountry = countryCode || defaultCountry || 'US';

  function handleOpenQr() {
    if (isPreview) {
      addToast(
        t('downloads.preview.actionHint'),
        'info',
        t('downloads.preview.badge'),
      );
      return;
    }
    setQrOpen(true);
  }

  if (compact) {
    return (
      <Link
        to={detailsHref}
        title={displayName}
        className="bento-card group flex min-w-0 flex-col items-center p-3.5 text-center transition-colors hover:border-[#0071E3]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:hover:border-[#2997FF]/35"
      >
        <AppIcon
          url={task.software.artworkUrl}
          name={displayName}
          size="lg"
        />
        <span className="mt-2.5 w-full truncate text-sm font-semibold text-[#1D1D1F] group-hover:text-[#0062C7] dark:text-[#F5F5F7] dark:group-hover:text-[#2997FF]">
          {displayName}
        </span>
        <span className="mt-1 w-full truncate text-xs tabular-nums text-[#6E6E73] dark:text-[#A1A1A6]">
          v{task.software.version} · {regionLabel}
        </span>
      </Link>
    );
  }

  return (
    <article className="bento-card flex min-w-0 flex-col p-5">
      <Link
        to={detailsHref}
        className="group flex min-w-0 items-start gap-3 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]"
      >
        <AppIcon
          url={task.software.artworkUrl}
          name={displayName}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#1D1D1F] transition-colors group-hover:text-[#0071E3] dark:text-[#F5F5F7] dark:group-hover:text-[#2997FF]">
                {task.favorite && (
                  <span
                    aria-label={t('downloads.favorite.title')}
                    className="mr-1 text-amber-500"
                  >
                    ★
                  </span>
                )}
                {displayName}
              </p>
              <p className="mt-0.5 truncate text-xs text-gray-600 dark:text-gray-400">
                {task.software.artistName}
              </p>
            </div>
            <div className="shrink-0 whitespace-nowrap">
              <Badge status={task.status} />
            </div>
          </div>
          <p
            title={task.software.bundleID}
            className="mt-1 truncate font-mono text-[11px] text-gray-500 dark:text-gray-400"
          >
            {task.software.bundleID}
          </p>
        </div>
      </Link>

      <dl className="mt-3 grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
        <SummaryItem
          label={t('downloads.package.version')}
          value={task.software.version}
        />
        <SummaryItem
          label={t('downloads.package.size')}
          value={formatBytes(task.software.fileSizeBytes)}
        />
        <SummaryItem
          label={t('downloads.package.minOs')}
          value={`iOS ${task.software.minimumOsVersion || '—'}`}
        />
        <SummaryItem
          label={t('downloads.filters.region')}
          value={regionLabel}
        />
      </dl>

      {(isActive || isPaused) && (
        <div className="mt-3">
          <ProgressBar progress={task.progress} label={displayName} />
          <div className="mt-1.5 flex min-w-0 justify-between gap-3 text-xs font-medium tabular-nums text-gray-600 dark:text-gray-400">
            <span>{Math.round(task.progress)}%</span>
            {task.speed && isActive && (
              <span className="max-w-[55%] truncate text-right">
                {task.speed}
              </span>
            )}
          </div>
        </div>
      )}

      {task.error && (
        <p className="mt-3 break-words rounded-lg bg-red-50 p-2.5 text-xs font-medium text-red-700 dark:bg-red-950/40 dark:text-red-400">
          {task.error}
        </p>
      )}

      {canShowQr && (
        <div className="mt-3 border-t border-gray-100 pt-3 dark:border-gray-800">
          <PackageQuickActions task={task} size="compact" />
        </div>
      )}

      <div className="mt-auto grid min-w-0 grid-flow-col auto-cols-fr gap-2 pt-2">
        {canOpenAppDetail && !isActive && !isPaused && (
          <Link
            to={`/search/${task.software.id}`}
            state={{ app: task.software, country: appDetailCountry }}
            className="bento-btn-tint bento-btn-sm min-w-0 gap-1.5 px-2.5 text-center transition-colors"
          >
            <AppInfoIcon />
            <span className="truncate">{t('downloads.package.appDetail')}</span>
          </Link>
        )}
        {isActive ? (
          <button
            type="button"
            onClick={() => onPause(task.id)}
            className="bento-btn-secondary bento-btn-sm min-w-0 px-2.5 transition-colors"
          >
            <span className="truncate">{t('downloads.package.pause')}</span>
          </button>
        ) : isPaused ? (
          <button
            type="button"
            onClick={() => onResume(task.id)}
            className="bento-btn-tint bento-btn-sm min-w-0 px-2.5 transition-colors"
          >
            <span className="truncate">{t('downloads.package.resume')}</span>
          </button>
        ) : canShowQr ? (
          <button
            type="button"
            onClick={handleOpenQr}
            aria-label={t('downloads.package.qrCode')}
            className="bento-btn-secondary bento-btn-sm min-w-0 gap-1.5 px-2.5 transition-colors"
          >
            <QrIcon />
            <span className="truncate">{t('downloads.package.qrCode')}</span>
          </button>
        ) : (
          <Link
            to={detailsHref}
            className="bento-btn-secondary bento-btn-sm min-w-0 px-2.5 text-center transition-colors"
          >
            <span className="truncate">{t('downloads.package.title')}</span>
          </Link>
        )}
        {task.canManage !== false && (
          <button
            type="button"
            onClick={() => onDelete(task.id)}
            className="bento-btn-danger bento-btn-sm min-w-0 gap-1.5 px-2.5 transition-colors"
          >
            <TrashIcon />
            <span className="truncate">{t('downloads.package.delete')}</span>
          </button>
        )}
      </div>

      {canShowQr && !isPreview && (
        <PackageQrModal
          open={qrOpen}
          onClose={() => setQrOpen(false)}
          task={task}
        />
      )}
    </article>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="bento-subcard min-w-0 px-3 py-2">
      <dt className="truncate text-[10px] font-medium uppercase tracking-wide text-[#6E6E73] dark:text-[#A1A1A6]">
        {label}
      </dt>
      <dd
        title={value}
        className="mt-0.5 truncate text-xs font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]"
      >
        {value}
      </dd>
    </div>
  );
}

function AppInfoIcon() {
  return (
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
        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
      />
    </svg>
  );
}

function QrIcon() {
  return (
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
        d="M3.75 4.5h5.25v5.25H3.75V4.5Zm0 9.75h5.25v5.25H3.75v-5.25Zm11.25-9.75h5.25v5.25H15V4.5ZM15 14.25h2.25v2.25H15v-2.25Zm3 3h2.25v2.25H18v-2.25Zm-3 2.25h2.25m3-5.25v2.25"
      />
    </svg>
  );
}

function TrashIcon() {
  return (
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
        d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
      />
    </svg>
  );
}
