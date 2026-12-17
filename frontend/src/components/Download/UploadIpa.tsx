import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import Alert from '../common/Alert';
import ProgressBar from '../common/ProgressBar';
import { useDownloadsStore } from '../../store/downloads';
import { useToastStore } from '../../store/toast';
import { uploadIpa } from '../../api/downloads';
import { getErrorMessage } from '../../utils/error';

export default function UploadIpa() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fetchTasks = useDownloadsStore((s) => s.fetchTasks);
  const addToast = useToastStore((s) => s.addToast);

  const [file, setFile] = useState<File | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file || uploading) return;

    setUploading(true);
    setProgress(0);
    try {
      const task = await uploadIpa(file, displayName, setProgress);
      await fetchTasks();
      addToast(t('downloads.upload.success'), 'success');
      navigate(`/downloads/${task.id}`);
    } catch (err) {
      addToast(getErrorMessage(err, t('downloads.upload.failed')), 'error');
    } finally {
      setUploading(false);
    }
  }

  return (
    <PageContainer title={t('downloads.upload.title')}>
      <div className="max-w-[42rem]">
        <form onSubmit={handleUpload} className="space-y-5">
          <section className="bento-card space-y-5 p-5 sm:p-6">
            <div
              className="bento-empty cursor-pointer p-7 text-center transition-colors hover:border-[#0071E3]/40 dark:hover:border-[#2997FF]/45"
              onClick={() => inputRef.current?.click()}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".ipa,application/octet-stream"
                className="hidden"
                disabled={uploading}
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setProgress(0);
                }}
              />
              <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0071E3]/[0.1] text-[#0071E3] dark:bg-[#2997FF]/[0.16] dark:text-[#2997FF]">
                <svg
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.8}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2"
                  />
                </svg>
              </div>
              <p className="break-all text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {file ? file.name : t('downloads.upload.choose')}
              </p>
              <p className="mt-1.5 text-sm text-[#6E6E73] dark:text-[#A1A1A6]">
                {t('downloads.upload.help')}
              </p>
            </div>

            <div>
              <label
                htmlFor="upload-display-name"
                className="mb-1.5 block text-sm font-medium text-[#515154] dark:text-[#D1D1D6]"
              >
                {t('downloads.upload.displayName')}
              </label>
              <input
                id="upload-display-name"
                type="text"
                maxLength={120}
                value={displayName}
                disabled={uploading}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder={t('downloads.upload.displayNamePlaceholder')}
                className="bento-field w-full px-3.5 py-2.5 text-[15px] transition-colors disabled:opacity-55"
              />
              <p className="mt-1.5 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                {t('downloads.upload.displayNameHelp')}
              </p>
            </div>

            {uploading && (
              <div className="space-y-2">
                <ProgressBar progress={progress} />
                <div className="flex justify-between text-xs font-medium tabular-nums text-[#6E6E73] dark:text-[#A1A1A6]">
                  <span>{t('downloads.upload.uploading')}</span>
                  <span>{progress}%</span>
                </div>
              </div>
            )}

            <Alert type="warning">{t('downloads.upload.note')}</Alert>
          </section>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3">
            <button
              type="submit"
              disabled={!file || uploading}
              className="bento-btn-primary min-w-0 px-6 transition-colors disabled:cursor-not-allowed"
            >
              <span className="truncate">
                {uploading
                  ? t('downloads.upload.uploading')
                  : t('downloads.upload.submit')}
              </span>
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => navigate('/downloads')}
              className="bento-btn-secondary min-w-0 px-5 transition-colors"
            >
              <span className="truncate">{t('settings.data.cancel')}</span>
            </button>
          </div>
        </form>
      </div>
    </PageContainer>
  );
}
