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
    <div className="ios-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain bg-[#F5F5F7] pb-[calc(6rem+env(safe-area-inset-bottom))] [scrollbar-gutter:stable] transition-colors duration-200 dark:bg-black md:pb-12">
      <div className="@container mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {(title || action) && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 sm:mb-7">
            {title && (
              <h1 className="min-w-0 text-[1.625rem] font-semibold leading-[1.2] tracking-[-0.028em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[1.75rem] sm:leading-[2.125rem]">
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
