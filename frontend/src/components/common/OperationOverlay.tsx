import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useOperations } from '../../store/operations';

export default function OperationOverlay() {
  const { t } = useTranslation();
  const active = useOperations((s) => s.active);
  const operation = active[active.length - 1];
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!operation) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [operation?.id]);
  if (!operation) return null;
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30 p-6 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={t('operation.' + operation.kind)}
    >
      <div
        className="bento-card w-full max-w-sm p-7 text-center"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <span
          className="mx-auto mb-5 block h-10 w-10 animate-spin rounded-full border-[3px] border-[#0071E3]/15 border-t-[#0071E3] dark:border-white/10 dark:border-t-[#2997FF]"
          aria-hidden="true"
        />
        <h2 className="text-[17px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">{t('operation.' + operation.kind)}</h2>
        {operation.mode && (
          <p className="mt-2 text-sm font-medium text-[#0062C7] dark:text-[#2997FF]">{t('authMode.' + operation.mode)}</p>
        )}
        <p className="mt-2 text-sm text-[#515154] dark:text-[#D1D1D6]">{operation.detail || t('operation.wait')}</p>
        <p className="mt-4 text-xs tabular-nums text-[#6E6E73] dark:text-[#A1A1A6]">
          {t('operation.elapsed', { seconds: Math.max(0, Math.floor((now - operation.started) / 1000)) })}
        </p>
      </div>
    </div>
  );
}
