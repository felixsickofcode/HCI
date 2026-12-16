import React, { useEffect } from 'react';

export type ToastKind = 'achievement' | 'success' | 'encouragement';

export interface ToastNoticeProps {
  kind: ToastKind;
  title: string;
  message?: string;
  xpGained?: number;
  stacked?: boolean;
  fastClosing?: boolean;
  onClose: () => void;
}

// Màu chỉ từ token (docs/design/DESIGN.md). eyebrow viết thường, không in hoa cả câu.
const styles: Record<
  ToastKind,
  { icon: string; accent: string; iconSurface: string; eyebrow: string }
> = {
  achievement: {
    icon: 'workspace_premium',
    accent: 'bg-tertiary',
    iconSurface: 'bg-tertiary-fixed text-on-tertiary-fixed',
    eyebrow: 'Thành tựu mới',
  },
  success: {
    icon: 'check_circle',
    accent: 'bg-primary',
    iconSurface: 'bg-primary-fixed text-on-primary-fixed',
    eyebrow: 'Tuyệt vời',
  },
  encouragement: {
    icon: 'lightbulb',
    accent: 'bg-secondary',
    iconSurface: 'bg-surface-container text-on-surface-variant',
    eyebrow: 'Cứ tiếp tục nhé',
  },
};

export const ToastNotice: React.FC<ToastNoticeProps> = ({
  kind,
  title,
  message,
  xpGained,
  stacked = false,
  fastClosing = false,
  onClose,
}) => {
  const style = styles[kind];
  useEffect(() => {
    const timer = window.setTimeout(onClose, fastClosing ? 100 : 4300);
    return () => window.clearTimeout(timer);
  }, [fastClosing, onClose]);

  return (
    <div
      className={`${stacked ? 'pointer-events-none w-full animate-toast-drop-stacked' : 'pointer-events-none fixed right-4 sm:right-6 top-[66.67%] z-[100] w-[min(20rem,calc(100vw-2rem))] px-0.5 animate-toast-drop-stacked'} ${fastClosing ? 'opacity-0 transition-opacity duration-100' : ''}`}
    >
      <section
        role="status"
        aria-live="polite"
        className="pointer-events-auto relative flex items-center gap-2.5 overflow-hidden rounded-card bg-surface-container-lowest py-2.5 pl-3.5 pr-2 shadow-ui-float"
      >
        <span className={`absolute inset-y-0 left-0 w-1 ${style.accent}`} aria-hidden="true" />
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-control ${style.iconSurface}`} aria-hidden="true">
          <span className="material-symbols-outlined text-[18px] [font-variation-settings:'FILL'_1]">{style.icon}</span>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-label font-strong leading-snug text-on-surface">{title}</p>
            {typeof xpGained === 'number' && xpGained > 0 && (
              <span className="inline-flex items-center rounded-full bg-primary-fixed px-2 py-0.5 text-sm font-label font-strong text-on-primary-fixed">
                +{xpGained} XP
              </span>
            )}
          </div>
          {message && (
            <p className="mt-0.5 text-sm leading-snug text-on-surface-variant">{message}</p>
          )}
        </div>
        <button
          type="button"
          aria-label="Đóng thông báo"
          onClick={onClose}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-low dark:hover:bg-white/[0.08] hover:text-on-surface motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
        </button>
        <span
          className={`absolute inset-x-0 bottom-0 h-[3px] origin-left ${fastClosing ? 'scale-x-0 transition-transform duration-100' : 'animate-toast-progress'} ${style.accent}`}
          aria-hidden="true"
        />
      </section>
    </div>
  );
};
