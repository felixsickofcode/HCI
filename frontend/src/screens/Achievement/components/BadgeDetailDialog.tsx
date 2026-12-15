import React from 'react';
import { Button, Dialog } from '../../../components/common';
import { BADGE_INFO } from '../../../data/achievements';

export interface BadgeDetailDialogProps {
  spotlightQueue: string[];
  onDismiss: () => void;
}

export const BadgeDetailDialog: React.FC<BadgeDetailDialogProps> = ({
  spotlightQueue,
  onDismiss,
}) => {
  const currentKey = spotlightQueue[0];
  const badge = currentKey ? BADGE_INFO[currentKey] : undefined;

  return (
    <Dialog
      open={Boolean(badge)}
      onClose={onDismiss}
      title={badge ? `Thành tựu mới mở khóa: ${badge.title}` : 'Thành tựu mới mở khóa'}
      hideTitle
      className="max-w-md rounded-panel border-2 border-tertiary p-7 text-center"
    >
      {badge && (
        <div className="flex flex-col items-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-tertiary-fixed px-3.5 py-1 font-label text-sm font-strong text-on-tertiary-fixed">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">workspace_premium</span>
            <span>Thành tựu mới mở khóa!</span>
          </span>

          <div className="mt-6 flex justify-center">
            <span
              className={`grid h-36 w-36 animate-[badge-coin-flip_0.55s_ease-out_1_forwards] place-items-center rounded-full border-4 border-surface-container-lowest shadow-ui-float ring-4 ring-tertiary motion-reduce:animate-none ${badge.accentClass}`}
              style={{ background: badge.accentGradient }}
            >
              <span className="material-symbols-outlined text-[64px] [font-variation-settings:'FILL'_1]" aria-hidden="true">
                {badge.icon}
              </span>
            </span>
          </div>

          <h3 className="mt-6 font-headline text-2xl font-strong text-on-surface">{badge.title}</h3>
          <p className="mt-2 font-label text-base text-on-surface-variant">{badge.description}</p>

          {badge.xpReward && (
            <p className="mt-4 inline-flex items-center gap-1 rounded-full bg-primary-fixed px-3.5 py-1 font-label text-sm font-strong text-on-primary-fixed">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">bolt</span>
              <span>+{badge.xpReward} XP</span>
            </p>
          )}

          <div className="mt-6">
            <Button type="button" variant="primary" size="md" onClick={onDismiss}>
              {spotlightQueue.length > 1 ? `Xem tiếp (${spotlightQueue.length - 1})` : 'Tuyệt vời!'}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
};
