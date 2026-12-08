import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Header, Footer } from '../../components/layout';
import { useAuth } from '../../context';
import { getAchievementProgress } from '../../lib/api';
import type { AchievementProgress } from '../../lib/api';
import { phonicsCurriculum } from '../../data/lessons/phonicsCurriculum';
import { ACHIEVEMENT_TOAST_ENABLED_KEY, BADGE_INFO, isAchievementNotificationsEnabled } from '../../data/achievements';

const milestones = [1, 3, 5, 10];
const pdfMilestones = [1, 5, 20, 100, 500];

const shownSpotlightKeysInSession = new Set<string>();

const formatDuration = (seconds: number) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours} giờ ${minutes} phút` : `${minutes} phút`;
};

export const Achievement: React.FC = () => {
  const { user, isLoading } = useAuth();
  const [progress, setProgress] = useState<AchievementProgress | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [progressLoading, setProgressLoading] = useState(true);
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [selectedBadgeKey, setSelectedBadgeKey] = useState<string>(() => Object.keys(BADGE_INFO)[0] ?? 'pdf_upload_1');
  const [showLevelInfo, setShowLevelInfo] = useState(false);
  const [milestonesOpen, setMilestonesOpen] = useState(true);
  const [badgePage, setBadgePage] = useState(0);
  const [spotlightQueue, setSpotlightQueue] = useState<string[]>([]);
  const [toastEnabled, setToastEnabled] = useState(() => {
    try {
      return localStorage.getItem(ACHIEVEMENT_TOAST_ENABLED_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    getAchievementProgress().then((result) => {
      if (!active) return;
      setProgress(result);
      const storageKey = `achievement-badges:${userId}`;
      const spotlightSeenKey = `achievement-spotlight-seen:${userId}`;
      const uniqueAchievements = Array.from(new Set(result.achievements));

      let previouslyKnown: string[] = [];
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) previouslyKnown = JSON.parse(raw) as string[];
      } catch {
        // keep empty fallback
      }

      let seenSpotlight: string[] = [];
      try {
        const raw = localStorage.getItem(spotlightSeenKey);
        if (raw) seenSpotlight = JSON.parse(raw) as string[];
      } catch {
        // keep empty fallback
      }
      const seenSet = new Set(seenSpotlight);
      const unseenForSpotlight = uniqueAchievements.filter(
        (key) => Boolean(BADGE_INFO[key]) && !seenSet.has(key) && !shownSpotlightKeysInSession.has(`${userId}:${key}`),
      );

      try {
        localStorage.setItem(storageKey, JSON.stringify(Array.from(new Set([...previouslyKnown, ...uniqueAchievements]))));
        localStorage.setItem(spotlightSeenKey, JSON.stringify(Array.from(new Set([...seenSpotlight, ...uniqueAchievements]))));
      } catch {
        // ignore storage errors
      }
      unseenForSpotlight.forEach((key) => shownSpotlightKeysInSession.add(`${userId}:${key}`));

      if (isAchievementNotificationsEnabled() && unseenForSpotlight.length > 0) {
        setSpotlightQueue(unseenForSpotlight);
        setSelectedBadgeKey(unseenForSpotlight[0]);
      }
      setLoadError(false);
    }).catch(() => {
      if (active) setLoadError(true);
    }).finally(() => {
      if (active) setProgressLoading(false);
    });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (spotlightQueue.length === 0) return;
    const timer = window.setTimeout(() => {
      setSpotlightQueue((prev) => prev.slice(1));
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [spotlightQueue]);

  const totalLessons = useMemo(() => phonicsCurriculum.reduce((sum, chapter) => sum + chapter.lessons.length, 0), []);
  const completed = progress?.completedLessons.length ?? 0;
  const pdfCount = progress?.pdfUploadCount ?? 0;
  const percent = totalLessons ? Math.min(100, Math.round(completed / totalLessons * 100)) : 0;
  const nextMilestone = milestones.find((milestone) => completed < milestone);
  const nearestGoals = useMemo(() => {
    const unlockedSet = new Set(progress?.achievements ?? []);
    return Object.entries(BADGE_INFO)
      .filter(([key]) => !unlockedSet.has(key))
      .sort(([, a], [, b]) => a.difficulty - b.difficulty)
      .slice(0, 3);
  }, [progress?.achievements]);
  const minutesLabel = progress ? formatDuration(progress.totalStudySeconds) : '0 phút';
  const filteredBadges = useMemo(() => {
    const unlockedSet = new Set(progress?.achievements ?? []);
    return Object.entries(BADGE_INFO).filter(([key]) => {
      if (badgeFilter === 'unlocked') return unlockedSet.has(key);
      if (badgeFilter === 'locked') return !unlockedSet.has(key);
      return true;
    });
  }, [badgeFilter, progress?.achievements]);

  const BADGES_PER_PAGE = 16;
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

  const toggleToastEnabled = () => {
    setToastEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ACHIEVEMENT_TOAST_ENABLED_KEY, String(next));
        if (!next) {
          localStorage.removeItem('lexiease:nav-dot:achievement');
          window.dispatchEvent(new Event('lexiease:nav-badges-changed'));
        }
        window.dispatchEvent(new Event('lexiease:achievement-notifications-changed'));
      } catch {
        // ignore storage errors
      }
      if (!next) {
        setSpotlightQueue([]);
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <Header />
      <main className="mx-auto max-w-7xl px-5 pb-16 pt-28 sm:px-8 lg:px-12">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-6 rounded-panel border border-outline-variant bg-surface-container-lowest p-6 shadow-card-subtle sm:p-8">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-tertiary-fixed px-3 py-1 text-sm font-strong text-on-tertiary-fixed">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">stars</span>
              <span>Hành trình của bạn</span>
            </p>
            <h1 className="mt-3 font-headline text-4xl font-bold tracking-display sm:text-5xl">Thành tựu học tập</h1>
            <p className="mt-2 max-w-xl text-on-surface-variant">Mỗi bước nhỏ đều đưa bạn tiến gần hơn đến mục tiêu đọc tốt.</p>
          </div>
          {user && (
            <div className="min-w-64 rounded-panel border border-primary/30 bg-surface-container-lowest px-5 py-4 shadow-ui-float">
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
                    <span className="material-symbols-outlined text-2xl">bolt</span>
                  </span>
                  <div>
                    <span className="text-sm text-on-surface-variant">Tổng kinh nghiệm</span>
                    <p className="text-2xl font-extrabold text-primary">{progress?.xp ?? 0} XP</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLevelInfo((v) => !v)}
                  aria-expanded={showLevelInfo}
                  className="rounded-full bg-tertiary px-3.5 py-1 text-sm font-extrabold text-on-primary shadow-card-subtle transition-transform hover:scale-105"
                >
                  LVL {progress?.level ?? 0}
                </button>
              </div>
              {showLevelInfo && (
                <p className="mt-2 rounded-card bg-surface-container-low px-3 py-2 text-sm text-on-surface-variant">
                  Cấp 1–{progress?.maxLevel ?? 20} tăng theo tổng XP tích lũy (25 → 7000 XP).
                </p>
              )}
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface-container-high">
                <div className="h-full rounded-full bg-primary transition-all duration-500 motion-reduce:transition-none" style={{ width: `${progress?.levelProgressPercent ?? 0}%` }} />
              </div>
              <p className="mt-1.5 text-right text-sm text-on-surface-variant">{(progress?.level ?? 0) >= (progress?.maxLevel ?? 20) ? 'Đã đạt cấp tối đa' : progress?.level ? `${progress.xpToNextLevel} XP tới LVL ${progress.level + 1}` : `${progress?.xpToNextLevel ?? 25} XP tới LVL 1`}</p>
            </div>
          )}
        </div>

        {isLoading || (user && progressLoading) ? (
          <section aria-label="Đang tải thành tựu" className="space-y-6">
            <div className="grid gap-5 rounded-panel bg-surface-container-lowest p-6 shadow-card-subtle sm:grid-cols-3">
              <div className="h-40 animate-pulse rounded-card bg-surface-container-low sm:col-span-2" />
              <div className="h-40 animate-pulse rounded-card bg-surface-container-low" />
            </div>
            <div className="h-64 animate-pulse rounded-panel bg-surface-container-lowest p-6 shadow-card-subtle" />
          </section>
        ) : !user ? (
          <section className="rounded-panel bg-surface-container-lowest p-8 text-center shadow-card-subtle">
            <span className="material-symbols-outlined text-5xl text-primary">lock</span>
            <h2 className="mt-3 text-xl font-strong">Đăng nhập để lưu tiến độ</h2>
            <p className="mt-2 text-on-surface-variant">Thành tựu và XP được lưu theo tài khoản của bạn.</p>
            <Link to="/login" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-primary px-6 font-emphasis text-on-primary transition-colors hover:bg-primary-container">Đăng nhập</Link>
          </section>
        ) : (
          <>
            {loadError && <section role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-card border border-error/30 bg-error-container p-4 text-sm text-on-error-container"><span>Chưa tải được tiến độ thành tựu.</span><button type="button" onClick={() => { setLoadError(false); setProgressLoading(true); getAchievementProgress().then(setProgress).catch(() => setLoadError(true)).finally(() => setProgressLoading(false)); }} className="min-h-[44px] rounded-full bg-surface-container-lowest px-4 font-emphasis transition-colors hover:bg-surface-container-low">Thử lại</button></section>}
            <section className="grid gap-5 lg:grid-cols-[1fr_240px]">
              <div className="relative rounded-panel border border-outline-variant bg-surface-container-lowest p-6 shadow-card-subtle sm:p-8">
                <div>
                <div className="flex flex-col items-center gap-7 sm:flex-row">
                  <div className="relative grid h-44 w-44 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(rgb(var(--c-primary)) ${percent * 3.6}deg, rgb(var(--c-surface-container-high)) 0deg)` }} role="img" aria-label={`Hoàn thành ${percent}% khóa học`}>
                    <div className="grid h-36 w-36 place-items-center rounded-full bg-surface-container-lowest text-center"><div><p className="text-4xl font-bold text-primary">{percent}%</p><p className="text-sm text-on-surface-variant">khóa học</p></div></div>
                  </div>
                  <div className="w-full flex-1">
                    <p className="text-sm font-strong text-tertiary">Tiến độ khóa học</p>
                    <h2 className="mt-1 text-2xl font-strong">{completed} / {totalLessons} bài đã học</h2>
                    <p className="mt-2 text-sm text-on-surface-variant">Mỗi bài hoàn thành giúp bạn tiến gần hơn tới mục tiêu của khóa học.</p>
                    <div className="mt-5 h-3 overflow-hidden rounded-full bg-surface-container" role="progressbar" aria-label="Tiến độ toàn khóa" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><div className="h-full rounded-full bg-primary transition-all duration-700 motion-reduce:transition-none" style={{ width: `${percent}%` }} /></div>
                    <p className="mt-2 text-right text-sm text-on-surface-variant">{percent}% hoàn thành</p>
                    {nextMilestone && <p className="mt-4 rounded-card bg-primary-fixed/40 px-4 py-3 text-sm">Còn <strong>{nextMilestone - completed} bài</strong> để đạt mốc {nextMilestone} bài</p>}
                  </div>
                </div>
                </div>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
                <article className={`flex items-center gap-4 rounded-panel border p-6 shadow-card-subtle ${(progress?.streakDays ?? 0) > 3 ? 'border-tertiary-fixed-dim bg-tertiary-fixed/30' : 'border-outline-variant bg-surface-container-lowest'}`}>
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-tertiary-fixed text-on-tertiary-fixed shadow-card-subtle">
                    <span className="material-symbols-outlined text-3xl [font-variation-settings:'FILL'_1]">local_fire_department</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm text-on-surface-variant">Chuỗi đăng nhập</p>
                      {(progress?.streakDays ?? 0) > 3 && (
                        <span className="rounded-full bg-tertiary px-2.5 py-0.5 text-xs font-bold text-on-primary">Đang giữ nhịp</span>
                      )}
                    </div>
                    <p className="mt-1 text-2xl font-bold text-on-surface">{progress?.streakDays ?? 0} ngày</p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-tertiary-fixed-dim/50">
                      <div className="h-full rounded-full bg-tertiary transition-all duration-500" style={{ width: `${Math.min(100, ((progress?.streakDays ?? 0) / 7) * 100)}%` }} />
                    </div>
                  </div>
                </article>
                <article className={`flex items-center gap-4 rounded-panel border p-6 shadow-card-subtle ${(progress?.totalStudySeconds ?? 0) > 1800 ? 'border-primary-fixed-dim bg-primary-fixed/30' : 'border-outline-variant bg-surface-container-lowest'}`}>
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary-fixed text-on-primary-fixed shadow-card-subtle">
                    <span className="material-symbols-outlined text-3xl [font-variation-settings:'FILL'_1]">schedule</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm text-on-surface-variant">Thời gian học đa giác quan</p>
                      {(progress?.totalStudySeconds ?? 0) > 1800 && (
                        <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-on-primary">Tích cực</span>
                      )}
                    </div>
                    <p className="mt-1 text-xl font-bold text-on-surface">{minutesLabel}</p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-primary-fixed-dim/50">
                      <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${Math.min(100, ((progress?.totalStudySeconds ?? 0) / 1800) * 100)}%` }} />
                    </div>
                  </div>
                </article>
              </div>
            </section>

            <section className="mt-8">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-sm font-strong text-tertiary">Bộ sưu tập</p>
                  <h2 className="mt-1 text-2xl font-strong">Huy hiệu thành tựu</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={toastEnabled}
                    onClick={toggleToastEnabled}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-emphasis transition-colors ${toastEnabled ? 'border-primary bg-primary-fixed text-on-primary-fixed' : 'border-outline-variant bg-surface-container-low text-on-surface-variant'}`}
                  >
                    <span className="material-symbols-outlined text-[18px]">{toastEnabled ? 'notifications_active' : 'notifications_off'}</span>
                    <span>{toastEnabled ? 'Thông báo: Bật' : 'Thông báo: Tắt'}</span>
                  </button>
                  <span className="text-sm text-on-surface-variant">{progress?.achievements.length ?? 0} đã mở khóa</span>
                </div>
              </div>
              <div className="mb-6 inline-grid grid-cols-3 rounded-full border border-outline-variant bg-surface-container-low p-1 relative" role="group" aria-label="Lọc huy hiệu">
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(33.333%-0.25rem)] rounded-full bg-primary shadow-card-subtle transition-transform duration-300 ease-out motion-reduce:transition-none ${badgeFilter === 'all' ? 'translate-x-0' : badgeFilter === 'unlocked' ? 'translate-x-full' : 'translate-x-[200%]'}`}
                />
                {([['all', 'Tất cả'], ['unlocked', 'Đã đạt'], ['locked', 'Chưa đạt']] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={badgeFilter === value}
                    onClick={() => setBadgeFilter(value)}
                    className={`relative z-10 min-h-[40px] rounded-full px-5 text-sm font-emphasis transition-colors ${badgeFilter === value ? 'text-on-primary' : 'text-on-surface hover:text-primary'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {filteredBadges.length > 0 && (() => {
                const len = filteredBadges.length;
                const getIdx = (offset: number) => (activeIndex + offset + len * 2) % len;
                const [centerKey, centerBadge] = filteredBadges[activeIndex];
                const centerUnlocked = progress?.achievements.includes(centerKey) ?? false;
                const difficultyLabel = centerBadge.difficulty === 1 ? 'Dễ' : centerBadge.difficulty === 2 ? 'Vừa' : 'Khó';
                const renderSideCard = (offset: number) => {
                  const minLen = Math.abs(offset) === 2 ? 5 : 3;
                  if (len < minLen) return null;
                  const [sideKey, sideBadge] = filteredBadges[getIdx(offset)];
                  const sideUnlocked = progress?.achievements.includes(sideKey) ?? false;
                  const isFar = Math.abs(offset) === 2;
                  return (
                    <button
                      key={`${offset}-${sideKey}`}
                      type="button"
                      onClick={() => setSelectedBadgeKey(sideKey)}
                      aria-label={`Chọn huy hiệu ${sideBadge.title}`}
                      className={`hidden shrink-0 flex-col items-center gap-2 rounded-panel border p-3 text-center transition-all hover:opacity-100 ${isFar ? 'w-32 scale-75 opacity-55 blur-[0.5px] lg:flex' : 'w-40 scale-90 opacity-85 sm:flex'} ${sideUnlocked ? 'border-tertiary-fixed-dim bg-tertiary-fixed/30' : 'border-outline-variant bg-surface-container-highest/90 grayscale-[60%] saturate-75'}`}
                    >
                      <span className={`grid h-12 w-12 place-items-center rounded-full border-2 shadow-card-subtle ${sideBadge.accentClass} ${sideUnlocked ? '' : 'opacity-90'}`} style={{ background: sideBadge.accentGradient }}>
                        <span className="material-symbols-outlined text-2xl [font-variation-settings:'FILL'_1]">{sideBadge.icon}</span>
                      </span>
                      <span className="line-clamp-1 text-sm font-emphasis text-on-surface">{sideBadge.title}</span>
                    </button>
                  );
                };
                return (
                  <div
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowLeft') stepBadge(-1);
                      if (e.key === 'ArrowRight') stepBadge(1);
                    }}
                    aria-label="Trình xem huy hiệu, dùng phím mũi tên trái phải để chuyển"
                    className="mb-8 rounded-panel border border-outline-variant bg-surface-container-low/60 p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-6"
                  >
                    <div className="flex items-center justify-center gap-2 sm:gap-3">
                      <button
                        type="button"
                        onClick={() => stepBadge(-1)}
                        aria-label="Huy hiệu trước"
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface shadow-card-subtle transition-colors hover:bg-surface-container"
                      >
                        <span className="material-symbols-outlined">chevron_left</span>
                      </button>
                      {renderSideCard(-2)}
                      {renderSideCard(-1)}
                      <div
                        key={centerKey}
                        className={`relative w-full max-w-sm animate-[badge-card-enter_0.45s_cubic-bezier(0.22,1,0.36,1)] overflow-hidden rounded-panel p-[4px] motion-reduce:animate-none ${centerUnlocked ? 'shadow-[0_0_42px_rgb(var(--c-primary)/0.55),0_0_20px_rgb(var(--c-tertiary)/0.45)]' : 'bg-outline-variant/80 shadow-card-subtle'}`}
                      >
                        {centerUnlocked && (
                          <span
                            className="pointer-events-none absolute -inset-[60%] animate-[neon-spin_16s_linear_infinite] bg-[conic-gradient(from_0deg,transparent_0deg,rgb(var(--c-primary))_20deg,rgb(var(--c-tertiary))_45deg,transparent_65deg,transparent_180deg,rgb(var(--c-success))_200deg,rgb(var(--c-primary))_225deg,transparent_245deg)] motion-reduce:animate-none"
                            aria-hidden="true"
                          />
                        )}
                        <article className={`relative flex flex-col items-center gap-3 overflow-hidden rounded-[calc(var(--radius-panel,1.25rem)-4px)] p-5 text-center ${centerUnlocked ? 'bg-surface-container-lowest' : 'bg-surface-container-highest/90'}`}>
                          {centerUnlocked && (
                            <span className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-[radial-gradient(circle_at_top,rgb(var(--c-primary)/0.16),transparent_70%)]" aria-hidden="true" />
                          )}
                          <div className={`relative my-1 ${centerUnlocked ? 'animate-[badge-gentle-bob_2.2s_ease-in-out_infinite] motion-reduce:animate-none' : ''}`}>
                            {centerUnlocked && (
                              <span className="absolute -inset-3 animate-pulse rounded-full bg-tertiary-fixed/80 blur-[2px] motion-reduce:animate-none" aria-hidden="true" />
                            )}
                            <span className={`relative grid h-28 w-28 animate-[badge-coin-flip_0.55s_ease-out_1_forwards] place-items-center rounded-full border-4 border-surface-container-lowest shadow-ui-float ring-4 motion-reduce:animate-none ${centerUnlocked ? 'ring-tertiary shadow-[0_0_24px_rgb(var(--c-tertiary)/0.55)]' : 'ring-outline-variant grayscale-[60%] saturate-75 opacity-90'} ${centerBadge.accentClass}`} style={{ background: centerBadge.accentGradient }}>
                              <span className="pointer-events-none absolute inset-1.5 rounded-full border border-white/40" aria-hidden="true" />
                              <span className="material-symbols-outlined text-5xl drop-shadow-sm [font-variation-settings:'FILL'_1]">{centerBadge.icon}</span>
                            </span>
                            {centerUnlocked && (
                              <>
                                <span className="absolute -right-2 -top-2 animate-[badge-sparkle_1.8s_ease-in-out_infinite] text-xl text-tertiary motion-reduce:animate-none" aria-hidden="true">✦</span>
                                <span className="absolute -bottom-2 -left-2 animate-[badge-sparkle_2.2s_ease-in-out_infinite_0.4s] text-lg text-primary motion-reduce:animate-none" aria-hidden="true">✦</span>
                                <span className="absolute -left-2 -top-1 animate-[badge-sparkle_2s_ease-in-out_infinite_0.8s] text-sm text-success motion-reduce:animate-none" aria-hidden="true">★</span>
                                <span className="absolute -bottom-1 -right-2 animate-[badge-sparkle_2.5s_ease-in-out_infinite_1.1s] text-sm text-tertiary motion-reduce:animate-none" aria-hidden="true">★</span>
                              </>
                            )}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              <h3 className="text-lg font-strong text-on-surface">{centerBadge.title}</h3>
                              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-bold ${centerUnlocked ? 'bg-tertiary text-on-primary' : 'bg-surface-container text-on-surface-variant'}`}>
                                {centerUnlocked && <span className="material-symbols-outlined text-[15px]" aria-hidden="true">verified</span>}
                                <span>{centerUnlocked ? 'Đã đạt' : 'Chưa mở'}</span>
                              </span>
                            </div>
                            <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">{centerBadge.description}</p>
                          </div>
                          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1 text-sm text-on-surface-variant" aria-label={`Độ khó ${difficultyLabel} (${centerBadge.difficulty} trên 3)`}>
                              <span>{difficultyLabel}</span>
                              <span className="flex items-center gap-0.5" aria-hidden="true">
                                {[1, 2, 3].map((level) => (
                                  <span
                                    key={level}
                                    className={`h-1.5 w-1.5 rounded-full ${level <= centerBadge.difficulty ? 'bg-primary' : 'bg-surface-container-highest'}`}
                                  />
                                ))}
                              </span>
                            </span>
                            {centerBadge.xpReward ? (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-primary-fixed px-3 py-1 text-sm font-bold text-on-primary-fixed">
                                +{centerBadge.xpReward} XP
                              </span>
                            ) : (
                              <span className="rounded-full bg-surface-container-low px-3 py-1 text-sm text-on-surface-variant">Chuỗi ngày</span>
                            )}
                          </div>
                        </article>
                      </div>
                      {renderSideCard(1)}
                      {renderSideCard(2)}
                      <button
                        type="button"
                        onClick={() => stepBadge(1)}
                        aria-label="Huy hiệu tiếp theo"
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface shadow-card-subtle transition-colors hover:bg-surface-container"
                      >
                        <span className="material-symbols-outlined">chevron_right</span>
                      </button>
                    </div>
                    <p className="mt-3 text-center text-sm text-on-surface-variant">{activeIndex + 1} / {filteredBadges.length}</p>
                  </div>
                );
              })()}
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                {pagedBadges.map(([key, badge], index) => {
                  const unlocked = progress?.achievements.includes(key) ?? false;
                  const isSelected = filteredBadges[activeIndex]?.[0] === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedBadgeKey(key)}
                      aria-pressed={isSelected}
                      aria-label={`${badge.title} (${unlocked ? 'Đã đạt' : 'Chưa mở'})`}
                      className={`group flex flex-col items-center gap-2 rounded-card border p-2.5 text-center transition-all ${isSelected ? 'ring-2 ring-primary ring-offset-2' : ''} ${unlocked ? 'border-tertiary-fixed-dim bg-tertiary-fixed/25 hover:bg-tertiary-fixed/40' : 'border-dashed border-outline-variant bg-surface-container-high/50 hover:bg-surface-container-high'}`}
                    >
                      <span className={`relative grid h-16 w-16 place-items-center rounded-full border-2 transition-transform group-hover:scale-105 ${unlocked ? `${badge.accentClass} ring-2 ring-tertiary/60` : 'border-outline-variant bg-surface-container text-outline'}`} style={unlocked ? { background: badge.accentGradient } : undefined}>
                        {unlocked && (
                          <>
                            <span
                              className="pointer-events-none absolute -inset-1.5 animate-pulse rounded-full bg-tertiary-fixed/70 motion-reduce:animate-none"
                              style={{ animationDelay: `${(index % 5) * 350}ms`, animationDuration: `${1800 + (index % 4) * 400}ms` }}
                              aria-hidden="true"
                            />
                            <span className="pointer-events-none absolute inset-1 rounded-full border border-white/40" aria-hidden="true" />
                          </>
                        )}
                        <span className="relative material-symbols-outlined text-3xl [font-variation-settings:'FILL'_1]">{badge.icon}</span>
                        {unlocked && (
                          <span className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full bg-tertiary text-on-primary ring-2 ring-surface-container-lowest" aria-hidden="true">
                            <span className="material-symbols-outlined text-[14px]">check</span>
                          </span>
                        )}
                      </span>
                      <span className={`line-clamp-1 w-full text-sm font-emphasis ${unlocked ? 'text-on-surface' : 'text-on-surface-variant'}`}>{badge.title}</span>
                    </button>
                  );
                })}
              </div>
              {totalBadgePages > 1 && (
                <div className="mt-5 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setBadgePage((p) => Math.max(0, p - 1))}
                    disabled={safeBadgePage === 0}
                    aria-label="Trang huy hiệu trước"
                    className="grid h-11 w-11 place-items-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface transition-colors hover:bg-surface-container disabled:opacity-40"
                  >
                    <span className="material-symbols-outlined">chevron_left</span>
                  </button>
                  <span className="text-sm font-emphasis text-on-surface-variant">
                    Trang {safeBadgePage + 1} / {totalBadgePages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setBadgePage((p) => Math.min(totalBadgePages - 1, p + 1))}
                    disabled={safeBadgePage === totalBadgePages - 1}
                    aria-label="Trang huy hiệu tiếp theo"
                    className="grid h-11 w-11 place-items-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface transition-colors hover:bg-surface-container disabled:opacity-40"
                  >
                    <span className="material-symbols-outlined">chevron_right</span>
                  </button>
                </div>
              )}
            </section>
            <section className="mt-8 rounded-panel border border-outline-variant bg-surface-container-lowest/80 p-5 shadow-card-subtle sm:p-7">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-strong text-tertiary">Các cột mốc</p>
                  <h2 className="mt-1 text-xl font-strong">Tiến độ mở khóa</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setMilestonesOpen((v) => !v)}
                  aria-expanded={milestonesOpen}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-low px-4 text-sm font-emphasis text-on-surface transition-colors hover:bg-surface-container"
                >
                  <span>{milestonesOpen ? 'Thu gọn' : 'Mở rộng'}</span>
                  <span className="material-symbols-outlined text-[18px]">{milestonesOpen ? 'expand_less' : 'expand_more'}</span>
                </button>
              </div>
              {milestonesOpen && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {milestones.map((milestone) => {
                  const achieved = completed >= milestone;
                  const milestoneProgress = Math.min(100, Math.round(completed / milestone * 100));
                  const reward = BADGE_INFO[milestone === 1 ? 'first_lesson' : milestone === 3 ? 'three_lessons' : milestone === 5 ? 'five_lessons' : 'ten_lessons'];
                  return <article key={milestone} className={`rounded-card border p-4 ${achieved ? 'border-tertiary-fixed-dim bg-tertiary-fixed/40' : 'border-outline-variant bg-background'}`}><div className="flex items-center justify-between gap-2"><span className="text-sm font-bold">{milestone} bài học</span><span className={`material-symbols-outlined ${achieved ? 'text-tertiary' : 'text-outline'}`}>{achieved ? 'check_circle' : 'lock'}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-container-high"><div className={`h-full rounded-full ${achieved ? 'bg-tertiary' : 'bg-primary'}`} style={{ width: `${milestoneProgress}%` }} /></div><p className="mt-2 text-sm text-on-surface-variant">{Math.min(completed, milestone)}/{milestone} bài · {reward.description}</p></article>;
                })}
                </div>
              )}
            </section>

            <section className="mt-8 rounded-panel border border-outline-variant bg-surface-container-lowest p-5 shadow-card-subtle sm:p-7">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-strong text-primary">Hỗ trợ đọc</p><h2 className="mt-1 text-xl font-strong">Khám phá tài liệu PDF</h2><p className="mt-1 text-sm text-on-surface-variant">Mỗi PDF xử lý thành công sẽ góp vào hành trình của bạn.</p></div><div className="rounded-card bg-surface-container-lowest px-4 py-2 text-right shadow-card-subtle"><p className="text-sm text-on-surface-variant">Đã tải lên</p><p className="text-xl font-bold text-primary">{pdfCount} <span className="text-sm font-strong">PDF</span></p></div></div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {pdfMilestones.map((milestone) => {
                  const achieved = pdfCount >= milestone;
                  const milestoneProgress = Math.min(100, Math.round(pdfCount / milestone * 100));
                  const key = `pdf_upload_${milestone}`;
                  const badge = BADGE_INFO[key];
                  return <article key={milestone} className={`rounded-card border bg-surface-container-lowest/90 p-4 ${achieved ? 'border-outline-variant shadow-card-subtle' : 'border-outline-variant'}`}><div className="flex items-center justify-between gap-2"><span className="text-sm font-bold">{milestone} PDF</span><span className={`material-symbols-outlined ${achieved ? 'text-primary' : 'text-outline'}`}>{achieved ? badge.icon : 'lock'}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-container"><div className={`h-full rounded-full transition-all ${achieved ? 'bg-primary' : 'bg-primary'}`} style={{ width: `${milestoneProgress}%` }} /></div><p className="mt-2 min-h-8 text-sm leading-relaxed text-on-surface-variant">{Math.min(pdfCount, milestone)}/{milestone} · {badge.title}</p><p className="mt-1 text-sm font-bold text-primary">+{badge.xpReward} XP</p></article>;
                })}
              </div>
            </section>

            {nearestGoals.length > 0 && (
              <section className="mt-8 rounded-panel border border-outline-variant bg-surface-container-lowest p-6 shadow-card-subtle">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="text-sm font-strong text-primary">Đề xuất cho bạn</p>
                    <h2 className="mt-1 text-xl font-strong">3 mục tiêu gần nhất</h2>
                  </div>
                  <span className="text-sm text-on-surface-variant">Ưu tiên từ dễ đến khó</span>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {nearestGoals.map(([key, goal]) => {
                    const to = key.startsWith('pdf_') ? '/reading' : key.startsWith('vocab_') ? '/vocabulary' : '/phonics';
                    const difficultyLabel = goal.difficulty === 1 ? 'Dễ' : goal.difficulty === 2 ? 'Vừa' : 'Khó';
                    return (
                      <Link
                        key={key}
                        to={to}
                        className="group flex flex-col justify-between gap-3 rounded-card border border-outline-variant bg-surface-container-low/70 p-4 transition-all duration-300 hover:-translate-y-1 hover:border-primary/60 hover:bg-surface-container-lowest hover:shadow-[0_8px_24px_rgb(var(--c-primary)/0.16)] motion-reduce:hover:translate-y-0"
                      >
                        <div className="flex items-center gap-3">
                          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6 motion-reduce:group-hover:scale-100 motion-reduce:group-hover:rotate-0 ${goal.accentClass}`} style={{ background: goal.accentGradient }}>
                            <span className="material-symbols-outlined text-xl">{goal.icon}</span>
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-strong text-on-surface">{goal.title}</p>
                            <p className="truncate text-sm text-on-surface-variant">{goal.description}</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-surface-container-lowest px-2.5 py-0.5 text-sm text-on-surface-variant">{difficultyLabel}</span>
                          {goal.xpReward && <span className="rounded-full bg-primary-fixed px-2.5 py-0.5 text-sm font-bold text-on-primary-fixed">+{goal.xpReward} XP</span>}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
            <div className="mt-10 text-center"><Link to="/phonics" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-7 font-emphasis text-on-primary shadow-card-subtle transition-all hover:scale-105 hover:bg-primary-container motion-reduce:hover:scale-100"><span className="material-symbols-outlined animate-bounce text-xl motion-reduce:animate-none">school</span>Tiếp tục học</Link></div>
          </>
        )}
      </main>
      <Footer />
      {spotlightQueue.length > 0 && BADGE_INFO[spotlightQueue[0]] && (() => {
        const spotlightBadge = BADGE_INFO[spotlightQueue[0]];
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Thành tựu mới mở khóa: ${spotlightBadge.title}`}
            className="fixed inset-0 z-[130] flex items-center justify-center bg-on-surface/55 p-4 backdrop-blur-sm"
            onClick={() => setSpotlightQueue((prev) => prev.slice(1))}
          >
            <div
              className="relative w-full max-w-md animate-[badge-card-enter_0.45s_cubic-bezier(0.22,1,0.36,1)] rounded-panel border-2 border-tertiary bg-surface-container-lowest p-7 text-center shadow-[0_20px_60px_rgb(var(--c-tertiary)/0.35)] motion-reduce:animate-none"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-tertiary-fixed px-3.5 py-1 font-label text-sm font-strong text-on-tertiary-fixed">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">workspace_premium</span>
                Thành tựu mới mở khóa!
              </span>
              <div className="mt-6 flex justify-center">
                <span
                  className={`grid h-36 w-36 animate-[badge-coin-flip_0.55s_ease-out_1_forwards] place-items-center rounded-full border-4 border-surface-container-lowest shadow-ui-float ring-4 ring-tertiary motion-reduce:animate-none ${spotlightBadge.accentClass}`}
                  style={{ background: spotlightBadge.accentGradient }}
                >
                  <span className="material-symbols-outlined text-[64px]">{spotlightBadge.icon}</span>
                </span>
              </div>
              <h2 className="mt-6 font-display text-2xl font-strong text-on-surface">{spotlightBadge.title}</h2>
              <p className="mt-2 font-label text-base text-on-surface-variant">{spotlightBadge.description}</p>
              {spotlightBadge.xpReward && (
                <p className="mt-4 inline-flex items-center gap-1 rounded-full bg-primary-fixed px-3.5 py-1 font-label text-sm font-strong text-on-primary-fixed">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">bolt</span>
                  +{spotlightBadge.xpReward} XP
                </p>
              )}
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => setSpotlightQueue((prev) => prev.slice(1))}
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 font-label text-base font-strong text-on-primary transition-colors hover:bg-primary-container"
                >
                  {spotlightQueue.length > 1 ? 'Xem thành tựu tiếp theo' : 'Tuyệt vời!'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
