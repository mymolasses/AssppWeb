import type { ReactNode } from 'react';

const styles = {
  error:
    'border-red-500/20 bg-red-50/90 text-red-700 dark:border-red-500/25 dark:bg-red-950/40 dark:text-red-300',
  success:
    'border-green-600/20 bg-green-50/90 text-green-800 dark:border-green-500/25 dark:bg-green-950/40 dark:text-green-300',
  warning:
    'border-amber-500/25 bg-amber-50/90 text-amber-800 dark:border-amber-500/25 dark:bg-amber-950/40 dark:text-amber-300',
} as const;

export default function Alert({
  type,
  children,
  className = '',
}: {
  type: keyof typeof styles;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border px-4 py-3 text-sm leading-6 [overflow-wrap:anywhere] ${styles[type]} ${className}`}
    >
      {children}
    </div>
  );
}
