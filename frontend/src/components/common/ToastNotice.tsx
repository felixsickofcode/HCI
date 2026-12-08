import React, { useEffect } from 'react';

export type ToastKind = 'achievement' | 'success' | 'encouragement';

export interface ToastNoticeProps {
  kind: ToastKind;
  title: string;
  message: string;
  xpGained?: number;
  stacked?: boolean;
  fastClosing?: boolean;
  onClose: () => void;
}

// Màu chỉ từ token (docs/design/DESIGN.md). eyebrow viết thường, không in hoa cả câu.
const styles: Record<
  ToastKind,
  { icon: string; accent: string; glow: string; ring: string; pill: string; iconSurface: string; eyebrow: string }
> = {
  achievement: {
    icon: 'workspace_premium',
    accent: 'bg-tertiary',
    glow: 'bg-tertiary',
    ring: 'ring-tertiary-fixed/80',
    pill: 'bg-tertiary-fixed/70 text-on-tertiary-fixed',
    iconSurface: 'bg-tertiary-fixed text-on-tertiary-fixed',
    eyebrow: 'Thành tựu mới',
  },
  success: {
    icon: 'check_circle',
    accent: 'bg-primary',
    glow: 'bg-primary',
    ring: 'ring-primary-fixed/80',
    pill: 'bg-primary-fixed/70 text-on-primary-fixed',
    iconSurface: 'bg-primary-fixed text-on-primary-fixed',
    eyebrow: 'Tuyệt vời',
  },
  encouragement: {
    icon: 'lightbulb',
    accent: 'bg-secondary',
    glow: 'bg-secondary',
    ring: 'ring-secondary-container/80',
    pill: 'bg-secondary-container/80 text-on-secondary-fixed',
    iconSurface: 'bg-secondary-container text-on-secondary-fixed',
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
      className={`${stacked ? 'pointer-events-none w-full animate-toast-drop-stacked' : 'pointer-events-none fixed left-1/2 top-[5.5rem] z-[100] w-[min(34rem,calc(100vw-1.5rem))] px-0.5 animate-toast-drop'} ${fastClosing ? 'opacity-0 transition-opacity duration-100' : ''}`}
    >
      <section
        role="status"
        aria-live="polite"
        className="pointer-events-auto relative flex items-center gap-4 overflow-hidden rounded-panel border border-outline-variant/80 bg-surface-container-lowest/95 p-4 backdrop-blur-md shadow-[0_16px_40px_rgb(var(--c-primary)/0.18)]"
      >
        <span className={`pointer-events-none absolute -left-8 -top-8 h-28 w-28 rounded-full opacity-25 blur-2xl ${style.glow}`} aria-hidden="true" />
        <span className={`relative grid h-12 w-12 shrink-0 place-items-center rounded-full ring-4 ${style.iconSurface} ${style.ring}`} aria-hidden="true">
          <span className="material-symbols-outlined text-[24px] [font-variation-settings:'FILL'_1]">{style.icon}</span>
        </span>
        <div className="relative min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-label font-emphasis ${style.pill}`}>
              {style.eyebrow}
            </span>
            {typeof xpGained === 'number' && xpGained > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-tertiary-fixed px-2.5 py-0.5 text-sm font-label font-strong text-on-tertiary-fixed ring-1 ring-tertiary/30">
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">bolt</span>+{xpGained} XP
              </span>
            )}
          </div>
          <p className="mt-1.5 text-base font-label font-strong leading-snug text-on-surface">{title}</p>
          <p className="mt-0.5 text-sm leading-relaxed text-on-surface-variant sm:text-base">{message}</p>
        </div>
        <button
          type="button"
          aria-label="Đóng thông báo"
          onClick={onClose}
          className="relative grid h-11 w-11 shrink-0 place-items-center self-start rounded-full text-secondary transition-colors hover:bg-surface-container dark:hover:bg-white/[0.08] hover:text-on-surface motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
        </button>
        <span
          className={`absolute inset-x-0 bottom-0 h-[3px] origin-left rounded-full ${fastClosing ? 'scale-x-0 transition-transform duration-100' : 'animate-toast-progress'} ${style.accent}`}
          aria-hidden="true"
        />
      </section>
    </div>
  );
};
