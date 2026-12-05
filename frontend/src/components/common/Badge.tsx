import { useTranslation } from 'react-i18next';

interface BadgeProps {
  status:
    'pending' | 'downloading' | 'paused' | 'injecting' | 'completed' | 'failed';
}

const styles: Record<BadgeProps['status'], string> = {
  pending:
    'border-black/[0.06] bg-[#F5F5F7] text-[#515154] dark:border-white/[0.08] dark:bg-[#2C2C2E] dark:text-[#D1D1D6]',
  downloading:
    'border-[#0071E3]/20 bg-[#0071E3]/[0.08] text-[#0062C7] dark:border-[#2997FF]/25 dark:bg-[#2997FF]/[0.14] dark:text-[#2997FF]',
  paused:
    'border-amber-500/25 bg-amber-50 text-amber-800 dark:border-amber-400/25 dark:bg-amber-950/50 dark:text-amber-300',
  injecting:
    'border-purple-500/25 bg-purple-50 text-purple-700 dark:border-purple-400/25 dark:bg-purple-950/50 dark:text-purple-300',
  completed:
    'border-green-600/20 bg-green-50 text-green-800 dark:border-green-400/25 dark:bg-green-950/50 dark:text-green-300',
  failed:
    'border-red-500/20 bg-red-50 text-red-700 dark:border-red-400/25 dark:bg-red-950/50 dark:text-red-300',
};

const dotStyles: Record<BadgeProps['status'], string> = {
  pending: 'bg-gray-400 dark:bg-gray-500',
  downloading: 'bg-blue-500 dark:bg-blue-400',
  paused: 'bg-amber-500 dark:bg-amber-400',
  injecting: 'bg-purple-500 dark:bg-purple-400',
  completed: 'bg-green-500 dark:bg-green-400',
  failed: 'bg-red-500 dark:bg-red-400',
};

export default function Badge({ status }: BadgeProps) {
  const { t } = useTranslation();

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium leading-none ${styles[status]}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${dotStyles[status]}`}
      />
      {t(`downloads.status.${status}`)}
    </span>
  );
}
