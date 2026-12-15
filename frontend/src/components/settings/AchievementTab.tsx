import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../common';
import { useAuth } from '../../context/auth-context';
import { BADGE_INFO, RANK_TIERS } from '../../data/achievements';
import { phonicsCurriculum } from '../../data/lessons/phonicsCurriculum';
import { getAchievementProgress, type AchievementProgress } from '../../lib/api';
import { SettingsHeading, SignInPrompt } from './SettingsSection';

const TOTAL_LESSONS = phonicsCurriculum.reduce((sum, chapter) => sum + chapter.lessons.length, 0);

const formatMinutes = (seconds: number) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours} giờ ${minutes} phút` : `${minutes} phút`;
};

const levelHint = (progress: AchievementProgress, maxLevel: number) =>
  progress.level >= maxLevel
    ? 'Đã đạt cấp tối đa'
    : `Còn ${progress.xpToNextLevel} XP lên cấp ${progress.level + 1}`;

// Tab Thống kê trong Cài đặt: cấp bậc, chỉ số học tập và số huy hiệu đã mở;
// trang /achievement giữ phần chi tiết (cột mốc, toàn bộ huy hiệu).
export const AchievementTab: React.FC<{ onNavigate: () => void }> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [progress, setProgress] = useState<AchievementProgress | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    getAchievementProgress()
      .then((result) => {
        setProgress(result);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (user) load();
  }, [load, user]);

  if (!user) {
    return (
      <>
        <SettingsHeading title="Thống kê" />
        <SignInPrompt message="Đăng nhập để xem thống kê học tập, cấp bậc và huy hiệu." onNavigate={onNavigate} />
      </>
    );
  }

  const unlocked = progress ? progress.achievements.filter((key) => BADGE_INFO[key]) : [];
  const maxLevel = progress?.maxLevel ?? 20;
  const currentLevel = progress?.level ?? 0;
  const levelPercent = Math.min(100, Math.round((currentLevel / maxLevel) * 100));
  const currentTier =
    RANK_TIERS.find((tier) => currentLevel >= tier.minLevel && currentLevel <= tier.maxLevel) ?? RANK_TIERS[0];
  const rankTitle = progress?.rankTitle ?? currentTier.title;

  const stats = progress
    ? [
        { icon: 'local_fire_department', label: 'Chuỗi đăng nhập', value: `${progress.streakDays} ngày` },
        { icon: 'school', label: 'Bài đã học', value: `${progress.completedLessons.length}/${TOTAL_LESSONS}` },
        { icon: 'schedule', label: 'Thời gian học', value: formatMinutes(progress.totalStudySeconds) },
        { icon: 'workspace_premium', label: 'Huy hiệu đã mở', value: `${unlocked.length}/${Object.keys(BADGE_INFO).length}` },
      ]
    : [];

  return (
    <>
      <SettingsHeading title="Thống kê" />
      {failed ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-outline-variant bg-error-container p-4 text-base text-on-error-container">
          Chưa tải được thống kê.
          <Button variant="secondary" size="sm" onClick={load}>Thử lại</Button>
        </div>
      ) : !progress ? (
        <p role="status" className="text-base text-on-surface-variant">Đang tải thống kê…</p>
      ) : (
        <div className="flex flex-col gap-6">
          <section aria-label="Cấp bậc" className="rounded-card border border-outline-variant bg-surface-container-low p-5">
            <div className="flex items-center gap-4">
              <div
                className="grid h-16 w-16 shrink-0 place-items-center rounded-full p-1"
                style={{
                  background: `conic-gradient(rgb(var(--c-primary)) ${levelPercent * 3.6}deg, rgb(var(--c-surface-container-high)) 0deg)`,
                }}
                role="img"
                aria-label={`Cấp độ ${currentLevel} trên ${maxLevel}`}
              >
                <div className="grid h-full w-full place-items-center rounded-full bg-surface-container-lowest text-primary">
                  <span className="material-symbols-outlined text-[28px] [font-variation-settings:'FILL'_1]" aria-hidden="true">
                    {currentTier.icon}
                  </span>
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-emphasis text-on-surface-variant">Cấp bậc</p>
                <h4 className="truncate font-headline text-xl font-strong text-on-surface">{rankTitle}</h4>
              </div>

              <div className="shrink-0 text-right">
                <p className="font-headline text-2xl font-strong text-primary">{progress.xp} XP</p>
                <p className="text-sm font-emphasis text-on-surface-variant">Cấp {currentLevel}/{maxLevel}</p>
              </div>
            </div>

            <div
              className="mt-4 h-2 overflow-hidden rounded-full bg-surface-container-highest"
              role="progressbar"
              aria-label="Tiến độ lên cấp"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.levelProgressPercent}
            >
              <div className="h-full rounded-full bg-primary" style={{ width: `${progress.levelProgressPercent}%` }} />
            </div>
            <p className="mt-2 text-sm text-on-surface-variant">{levelHint(progress, maxLevel)}</p>
          </section>

          <dl className="grid gap-3 sm:grid-cols-2">
            {stats.map((stat) => (
              <div key={stat.label} className="flex items-center gap-3 rounded-card border border-outline-variant p-4">
                <span className="material-symbols-outlined text-[22px] text-primary" aria-hidden="true">{stat.icon}</span>
                <div className="min-w-0">
                  <dt className="text-sm text-on-surface-variant">{stat.label}</dt>
                  <dd className="text-base font-strong text-on-surface">{stat.value}</dd>
                </div>
              </div>
            ))}
          </dl>

          <Link
            to="/achievement"
            onClick={onNavigate}
            className="inline-flex min-h-[44px] items-center gap-1.5 self-start rounded-full px-1 font-label text-base font-emphasis text-primary transition-colors hover:text-primary-container"
          >
            Xem tất cả thành tựu
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_forward</span>
          </Link>
        </div>
      )}
    </>
  );
};
