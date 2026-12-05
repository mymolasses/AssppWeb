import { ReactNode } from 'react';

interface PageContainerProps {
  title?: string;
  children: ReactNode;
  action?: ReactNode;
}

export default function PageContainer({
  title,
  children,
  action,
}: PageContainerProps) {
  return (
    <div className="ios-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain pb-[calc(6.5rem+env(safe-area-inset-bottom))] [scrollbar-gutter:stable] transition-colors duration-200 md:pb-14">
      <div className="@container mx-auto max-w-[1120px] px-4 py-6 sm:px-6 sm:py-8">
        {(title || action) && (
          <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            {title && (
              <h1 className="min-w-0 text-[1.75rem] font-bold leading-[1.15] tracking-[-0.032em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[2.125rem]">
                {title}
              </h1>
            )}
            {action && <div className="ml-auto max-w-full">{action}</div>}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
