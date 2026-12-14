import React from 'react';
import type { AchievementProgress, AuthUser } from '../../lib/api';
import { initialsOf } from '../settings/initials';
import { resolveRank } from './account-rank';

export interface AccountMenuHeaderProps {
  user: AuthUser;
  progress: AchievementProgress | null;
  loading?: boolean;
  expanded?: boolean;
}

/**
 * Thẻ đầu menu tài khoản dùng chung cho Header (góc trên phải) và ReadingNav (góc dưới trái):
 * gộp avatar, tên, danh hiệu, cấp độ và thanh XP trong một khối nổi bằng bóng.
 */
export const AccountMenuHeader: React.FC<AccountMenuHeaderProps> = ({
  user,
  progress,
  loading = false,
  expanded = false,
}) => {
  const rank = resolveRank(progress);
  const levelPercent = Math.min(100, Math.max(0, progress?.levelProgressPercent ?? 0));

  return (
    <div className={`rounded-card border border-outline-variant bg-surface-container-lowest shadow-soft ${expanded ? 'p-4' : 'p-3'}`}>
      <div className="flex items-center gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary font-label text-sm font-strong text-on-primary shadow-ui-hover"
          aria-hidden="true"
        >
          {initialsOf(user.fullName || user.email)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-strong text-on-surface">{user.fullName}</p>
          <p className="flex items-center gap-1.5 text-sm font-emphasis text-on-surface-variant">
            <span className="material-symbols-outlined shrink-0 text-[16px] text-tertiary [font-variation-settings:'FILL'_1]" aria-hidden="true">
              {rank.tier.icon}
            </span>
            <span className={expanded ? 'leading-snug' : 'truncate'}>
              {loading && !progress ? 'Đang tải…' : rank.title}
            </span>
          </p>
        </div>
        <span className="shrink-0 self-start rounded-full border border-outline-variant bg-surface-container-low px-2.5 py-0.5 text-sm font-emphasis text-on-surface shadow-card-subtle">
          Cấp {rank.level}
        </span>
      </div>

      <div className={`flex items-center gap-2.5 ${expanded ? 'mt-3.5' : 'mt-3'}`}>
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-container-highest"
          role="progressbar"
          aria-label="Tiến độ lên cấp"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={levelPercent}
        >
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${levelPercent}%` }} />
        </div>
        <span className="shrink-0 text-sm font-emphasis text-on-surface-variant">{progress?.xp ?? 0} XP</span>
      </div>
    </div>
  );
};
