import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import AppIcon from '../common/AppIcon';
import Modal from '../common/Modal';
import { useToastStore } from '../../store/toast';
import { getInstallInfo } from '../../api/install';
import type { DownloadTask } from '../../types';

interface PackageQrModalProps {
  open: boolean;
  onClose: () => void;
  task: DownloadTask;
}

export async function copyInstallText(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const textArea = document.createElement('textarea');
  textArea.value = value;
  textArea.style.position = 'fixed';
  textArea.style.left = '-999999px';
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  document.execCommand('copy');
  textArea.remove();
}

export default function PackageQrModal({
  open,
  onClose,
  task,
}: PackageQrModalProps) {
  const { t } = useTranslation();
  const addToast = useToastStore((state) => state.addToast);
  const qrWrapRef = useRef<HTMLDivElement | null>(null);

  if (!open) return null;

  const displayName = task.displayName || task.software.name;
  const installInfo = getInstallInfo(task.id);

  async function handleCopyLink() {
    try {
      await copyInstallText(installInfo.installUrl);
      addToast(
        t('downloads.package.copied'),
        'success',
        t('toast.title.shareAcquired'),
      );
    } catch {
      addToast(
        t('downloads.package.shareFailed'),
        'error',
        t('downloads.package.share'),
      );
    }
  }

  function handleSaveQr() {
    const svg = qrWrapRef.current?.querySelector('svg');
    if (!svg) return;

    const xml = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      const size = 560;
      const padding = 48;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      URL.revokeObjectURL(svgUrl);
      if (!ctx) return;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, padding, padding, size - padding * 2, size - padding * 2);

      canvas.toBlob((blob) => {
        if (!blob) return;
        const blobUrl = URL.createObjectURL(blob);
        const safeName = `${displayName}_${task.software.version}`.replace(
          /[\\/:*?"<>|]/g,
          '-',
        );
        const anchor = document.createElement('a');
        anchor.href = blobUrl;
        anchor.download = `${safeName}_qrcode.png`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
      }, 'image/png');
    };

    img.onerror = () => {
      URL.revokeObjectURL(svgUrl);
    };

    img.src = svgUrl;
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('downloads.package.qrShareTitle')}
    >
      <div className="min-w-0 space-y-4">
        <div className="bento-subcard flex min-w-0 items-center gap-3 p-3">
          <AppIcon
            url={task.software.artworkUrl}
            name={displayName}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {displayName}
            </p>
            <p className="mt-0.5 truncate text-xs tabular-nums text-[#6E6E73] dark:text-[#A1A1A6]">
              v{task.software.version}
              {task.software.bundleID ? ` · ${task.software.bundleID}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center">
          <div
            ref={qrWrapRef}
            className="rounded-2xl border border-black/[0.06] bg-white p-4 shadow-xs"
          >
            <QRCodeSVG
              value={installInfo.installUrl}
              size={204}
              level="M"
              className="block"
            />
          </div>
          <p className="mt-3 max-w-xs text-center text-xs leading-5 text-[#6E6E73] dark:text-[#A1A1A6]">
            {t('downloads.package.qrShareHint')}
          </p>
        </div>

        <div className="grid min-w-0 grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="bento-btn-primary min-w-0 gap-1.5 px-4 transition-colors"
          >
            <CopyIcon />
            <span className="truncate">{t('downloads.package.copyLink')}</span>
          </button>
          <button
            type="button"
            onClick={handleSaveQr}
            className="bento-btn-secondary min-w-0 gap-1.5 px-4 transition-colors"
          >
            <QrDownloadIcon />
            <span className="truncate">{t('downloads.package.saveQr')}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}

function CopyIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M8 16H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2m-6 12h8a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2Z"
      />
    </svg>
  );
}

function QrDownloadIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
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
