import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import ProgressBar from '../common/ProgressBar';
import PackageQrModal, { copyInstallText } from './PackageQrModal';
import { isPreviewDownloadTask } from './previewTasks';
import { useToastStore } from '../../store/toast';
import { getInstallInfo } from '../../api/install';
import {
  downloadPackage,
  type PackageDownloadProgress,
} from '../../api/packageDownload';
import { formatBytes } from '../../utils/format';
import type { DownloadTask } from '../../types';

interface PackageQuickActionsProps {
  task: DownloadTask;
  size?: 'compact' | 'default';
}

const iconClassName = 'h-4 w-4 shrink-0';

export default function PackageQuickActions({
  task,
  size = 'default',
}: PackageQuickActionsProps) {
  const { t } = useTranslation();
  const addToast = useToastStore((state) => state.addToast);
  const [downloadProgress, setDownloadProgress] =
    useState<PackageDownloadProgress | null>(null);
  const downloadController = useRef<AbortController | null>(null);
  const [installRequested, setInstallRequested] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  useEffect(() => () => downloadController.current?.abort(), []);

  if (task.status !== 'completed' || !task.hasFile) return null;

  const installInfo = getInstallInfo(task.id);
  const isPreview = isPreviewDownloadTask(task);
  const sizeClass =
    size === 'compact'
      ? 'bento-btn-sm px-2.5'
      : 'bento-btn-sm px-3 sm:min-h-11 sm:px-4 sm:text-sm';
  const secondaryButton = `bento-btn-secondary ${sizeClass} min-w-0 gap-1.5 transition-colors`;

  function showPreviewNotice() {
    addToast(
      t('downloads.preview.actionHint'),
      'info',
      t('downloads.preview.badge'),
    );
  }

  function handleInstall(event: MouseEvent<HTMLAnchorElement>) {
    if (isPreview) {
      event.preventDefault();
      showPreviewNotice();
      return;
    }

    setInstallRequested(true);

    addToast(
      task.displayName || task.software.name,
      'info',
      t('toast.title.installStarted'),
    );
  }

  async function handleShare() {
    if (isPreview) {
      showPreviewNotice();
      return;
    }

    setQrOpen(true);

    try {
      await copyInstallText(installInfo.installUrl);
      addToast(
        t('downloads.package.copied'),
        'success',
        t('toast.title.shareAcquired'),
      );
    } catch {
      // QR share modal is already open with an explicit Copy Link button.
    }
  }

  async function handleDownload() {
    if (isPreview) {
      showPreviewNotice();
      return;
    }
    if (downloadController.current) return;
    const controller = new AbortController();
    downloadController.current = controller;
    setDownloadProgress({ loaded: 0 });

    addToast(
      task.displayName || task.software.name,
      'info',
      t('toast.title.downloadIpaStarted'),
    );

    try {
      const blob = await downloadPackage(
        task.id,
        task.accountHash,
        setDownloadProgress,
        controller.signal,
      );
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = packageFileName(task);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      // Safari may consume the object URL after the click handler has returned.
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch {
      if (controller.signal.aborted) return;
      addToast(
        t('downloads.package.downloadFailed'),
        'error',
        t('downloads.package.downloadIpa'),
      );
    } finally {
      downloadController.current = null;
      setDownloadProgress(null);
    }
  }

  return (
    <>
      <div
        className="grid min-w-0 grid-cols-3 gap-2"
        aria-label={t('downloads.package.quickActions')}
        data-testid="package-quick-actions"
      >
        <a
          href={installInfo.installUrl}
          onClick={handleInstall}
          className={`bento-btn-primary ${sizeClass} min-w-0 gap-1.5 transition-colors`}
          aria-label={t('downloads.package.install')}
        >
          <InstallIcon />
          <span className="truncate">
            {t('downloads.package.installShort')}
          </span>
        </a>

        <button
          type="button"
          onClick={() => void handleShare()}
          className={secondaryButton}
          aria-label={t('downloads.package.share')}
        >
          <ShareIcon />
          <span className="truncate">{t('downloads.package.share')}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={downloadProgress !== null}
          className={secondaryButton}
          aria-label={t('downloads.package.downloadIpa')}
        >
          <DownloadIcon />
          <span className="truncate">
            {t('downloads.package.downloadShort')}
          </span>
        </button>

        {downloadProgress && (
          <div className="col-span-3 min-w-0 space-y-2" role="status">
            {downloadProgress.total ? (
              <ProgressBar
                progress={
                  (downloadProgress.loaded / downloadProgress.total) * 100
                }
                label={t('downloads.package.downloadIpa')}
              />
            ) : (
              <span className="block text-xs text-gray-500 dark:text-gray-400">
                {t('downloads.package.receiving')}
              </span>
            )}
            <div className="flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
              <span>
                {formatBytes(String(downloadProgress.loaded))}
                {downloadProgress.total
                  ? ` / ${formatBytes(String(downloadProgress.total))} · ${Math.min(
                      100,
                      Math.floor(
                        (downloadProgress.loaded / downloadProgress.total) *
                          100,
                      ),
                    )}%`
                  : ''}
              </span>
              <button
                type="button"
                onClick={() => downloadController.current?.abort()}
                className="font-medium text-[#0071E3] hover:underline dark:text-[#2997FF]"
              >
                {t('downloads.package.cancelDownload')}
              </button>
            </div>
          </div>
        )}

        {installRequested && (
          <p
            role="status"
            className="col-span-3 text-xs text-gray-500 dark:text-gray-400"
          >
            {t('downloads.package.installHint')}
          </p>
        )}
      </div>

      {!isPreview && (
        <PackageQrModal
          open={qrOpen}
          onClose={() => setQrOpen(false)}
          task={task}
        />
      )}
    </>
  );
}

function packageFileName(task: DownloadTask): string {
  const unsafeName = `${task.displayName || task.software.name}_${
    task.software.version
  }`;
  const safeName = unsafeName.replace(/[\\/:*?"<>|]/g, '-');
  return `${safeName}.ipa`;
}

function InstallIcon() {
  return (
    <svg
      aria-hidden="true"
      className={iconClassName}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 3v12m0 0 4-4m-4 4-4-4M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"
      />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg
      aria-hidden="true"
      className={iconClassName}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7 12v7a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-7M12 3v12m0-12 4 4m-4-4L8 7"
      />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg
      aria-hidden="true"
      className={iconClassName}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 3v12m0 0 4-4m-4 4-4-4M5 19h14"
      />
    </svg>
  );
}
