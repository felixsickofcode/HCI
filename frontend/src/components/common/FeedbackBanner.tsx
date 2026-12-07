import React from 'react';

export type FeedbackType = 'correct' | 'tryAgain' | 'info' | 'hint';

export interface FeedbackBannerProps {
  message: string;
  type?: FeedbackType;
  className?: string;
  onActionClick?: () => void;
  actionLabel?: string;
}

// Màu chỉ từ token. "Thử lại" dùng tông vàng ấm, không đỏ (docs/design/DESIGN.md).
const typeConfig: Record<FeedbackType, { surface: string; icon: string; iconColor: string }> = {
  correct: { surface: 'bg-success-container text-on-success-container border-success/40', icon: 'check_circle', iconColor: 'text-success' },
  tryAgain: { surface: 'bg-tertiary-fixed text-on-tertiary-fixed border-tertiary/40', icon: 'hearing', iconColor: 'text-tertiary' },
  info: { surface: 'bg-surface-container-low text-on-surface border-outline-variant', icon: 'info', iconColor: 'text-secondary' },
  hint: { surface: 'bg-primary-fixed/50 text-on-surface border-primary/30', icon: 'lightbulb', iconColor: 'text-primary' },
};

export const FeedbackBanner: React.FC<FeedbackBannerProps> = ({
  message,
  type = 'info',
  className = '',
  onActionClick,
  actionLabel,
}) => {
  if (!message) return null;

  const config = typeConfig[type];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-3 px-4 py-3 rounded-card border ${config.surface} ${className}`}
    >
      <span
        className={`material-symbols-outlined text-[24px] shrink-0 ${config.iconColor}`}
        style={{ fontVariationSettings: "'FILL' 1" }}
        aria-hidden="true"
      >
        {config.icon}
      </span>
      <span className="text-base font-label font-emphasis leading-relaxed">{message}</span>
      {onActionClick && actionLabel && (
        <button
          type="button"
          onClick={onActionClick}
          className="ml-2 min-h-[44px] px-4 rounded-full border border-outline-variant bg-surface-container-lowest text-base font-label font-emphasis text-primary hover:bg-surface-container-low dark:hover:bg-white/[0.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
