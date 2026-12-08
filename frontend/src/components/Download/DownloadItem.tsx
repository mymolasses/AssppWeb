import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AppIcon from '../common/AppIcon';
import Badge from '../common/Badge';
import ProgressBar from '../common/ProgressBar';
import PackageQuickActions from './PackageQuickActions';
import { useSettingsStore } from '../../store/settings';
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

  const isActive = task.status === 'downloading' || task.status === 'injecting';
  const isPaused = task.status === 'paused';
  const displayName = task.displayName || task.software.name;
  const detailsHref = `/downloads/${task.id}${
    preview ? '?preview=downloads' : ''
  }`;
  const canOpenAppDetail =
    !preview &&
    task.accountHash !== LOCAL_UPLOAD_ACCOUNT_HASH &&
    task.software.id > 0;
  const appDetailCountry = countryCode || defaultCountry || 'US';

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
      <div className="flex min-w-0 items-start gap-3">
        <AppIcon
          url={task.software.artworkUrl}
          name={displayName}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <Link
                to={detailsHref}
                className="block truncate text-sm font-semibold text-gray-900 transition-colors hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
              >
                {task.favorite && <span aria-label={t('downloads.favorite.title')} className="mr-1 text-amber-500">★</span>}{displayName}
              </Link>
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
      </div>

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

      {task.status === 'completed' &&
        task.hasFile &&
        task.accountHash !== LOCAL_UPLOAD_ACCOUNT_HASH && (
          <div className="mt-3 border-t border-gray-100 pt-3 dark:border-gray-800">
            <PackageQuickActions task={task} size="compact" />
          </div>
        )}

      <div className="mt-auto grid min-w-0 grid-flow-col auto-cols-fr gap-2 pt-3.5">
        {canOpenAppDetail && !isActive && !isPaused && (
          <Link
            to={`/search/${task.software.id}`}
            state={{ app: task.software, country: appDetailCountry }}
            className="inline-flex min-h-10 min-w-0 items-center justify-center rounded-full border border-[#0071E3]/20 bg-[#0071E3]/[0.08] px-2.5 py-2 text-center text-xs font-medium text-[#0062C7] transition-colors hover:bg-[#0071E3]/[0.14] dark:border-[#2997FF]/25 dark:bg-[#2997FF]/[0.14] dark:text-[#2997FF]"
          >
            <span className="truncate">{t('downloads.package.appDetail')}</span>
          </Link>
        )}
        {isActive ? (
          <button
            type="button"
            onClick={() => onPause(task.id)}
            className="bento-btn-secondary min-h-10 min-w-0 px-2.5 py-2 text-xs transition-colors"
          >
            <span className="truncate">{t('downloads.package.pause')}</span>
          </button>
        ) : isPaused ? (
          <button
            type="button"
            onClick={() => onResume(task.id)}
            className="inline-flex min-h-10 min-w-0 items-center justify-center rounded-full border border-[#0071E3]/25 bg-[#0071E3]/[0.08] px-2.5 py-2 text-xs font-medium text-[#0062C7] transition-colors hover:bg-[#0071E3]/[0.14] dark:border-[#2997FF]/25 dark:bg-[#2997FF]/[0.14] dark:text-[#2997FF]"
          >
            <span className="truncate">{t('downloads.package.resume')}</span>
          </button>
        ) : (
          <Link
            to={detailsHref}
            className="bento-btn-secondary min-h-10 min-w-0 px-2.5 py-2 text-center text-xs transition-colors"
          >
            <span className="truncate">{t('downloads.package.title')}</span>
          </Link>
        )}
        {task.canManage !== false && (
          <button
            type="button"
            onClick={() => onDelete(task.id)}
            className="inline-flex min-h-10 min-w-0 items-center justify-center rounded-full border border-red-500/20 bg-red-50/70 px-2.5 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-100/80 dark:border-red-500/25 dark:bg-red-950/35 dark:text-red-400 dark:hover:bg-red-950/60"
          >
            <span className="truncate">{t('downloads.package.delete')}</span>
          </button>
        )}
      </div>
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
