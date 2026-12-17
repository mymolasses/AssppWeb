import { useEffect, useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface ScrollLockSnapshot {
  body: HTMLElement;
  root: HTMLElement;
  bodyOverflow: string;
  bodyOverscrollBehavior: string;
  bodyPaddingRight: string;
  rootOverflow: string;
  rootOverscrollBehavior: string;
}

let scrollLockCount = 0;
let scrollLockSnapshot: ScrollLockSnapshot | null = null;

function lockBackgroundScroll() {
  if (scrollLockCount === 0) {
    const body = document.body;
    const root = document.documentElement;
    const scrollbarWidth = Math.max(0, window.innerWidth - root.clientWidth);

    scrollLockSnapshot = {
      body,
      root,
      bodyOverflow: body.style.overflow,
      bodyOverscrollBehavior: body.style.overscrollBehavior,
      bodyPaddingRight: body.style.paddingRight,
      rootOverflow: root.style.overflow,
      rootOverscrollBehavior: root.style.overscrollBehavior,
    };

    if (scrollbarWidth > 0) {
      const currentPadding = Number.parseFloat(window.getComputedStyle(body).paddingRight);
      body.style.paddingRight = `${(Number.isFinite(currentPadding) ? currentPadding : 0) + scrollbarWidth}px`;
    }

    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';
    root.style.overflow = 'hidden';
    root.style.overscrollBehavior = 'none';
  }

  scrollLockCount += 1;

  return () => {
    scrollLockCount = Math.max(0, scrollLockCount - 1);
    if (scrollLockCount !== 0 || !scrollLockSnapshot) return;

    const snapshot = scrollLockSnapshot;
    snapshot.body.style.overflow = snapshot.bodyOverflow;
    snapshot.body.style.overscrollBehavior = snapshot.bodyOverscrollBehavior;
    snapshot.body.style.paddingRight = snapshot.bodyPaddingRight;
    snapshot.root.style.overflow = snapshot.rootOverflow;
    snapshot.root.style.overscrollBehavior = snapshot.rootOverscrollBehavior;
    scrollLockSnapshot = null;
  };
}

export default function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    return lockBackgroundScroll();
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto overscroll-contain bg-black/35 backdrop-blur-md"
      style={{
        paddingTop: 'calc(1rem + env(safe-area-inset-top))',
        paddingRight: 'calc(1rem + env(safe-area-inset-right))',
        paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))',
        paddingLeft: 'calc(1rem + env(safe-area-inset-left))',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-sm overflow-y-auto overscroll-contain rounded-3xl border border-black/[0.06] bg-white/95 p-6 text-[#1D1D1F] shadow-[0_24px_70px_-20px_rgba(0,0,0,0.32)] backdrop-blur-2xl dark:border-white/[0.1] dark:bg-[#1C1C1E]/95 dark:text-[#F5F5F7] dark:shadow-black/70"
        style={{
          maxHeight: 'calc(100dvh - 2rem - env(safe-area-inset-top) - env(safe-area-inset-bottom))',
        }}
      >
        <h3 id={titleId} className="mb-4 text-lg font-semibold tracking-tight">
          {title}
        </h3>
        {children}
      </div>
    </div>,
    document.body,
  );
}
