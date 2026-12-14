import React, { useEffect, useState } from 'react';

export type FeedbackType = 'correct' | 'tryAgain' | 'info' | 'hint';

export interface FeedbackBannerProps {
  message: string;
  type?: FeedbackType;
  className?: string;
  onActionClick?: () => void;
  actionLabel?: string;
  /** Thời gian tự biến mất (ms). Mặc định 3500ms khi không có nút hành động; đặt 0 để giữ luôn. */
  autoDismissMs?: number;
  onDismiss?: () => void;
}

// Màu chỉ từ token, không viền, dùng bóng nổi nhẹ theo docs/design/DESIGN.md.
// "Thử lại" dùng tông vàng ấm, không dùng màu đỏ.
const typeConfig: Record<FeedbackType, { surface: string; icon: string; iconColor: string }> = {
  correct: { surface: 'bg-success-container text-on-success-container', icon: 'check_circle', iconColor: 'text-success' },
  tryAgain: { surface: 'bg-tertiary-fixed text-on-tertiary-fixed', icon: 'hearing', iconColor: 'text-tertiary' },
  info: { surface: 'bg-surface-container-low text-on-surface', icon: 'info', iconColor: 'text-on-surface-variant' },
  hint: { surface: 'bg-primary-fixed text-on-primary-fixed', icon: 'lightbulb', iconColor: 'text-primary' },
};

export const FeedbackBanner: React.FC<FeedbackBannerProps> = ({
  message,
  type = 'info',
  className = '',
  onActionClick,
  actionLabel,
  autoDismissMs,
  onDismiss,
}) => {
  const bannerKey = `${type}:${message}`;
  const [fadingKey, setFadingKey] = useState<string | null>(null);
  const [hiddenKey, setHiddenKey] = useState<string | null>(null);

  const effectiveAutoDismissMs = autoDismissMs ?? (onActionClick && actionLabel ? 0 : 3500);

  useEffect(() => {
    if (!message || effectiveAutoDismissMs <= 0) return;
    const fadeDelay = Math.max(0, effectiveAutoDismissMs - 200);
    const fadeTimer = window.setTimeout(() => setFadingKey(bannerKey), fadeDelay);
    const hideTimer = window.setTimeout(() => {
      setHiddenKey(bannerKey);
      onDismiss?.();
    }, effectiveAutoDismissMs);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [bannerKey, effectiveAutoDismissMs, message, onDismiss]);

  if (!message || hiddenKey === bannerKey) return null;

  const config = typeConfig[type];
  const isFading = fadingKey === bannerKey;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-card shadow-ui-float transition-opacity duration-200 motion-reduce:transition-none ${config.surface} ${
        isFading ? 'opacity-0' : 'opacity-100'
      } ${className}`}
    >
      <span
        className={`material-symbols-outlined text-[22px] shrink-0 ${config.iconColor}`}
        style={{ fontVariationSettings: "'FILL' 1" }}
        aria-hidden="true"
      >
        {config.icon}
      </span>
      <span className="text-base font-label font-emphasis leading-snug">{message}</span>
      {onActionClick && actionLabel && (
        <button
          type="button"
          onClick={onActionClick}
          className="ml-2 min-h-[44px] px-4 rounded-full bg-surface-container-lowest text-base font-label font-emphasis text-primary shadow-card-subtle hover:bg-surface-container-low dark:hover:bg-white/[0.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
