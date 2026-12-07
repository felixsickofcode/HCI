import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../common';
import { useAuth } from '../../context/auth-context';
import { phonicsCurriculum } from '../../data/lessons/phonicsCurriculum';
import { BADGE_INFO } from '../../lib/achievements';
import { getAchievementProgress, type AchievementProgress } from '../../lib/api';
import { SettingsHeading, SignInPrompt } from './SettingsSection';

const TOTAL_LESSONS = phonicsCurriculum.reduce((sum, chapter) => sum + chapter.lessons.length, 0);

const formatMinutes = (seconds: number) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours} giờ ${minutes} phút` : `${minutes} phút`;
};

const levelHint = (progress: AchievementProgress) =>
  progress.level >= 10
    ? 'Bạn đã đạt cấp tối đa'
    : `${progress.xpToNextLevel} XP nữa để lên cấp ${progress.level + 1}`;

// Tóm tắt thành tựu; trang /achievement giữ phần chi tiết (mốc, toàn bộ huy hiệu).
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
        <SettingsHeading title="Thành tựu" />
        <SignInPrompt message="Đăng nhập để lưu XP, chuỗi ngày học và huy hiệu." onNavigate={onNavigate} />
      </>
    );
  }

  const unlocked = progress ? progress.achievements.filter((key) => BADGE_INFO[key]) : [];
  const stats = progress
    ? [
        { icon: 'local_fire_department', label: 'Chuỗi ngày học', value: `${progress.streakDays} ngày` },
        { icon: 'school', label: 'Bài đã học', value: `${progress.completedLessons.length}/${TOTAL_LESSONS}` },
        { icon: 'schedule', label: 'Thời gian học', value: formatMinutes(progress.totalStudySeconds) },
      ]
    : [];

  return (
    <>
      <SettingsHeading title="Thành tựu" />
      {failed ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-outline-variant bg-error-container p-4 text-base text-on-error-container">
          Chưa tải được thành tựu.
          <Button variant="secondary" size="sm" onClick={load}>Thử lại</Button>
        </div>
      ) : !progress ? (
        <p role="status" className="text-base text-on-surface-variant">Đang tải thành tựu…</p>
      ) : (
        <div className="flex flex-col gap-6">
          <section aria-label="Cấp độ" className="rounded-card border border-outline-variant bg-surface-container-low p-5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-headline text-2xl font-strong text-primary">{progress.xp} XP</p>
              <p className="font-label text-base font-strong text-on-surface">Cấp {progress.level}</p>
            </div>
            <div
              className="mt-3 h-2 overflow-hidden rounded-full bg-surface-container-highest"
              role="progressbar"
              aria-label="Tiến độ lên cấp"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.levelProgressPercent}
            >
              <div className="h-full rounded-full bg-primary" style={{ width: `${progress.levelProgressPercent}%` }} />
            </div>
            <p className="mt-2 text-sm text-on-surface-variant">{levelHint(progress)}</p>
          </section>

          <dl className="grid gap-3 sm:grid-cols-3">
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

          <section aria-label="Huy hiệu đã mở">
            <h4 className="mb-3 font-label text-base font-strong text-on-surface">
              Huy hiệu đã mở ({unlocked.length}/{Object.keys(BADGE_INFO).length})
            </h4>
            {unlocked.length === 0 ? (
              <p className="text-base text-on-surface-variant">Chưa có huy hiệu. Hoàn thành bài học đầu tiên để mở huy hiệu.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {unlocked.map((key) => (
                  <li
                    key={key}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-tertiary-fixed-dim bg-tertiary-fixed px-3 text-sm font-emphasis text-on-tertiary-fixed"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{BADGE_INFO[key].icon}</span>
                    {BADGE_INFO[key].title}
                  </li>
                ))}
              </ul>
            )}
          </section>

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
