import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/common';
import { Header, Footer } from '../../components/layout';
import { useAuth } from '../../context';
import { phonicsCurriculum } from '../../data/lessons/phonicsCurriculum';
import { BADGE_INFO } from '../../data/achievements';
import { BadgeDetailDialog } from './components/BadgeDetailDialog';
import { BadgeGridSection, type BadgeFilterValue } from './components/BadgeGridSection';
import { NearestGoalsSection } from './components/NearestGoalsSection';
import { useAchievementState } from './useAchievementState';

const MILESTONES = [1, 3, 5, 10];
const BADGES_PER_PAGE = 16;

const formatDuration = (seconds: number) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours} giờ ${minutes} phút` : `${minutes} phút`;
};

export const Achievement: React.FC = () => {
  const { user, isLoading } = useAuth();
  const [badgeFilter, setBadgeFilter] = useState<BadgeFilterValue>('all');
  const [selectedBadgeKey, setSelectedBadgeKey] = useState<string>(() => Object.keys(BADGE_INFO)[0] ?? 'pdf_upload_1');
  const [showLevelInfo, setShowLevelInfo] = useState(false);
  const [milestonesOpen, setMilestonesOpen] = useState(true);
  const [badgePage, setBadgePage] = useState(0);

  const {
    progress,
    loadError,
    progressLoading,
    spotlightQueue,
    toastEnabled,
    retryLoad,
    dismissSpotlight,
    toggleToastEnabled,
  } = useAchievementState(user?.id, setSelectedBadgeKey);

  const totalLessons = useMemo(
    () => phonicsCurriculum.reduce((sum, chapter) => sum + chapter.lessons.length, 0),
    [],
  );
  const completed = progress?.completedLessons.length ?? 0;
  const pdfCount = progress?.pdfUploadCount ?? 0;
  const percent = totalLessons ? Math.min(100, Math.round((completed / totalLessons) * 100)) : 0;
  const nextMilestone = MILESTONES.find((milestone) => completed < milestone);
  const unlockedSet = useMemo(() => new Set(progress?.achievements ?? []), [progress?.achievements]);

  const nearestGoals = useMemo(
    () =>
      Object.entries(BADGE_INFO)
        .filter(([key]) => !unlockedSet.has(key))
        .sort(([, a], [, b]) => a.difficulty - b.difficulty)
        .slice(0, 3),
    [unlockedSet],
  );

  const minutesLabel = progress ? formatDuration(progress.totalStudySeconds) : '0 phút';
  const filteredBadges = useMemo(
    () =>
      Object.entries(BADGE_INFO).filter(([key]) => {
        if (badgeFilter === 'unlocked') return unlockedSet.has(key);
        if (badgeFilter === 'locked') return !unlockedSet.has(key);
        return true;
      }),
    [badgeFilter, unlockedSet],
  );

  const totalBadgePages = Math.max(1, Math.ceil(filteredBadges.length / BADGES_PER_PAGE));
  const safeBadgePage = Math.min(badgePage, totalBadgePages - 1);
  const pagedBadges = filteredBadges.slice(safeBadgePage * BADGES_PER_PAGE, (safeBadgePage + 1) * BADGES_PER_PAGE);

  const activeIndex = useMemo(() => {
    const idx = filteredBadges.findIndex(([key]) => key === selectedBadgeKey);
    return idx >= 0 ? idx : 0;
  }, [filteredBadges, selectedBadgeKey]);

  const stepBadge = (delta: number) => {
    if (!filteredBadges.length) return;
    const nextIdx = (activeIndex + delta + filteredBadges.length) % filteredBadges.length;
    setSelectedBadgeKey(filteredBadges[nextIdx][0]);
  };

  const currentLevel = progress?.level ?? 0;
  const maxLevel = progress?.maxLevel ?? 20;

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <Header />
      <main className="mx-auto max-w-7xl px-5 pb-16 pt-28 sm:px-8 lg:px-12">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-6 rounded-panel bg-surface-container-lowest p-6 shadow-ui-float sm:p-8">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-tertiary-fixed px-3 py-1 text-sm font-strong text-on-tertiary-fixed">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">stars</span>
              <span>Hành trình của bạn</span>
            </p>
            <h1 className="mt-3 font-headline text-4xl font-strong tracking-display sm:text-5xl">Thành tựu học tập</h1>
            <p className="mt-2 max-w-xl text-on-surface-variant">Mỗi bước nhỏ đều đưa bạn tiến gần hơn đến mục tiêu đọc tốt.</p>
          </div>

          {user && (
            <div className="min-w-64 rounded-panel bg-surface-container-lowest px-5 py-4 shadow-ui-float">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-tertiary-fixed px-3 py-0.5 text-sm font-strong text-on-tertiary-fixed">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">military_tech</span>
                  {progress?.rankTitle ?? 'Người mới bắt đầu'}
                </span>
                {user.createdAt && (
                  <span className="text-sm text-on-surface-variant">
                    Tham gia: {new Date(user.createdAt).toLocaleDateString('vi-VN')}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-primary text-on-primary">
                    <span className="material-symbols-outlined text-2xl" aria-hidden="true">bolt</span>
                  </span>
                  <div>
                    <span className="text-sm text-on-surface-variant">Tổng kinh nghiệm</span>
                    <p className="text-2xl font-strong text-primary">{progress?.xp ?? 0} XP</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLevelInfo((visible) => !visible)}
                  aria-expanded={showLevelInfo}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-tertiary/35 bg-tertiary-fixed px-4 text-sm font-strong text-on-tertiary-fixed shadow-card-subtle transition-colors hover:bg-tertiary-fixed-dim focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Cấp {currentLevel}
                </button>
              </div>

              {showLevelInfo && (
                <p className="mt-2 rounded-card bg-surface-container-low px-3 py-2 text-sm text-on-surface-variant">
                  Cấp 1–{maxLevel} tăng theo tổng XP tích lũy (25 → 7000 XP).
                </p>
              )}

              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface-container-high">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500 motion-reduce:transition-none"
                  style={{ width: `${progress?.levelProgressPercent ?? 0}%` }}
                />
              </div>
              <p className="mt-1.5 text-right text-sm text-on-surface-variant">
                {currentLevel >= maxLevel
                  ? 'Đã đạt cấp tối đa'
                  : progress?.level
                    ? `${progress.xpToNextLevel} XP tới Cấp ${progress.level + 1}`
                    : `${progress?.xpToNextLevel ?? 25} XP tới Cấp 1`}
              </p>
            </div>
          )}
        </div>

        {isLoading || (user && progressLoading) ? (
          <section aria-label="Đang tải thành tựu" className="space-y-6">
            <div className="grid gap-5 rounded-panel bg-surface-container-lowest p-6 shadow-ui-float sm:grid-cols-3">
              <div className="h-40 rounded-card bg-surface-container-low sm:col-span-2" />
              <div className="h-40 rounded-card bg-surface-container-low" />
            </div>
            <div className="h-64 rounded-panel bg-surface-container-lowest p-6 shadow-ui-float" />
          </section>
        ) : !user ? (
          <section className="rounded-panel bg-surface-container-lowest p-8 text-center shadow-ui-float">
            <span className="material-symbols-outlined text-5xl text-primary" aria-hidden="true">lock</span>
            <h2 className="mt-3 font-headline text-xl font-strong">Đăng nhập để lưu tiến độ</h2>
            <p className="mt-2 text-on-surface-variant">Thành tựu và XP được lưu theo tài khoản của bạn.</p>
            <Link
              to="/login"
              className="mt-5 inline-flex min-h-[44px] items-center rounded-full bg-primary px-6 font-label text-base font-emphasis text-on-primary transition-colors hover:bg-primary-container active:scale-press motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Đăng nhập
            </Link>
          </section>
        ) : (
          <>
            {loadError && (
              <section role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-card bg-error-container p-4 text-sm text-on-error-container shadow-ui-float">
                <span>Chưa tải được tiến độ thành tựu.</span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={retryLoad}
                >
                  Thử lại
                </Button>
              </section>
            )}

            <section className="grid gap-5 lg:grid-cols-[1fr_240px]">
              <div className="relative rounded-panel bg-surface-container-lowest p-6 shadow-ui-float sm:p-8">
                <div className="flex flex-col items-center gap-7 sm:flex-row">
                  <div
                    className="relative grid h-44 w-44 shrink-0 place-items-center rounded-full"
                    style={{ background: `conic-gradient(rgb(var(--c-primary)) ${percent * 3.6}deg, rgb(var(--c-surface-container-high)) 0deg)` }}
                    role="img"
                    aria-label={`Hoàn thành ${percent}% khóa học`}
                  >
                    <div className="grid h-36 w-36 place-items-center rounded-full bg-surface-container-lowest text-center">
                      <div>
                        <p className="text-4xl font-strong text-primary">{percent}%</p>
                        <p className="text-sm text-on-surface-variant">khóa học</p>
                      </div>
                    </div>
                  </div>
                  <div className="w-full flex-1">
                    <p className="text-sm font-strong text-tertiary">Tiến độ khóa học</p>
                    <h2 className="mt-1 font-headline text-2xl font-strong">{completed} / {totalLessons} bài đã học</h2>
                    <p className="mt-2 text-sm text-on-surface-variant">Mỗi bài hoàn thành giúp bạn tiến gần hơn tới mục tiêu của khóa học.</p>
                    <div
                      className="mt-5 h-3 overflow-hidden rounded-full bg-surface-container"
                      role="progressbar"
                      aria-label="Tiến độ toàn khóa"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                    >
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-700 motion-reduce:transition-none"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <p className="mt-2 text-right text-sm text-on-surface-variant">{percent}% hoàn thành</p>
                    {nextMilestone && (
                      <p className="mt-4 rounded-card bg-primary-fixed/40 px-4 py-3 text-sm">
                        Còn <strong>{nextMilestone - completed} bài</strong> để đạt mốc {nextMilestone} bài
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
                <article className={`flex items-center gap-4 rounded-panel p-6 shadow-ui-float ${(progress?.streakDays ?? 0) > 3 ? 'bg-tertiary-fixed/30' : 'bg-surface-container-lowest'}`}>
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-card bg-tertiary-fixed text-on-tertiary-fixed">
                    <span className="material-symbols-outlined text-3xl [font-variation-settings:'FILL'_1]" aria-hidden="true">
                      local_fire_department
                    </span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm text-on-surface-variant">Chuỗi đăng nhập</p>
                      {(progress?.streakDays ?? 0) > 3 && (
                        <span className="rounded-full bg-tertiary-fixed px-2.5 py-0.5 text-sm font-strong text-on-tertiary-fixed">
                          Đang giữ nhịp
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-2xl font-strong text-on-surface">{progress?.streakDays ?? 0} ngày</p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-tertiary-fixed-dim/50">
                      <div
                        className="h-full rounded-full bg-tertiary transition-all duration-500 motion-reduce:transition-none"
                        style={{ width: `${Math.min(100, ((progress?.streakDays ?? 0) / 7) * 100)}%` }}
                      />
                    </div>
                  </div>
                </article>

                <article className={`flex items-center gap-4 rounded-panel p-6 shadow-ui-float ${(progress?.totalStudySeconds ?? 0) > 1800 ? 'bg-primary-fixed/30' : 'bg-surface-container-lowest'}`}>
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-card bg-primary-fixed text-on-primary-fixed">
                    <span className="material-symbols-outlined text-3xl [font-variation-settings:'FILL'_1]" aria-hidden="true">
                      schedule
                    </span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm text-on-surface-variant">Thời gian học đa giác quan</p>
                      {(progress?.totalStudySeconds ?? 0) > 1800 && (
                        <span className="rounded-full bg-primary-fixed px-2.5 py-0.5 text-sm font-strong text-on-primary-fixed">
                          Tích cực
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xl font-strong text-on-surface">{minutesLabel}</p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-primary-fixed-dim/50">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500 motion-reduce:transition-none"
                        style={{ width: `${Math.min(100, ((progress?.totalStudySeconds ?? 0) / 1800) * 100)}%` }}
                      />
                    </div>
                  </div>
                </article>
              </div>
            </section>

            <BadgeGridSection
              badgeFilter={badgeFilter}
              onChangeFilter={(next) => {
                setBadgeFilter(next);
                setBadgePage(0);
              }}
              filteredBadges={filteredBadges}
              pagedBadges={pagedBadges}
              activeIndex={activeIndex}
              unlockedSet={unlockedSet}
              unlockedCount={progress?.achievements.length ?? 0}
              toastEnabled={toastEnabled}
              onToggleToast={toggleToastEnabled}
              onSelectBadge={setSelectedBadgeKey}
              onStepBadge={stepBadge}
              safeBadgePage={safeBadgePage}
              totalBadgePages={totalBadgePages}
              onChangePage={setBadgePage}
            />

            <NearestGoalsSection
              completed={completed}
              pdfCount={pdfCount}
              milestonesOpen={milestonesOpen}
              onToggleMilestones={() => setMilestonesOpen((visible) => !visible)}
              nearestGoals={nearestGoals}
            />

            <div className="mt-10 text-center">
              <Link
                to="/phonics"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-primary px-7 font-label text-base font-strong text-on-primary transition-colors hover:bg-primary-container active:scale-press motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="material-symbols-outlined text-xl" aria-hidden="true">school</span>
                <span>Tiếp tục học</span>
              </Link>
            </div>
          </>
        )}
      </main>
      <Footer />

      <BadgeDetailDialog
        spotlightQueue={spotlightQueue}
        onDismiss={dismissSpotlight}
      />
    </div>
  );
};
