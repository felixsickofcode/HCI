import React, { useEffect } from 'react';

export type ToastKind = 'achievement' | 'success' | 'encouragement';

export interface ToastNoticeProps {
  kind: ToastKind;
  title: string;
  message: string;
  xpGained?: number;
  onClose: () => void;
}

const styles: Record<ToastKind, { icon: string; accent: string; iconSurface: string; eyebrow: string }> = {
  achievement: { icon: 'workspace_premium', accent: 'from-amber-400 via-yellow-400 to-orange-400', iconSurface: 'bg-amber-100 text-amber-700', eyebrow: 'THÀNH TỰU MỚI' },
  success: { icon: 'celebration', accent: 'from-emerald-500 via-teal-400 to-cyan-400', iconSurface: 'bg-emerald-100 text-emerald-700', eyebrow: 'TUYỆT VỜI' },
  encouragement: { icon: 'sentiment_satisfied', accent: 'from-sky-500 via-blue-400 to-indigo-400', iconSurface: 'bg-sky-100 text-sky-700', eyebrow: 'CỨ TIẾP TỤC NHÉ' },
};

export const ToastNotice: React.FC<ToastNoticeProps> = ({ kind, title, message, xpGained, onClose }) => {
  const style = styles[kind];
  useEffect(() => {
    const timer = window.setTimeout(onClose, 4300);
    return () => window.clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="pointer-events-none fixed left-1/2 top-[5.5rem] z-[100] w-[min(34rem,calc(100vw-1.5rem))] px-0.5 animate-toast-drop">
      <section role="status" aria-live="polite" className="pointer-events-auto relative flex min-h-[5.75rem] items-center gap-3.5 overflow-hidden rounded-[1.35rem] border border-white bg-gradient-to-r from-white via-[#fffefa] to-[#fffaf0] p-3.5 shadow-[0_16px_48px_rgba(34,45,70,0.22)] sm:gap-4 sm:p-4">
        <span className={`absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b ${style.accent}`} />
        <span className={`relative ml-1 grid h-12 w-12 shrink-0 place-items-center rounded-[1rem] ${style.iconSurface} shadow-inner`}>
          <span className="absolute inset-0 rounded-[1rem] bg-gradient-to-br opacity-30" />
          <span className="material-symbols-outlined relative text-[27px] [font-variation-settings:'FILL'_1]">{style.icon}</span>
          <span className="absolute -right-1 -top-1 text-xs text-amber-400" aria-hidden="true">✦</span>
        </span>
        <div className="min-w-0 flex-1 py-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[9px] font-extrabold tracking-[0.16em] text-stone-400">{style.eyebrow}</span>
            {typeof xpGained === 'number' && xpGained > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800"><span className="material-symbols-outlined text-[12px]">bolt</span>+{xpGained} XP</span>}
          </div>
          <p className="mt-0.5 truncate text-sm font-extrabold leading-snug text-[#20263a] sm:text-[15px]">{title}</p>
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-stone-600 sm:text-xs">{message}</p>
        </div>
        <button type="button" aria-label="Đóng thông báo" onClick={onClose} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
        <span className={`absolute inset-x-0 bottom-0 h-[2px] origin-left animate-toast-progress bg-gradient-to-r ${style.accent}`} aria-hidden="true" />
      </section>
    </div>
  );
};
