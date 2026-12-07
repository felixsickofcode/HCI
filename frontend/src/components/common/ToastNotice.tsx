import React, { useEffect } from 'react';

export type ToastKind = 'achievement' | 'success' | 'encouragement';

export interface ToastNoticeProps {
  kind: ToastKind;
  title: string;
  message: string;
  xpGained?: number;
  onClose: () => void;
}

// Màu chỉ từ token (docs/design/DESIGN.md). eyebrow viết thường, không in hoa cả câu.
const styles: Record<ToastKind, { icon: string; accent: string; iconSurface: string; eyebrow: string }> = {
  achievement: { icon: 'workspace_premium', accent: 'bg-tertiary', iconSurface: 'bg-tertiary-fixed text-on-tertiary-fixed', eyebrow: 'Thành tựu mới' },
  success: { icon: 'celebration', accent: 'bg-primary', iconSurface: 'bg-primary-fixed text-on-primary-fixed', eyebrow: 'Tuyệt vời' },
  encouragement: { icon: 'sentiment_satisfied', accent: 'bg-secondary', iconSurface: 'bg-secondary-container text-on-secondary-fixed', eyebrow: 'Cứ tiếp tục nhé' },
};

export const ToastNotice: React.FC<ToastNoticeProps> = ({ kind, title, message, xpGained, onClose }) => {
  const style = styles[kind];
  useEffect(() => {
    const timer = window.setTimeout(onClose, 4300);
    return () => window.clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="pointer-events-none fixed left-1/2 top-[5.5rem] z-[100] w-[min(34rem,calc(100vw-1.5rem))] px-0.5 animate-toast-drop">
      <section role="status" aria-live="polite" className="pointer-events-auto relative flex items-center gap-4 overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest p-4 shadow-ui-float">
        <span className={`absolute inset-y-0 left-0 w-1 ${style.accent}`} aria-hidden="true" />
        <span className={`relative ml-1 grid h-12 w-12 shrink-0 place-items-center rounded-control ${style.iconSurface}`} aria-hidden="true">
          <span className="material-symbols-outlined text-[24px] [font-variation-settings:'FILL'_1]">{style.icon}</span>
          <span className="absolute -right-1 -top-1 text-sm text-tertiary">✦</span>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-label font-emphasis text-on-surface-variant">{style.eyebrow}</span>
            {typeof xpGained === 'number' && xpGained > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-tertiary-fixed px-2 py-0.5 text-sm font-label font-strong text-on-tertiary-fixed">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">bolt</span>+{xpGained} XP
              </span>
            )}
          </div>
          <p className="mt-1 text-base font-label font-strong leading-snug text-on-surface">{title}</p>
          <p className="mt-1 text-sm leading-relaxed text-on-surface-variant sm:text-base">{message}</p>
        </div>
        <button
          type="button"
          aria-label="Đóng thông báo"
          onClick={onClose}
          className="grid h-11 w-11 shrink-0 place-items-center self-start rounded-full text-secondary transition-colors hover:bg-surface-container dark:hover:bg-white/[0.08] hover:text-on-surface motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
        </button>
        <span className={`absolute inset-x-0 bottom-0 h-[2px] origin-left animate-toast-progress ${style.accent}`} aria-hidden="true" />
      </section>
    </div>
  );
};
