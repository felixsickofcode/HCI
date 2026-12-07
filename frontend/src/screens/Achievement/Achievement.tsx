import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Header, Footer } from '../../components/layout';
import { useAuth } from '../../context';
import { getAchievementProgress } from '../../lib/api';
import type { AchievementProgress } from '../../lib/api';
import { phonicsCurriculum } from '../../data/lessons/phonicsCurriculum';
import { ACHIEVEMENT_TOAST_ENABLED_KEY, BADGE_INFO } from '../../data/achievements';

const milestones = [1, 3, 5, 10];
const pdfMilestones = [1, 5, 20, 100, 500];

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
  const [selectedBadgeKey, setSelectedBadgeKey] = useState<string>('first_lesson');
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
    getAchievementProgress().then((result) => {
      setProgress(result);
      const storageKey = `achievement-badges:${userId}`;
      let previouslyKnown: string[] = [];
      try {
        previouslyKnown = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as string[];
      } catch {
        previouslyKnown = [];
      }
      const newlyUnlocked = result.achievements.filter((achievement) => !previouslyKnown.includes(achievement));
      localStorage.setItem(storageKey, JSON.stringify(result.achievements));
      newlyUnlocked.forEach((key) => {
        const badge = BADGE_INFO[key];
        if (badge) {
          window.dispatchEvent(new CustomEvent('gamification-toast', {
            detail: { kind: 'achievement', title: 'Bạn vừa đạt thành tựu!', message: `Huy hiệu “${badge.title}” đã được thêm vào bộ sưu tập.`, xpGained: badge.xpReward },
          }));
        }
      });
      setLoadError(false);
    }).catch(() => setLoadError(true)).finally(() => setProgressLoading(false));
  }, [userId]);

  const totalLessons = useMemo(() => phonicsCurriculum.reduce((sum, chapter) => sum + chapter.lessons.length, 0), []);
  const completed = progress?.completedLessons.length ?? 0;
  const pdfCount = progress?.pdfUploadCount ?? 0;
  const percent = totalLessons ? Math.min(100, Math.round(completed / totalLessons * 100)) : 0;
  const nextMilestone = milestones.find((milestone) => completed < milestone);
  const nextPdfMilestone = pdfMilestones.find((milestone) => pdfCount < milestone);
  const minutesLabel = progress ? formatDuration(progress.totalStudySeconds) : '0 phút';
  const filteredBadges = useMemo(() => {
    const unlockedSet = new Set(progress?.achievements ?? []);
    return Object.entries(BADGE_INFO).filter(([key]) => {
      if (badgeFilter === 'unlocked') return unlockedSet.has(key);
      if (badgeFilter === 'locked') return !unlockedSet.has(key);
      return true;
    });
  }, [badgeFilter, progress?.achievements]);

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
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <Header />
      <main className="mx-auto max-w-7xl px-5 pb-16 pt-28 sm:px-8 lg:px-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-strong text-tertiary">Hành trình của bạn</p>
            <h1 className="mt-2 font-headline text-4xl font-bold tracking-display sm:text-5xl">Thành tựu học tập</h1>
            <p className="mt-2 text-on-surface-variant">Mỗi bước nhỏ đều đưa bạn tiến gần hơn đến mục tiêu đọc tốt.</p>
          </div>
          {user && <div className="min-w-52 rounded-card border border-outline-variant bg-surface-container-lowest px-5 py-3 shadow-card-subtle"><div className="flex items-center justify-between gap-5"><div><span className="text-sm text-on-surface-variant">Tổng kinh nghiệm</span><p className="text-2xl font-extrabold text-primary">{progress?.xp ?? 0} XP</p></div><span className="rounded-full bg-tertiary-fixed px-3 py-1.5 text-sm font-extrabold text-on-tertiary-fixed-variant">LVL {progress?.level ?? 0}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-container-lowest"><div className="h-full rounded-full bg-primary" style={{ width: `${progress?.levelProgressPercent ?? 0}%` }} /></div><p className="mt-1 text-right text-sm text-on-surface-variant">{progress?.level === 10 ? 'Đã đạt cấp tối đa' : progress?.level ? `${progress.xpToNextLevel} XP tới LVL ${progress.level + 1}` : `${progress?.xpToNextLevel ?? 25} XP tới LVL 1`}</p></div>}
        </div>

        {isLoading || (user && progressLoading) ? <section aria-label="Đang tải thành tựu" className="grid gap-5 rounded-panel bg-surface-container-lowest p-6 shadow-card-subtle sm:grid-cols-3"><div className="h-36 animate-pulse rounded-card bg-surface-container-low sm:col-span-2" /><div className="h-36 animate-pulse rounded-card bg-surface-container-low" /></section> : !user ? (
          <section className="rounded-panel bg-surface-container-lowest p-8 text-center shadow-card-subtle">
            <span className="material-symbols-outlined text-5xl text-primary">lock</span>
            <h2 className="mt-3 text-xl font-strong">Đăng nhập để lưu tiến độ</h2>
            <p className="mt-2 text-on-surface-variant">Thành tựu và XP được lưu theo tài khoản của bạn.</p>
            <Link to="/login" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-primary px-6 font-emphasis text-on-primary transition-colors hover:bg-primary-container">Đăng nhập</Link>
          </section>
        ) : (
          <>
            {loadError && <section role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-card border border-error/30 bg-error-container p-4 text-sm text-on-error-container"><span>Chưa tải được tiến độ thành tựu.</span><button type="button" onClick={() => { setLoadError(false); setProgressLoading(true); getAchievementProgress().then(setProgress).catch(() => setLoadError(true)).finally(() => setProgressLoading(false)); }} className="min-h-[44px] rounded-full bg-surface-container-lowest px-4 font-emphasis transition-colors hover:bg-surface-container-low">Thử lại</button></section>}
            <section className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
              <div className="rounded-panel bg-surface-container-lowest p-6 shadow-card-subtle sm:p-8">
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
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
                <article className="flex items-center gap-4 rounded-panel bg-surface-container-lowest p-6 shadow-card-subtle"><span className="grid h-14 w-14 place-items-center rounded-card bg-tertiary-fixed text-tertiary"><span className="material-symbols-outlined text-3xl">local_fire_department</span></span><div><p className="text-sm text-on-surface-variant">Chuỗi đăng nhập</p><p className="text-2xl font-bold">{progress?.streakDays ?? 0} ngày</p></div></article>
                <article className="flex items-center gap-4 rounded-panel bg-surface-container-lowest p-6 shadow-card-subtle"><span className="grid h-14 w-14 place-items-center rounded-card bg-primary-fixed text-primary"><span className="material-symbols-outlined text-3xl">schedule</span></span><div><p className="text-sm text-on-surface-variant">Thời gian học đa giác quan</p><p className="text-xl font-bold">{minutesLabel}</p></div></article>
              </div>
            </section>

            <section className="mt-8 rounded-panel border border-outline-variant bg-surface-container-lowest/80 p-5 shadow-card-subtle sm:p-7">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-2"><div><p className="text-sm font-strong text-tertiary">Các cột mốc</p><h2 className="mt-1 text-xl font-strong">Tiến độ mở khóa</h2></div><p className="text-sm text-on-surface-variant">Hoàn thành bài để nhận XP thưởng</p></div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {milestones.map((milestone) => {
                  const achieved = completed >= milestone;
                  const milestoneProgress = Math.min(100, Math.round(completed / milestone * 100));
                  const reward = BADGE_INFO[milestone === 1 ? 'first_lesson' : milestone === 3 ? 'three_lessons' : milestone === 5 ? 'five_lessons' : 'ten_lessons'];
                  return <article key={milestone} className={`rounded-card border p-4 ${achieved ? 'border-tertiary-fixed-dim bg-tertiary-fixed/40' : 'border-outline-variant bg-background'}`}><div className="flex items-center justify-between gap-2"><span className="text-sm font-bold">{milestone} bài học</span><span className={`material-symbols-outlined ${achieved ? 'text-tertiary' : 'text-outline'}`}>{achieved ? 'check_circle' : 'lock'}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-container-high"><div className={`h-full rounded-full ${achieved ? 'bg-tertiary' : 'bg-primary'}`} style={{ width: `${milestoneProgress}%` }} /></div><p className="mt-2 text-sm text-on-surface-variant">{Math.min(completed, milestone)}/{milestone} bài · {reward.description}</p></article>;
                })}
              </div>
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

            <section className="mt-10">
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
              <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Lọc huy hiệu">
                {([['all', 'Tất cả'], ['unlocked', 'Đã đạt'], ['locked', 'Chưa đạt']] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={badgeFilter === value}
                    onClick={() => setBadgeFilter(value)}
                    className={`min-h-[44px] rounded-full px-4 text-sm font-emphasis transition-colors ${badgeFilter === value ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface hover:bg-surface-container'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {filteredBadges.length > 0 && (() => {
                const prevIdx = (activeIndex - 1 + filteredBadges.length) % filteredBadges.length;
                const nextIdx = (activeIndex + 1) % filteredBadges.length;
                const [centerKey, centerBadge] = filteredBadges[activeIndex];
                const centerUnlocked = progress?.achievements.includes(centerKey) ?? false;
                const difficultyLabel = centerBadge.difficulty === 1 ? 'Dễ' : centerBadge.difficulty === 2 ? 'Vừa' : 'Khó';
                const renderSideCard = (idx: number) => {
                  if (filteredBadges.length < 2) return null;
                  const [sideKey, sideBadge] = filteredBadges[idx];
                  const sideUnlocked = progress?.achievements.includes(sideKey) ?? false;
                  return (
                    <button
                      type="button"
                      onClick={() => setSelectedBadgeKey(sideKey)}
                      aria-label={`Chọn huy hiệu ${sideBadge.title}`}
                      className={`hidden w-44 shrink-0 scale-90 flex-col items-center gap-2 rounded-panel border p-4 text-center transition-all hover:scale-95 sm:flex ${sideUnlocked ? 'border-tertiary-fixed-dim bg-tertiary-fixed/30' : 'border-dashed border-outline-variant bg-surface-container-high/60'}`}
                    >
                      <span className={`grid h-12 w-12 place-items-center rounded-full border-2 ${sideUnlocked ? 'border-tertiary bg-tertiary text-on-primary' : 'border-outline-variant bg-surface-container text-outline'}`}>
                        <span className="material-symbols-outlined text-2xl">{sideBadge.icon}</span>
                      </span>
                      <span className={`line-clamp-1 text-sm font-emphasis ${sideUnlocked ? 'text-on-surface' : 'text-on-surface-variant'}`}>{sideBadge.title}</span>
                    </button>
                  );
                };
                return (
                  <div className="mb-8 rounded-panel border border-outline-variant bg-surface-container-low/60 p-4 sm:p-6">
                    <div className="flex items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => stepBadge(-1)}
                        aria-label="Huy hiệu trước"
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface shadow-card-subtle transition-colors hover:bg-surface-container"
                      >
                        <span className="material-symbols-outlined">chevron_left</span>
                      </button>
                      {filteredBadges.length > 2 && renderSideCard(prevIdx)}
                      <article className={`flex w-full max-w-md flex-col items-center gap-3 rounded-panel border-2 p-6 text-center shadow-ui-float transition-colors ${centerUnlocked ? 'border-tertiary bg-tertiary-fixed/35' : 'border-dashed border-outline bg-surface-container-high/70'}`}>
                        <span className={`grid h-16 w-16 place-items-center rounded-full border-2 ${centerUnlocked ? 'border-tertiary bg-tertiary text-on-primary ring-4 ring-tertiary-fixed' : 'border-outline-variant bg-surface-container text-outline'}`}>
                          <span className="material-symbols-outlined text-3xl">{centerBadge.icon}</span>
                        </span>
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
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest px-3 py-1 text-sm text-on-surface-variant" aria-label={`Độ khó ${difficultyLabel} (${centerBadge.difficulty} trên 3)`}>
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
                            <span className="rounded-full bg-surface-container-lowest px-3 py-1 text-sm text-on-surface-variant">Chuỗi ngày</span>
                          )}
                        </div>
                      </article>
                      {renderSideCard(nextIdx)}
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
                {filteredBadges.map(([key, badge]) => {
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
                      <span className={`relative grid h-14 w-14 place-items-center rounded-full border-2 transition-transform group-hover:scale-105 ${unlocked ? 'border-tertiary bg-tertiary text-on-primary shadow-card-subtle' : 'border-outline-variant bg-surface-container text-outline'}`}>
                        <span className="material-symbols-outlined text-2xl">{badge.icon}</span>
                        {unlocked && (
                          <span className="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full bg-surface-container-lowest text-tertiary ring-1 ring-tertiary" aria-hidden="true">
                            <span className="material-symbols-outlined text-[13px]">check</span>
                          </span>
                        )}
                      </span>
                      <span className={`line-clamp-1 w-full text-sm font-emphasis ${unlocked ? 'text-on-surface' : 'text-on-surface-variant'}`}>{badge.title}</span>
                    </button>
                  );
                })}
              </div>
            </section>
            {(nextMilestone || nextPdfMilestone) && (
              <section className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-panel border border-outline-variant bg-surface-container-lowest p-5 shadow-card-subtle">
                <div>
                  <p className="text-sm font-strong text-primary">Mục tiêu gần nhất</p>
                  <p className="mt-1 text-base font-strong">
                    {nextMilestone
                      ? `Hoàn thành thêm ${nextMilestone - completed} bài luyện âm để đạt mốc ${nextMilestone} bài`
                      : `Tải thêm ${(nextPdfMilestone ?? 0) - pdfCount} tài liệu PDF để đạt mốc ${nextPdfMilestone} PDF`}
                  </p>
                </div>
                <Link
                  to={nextMilestone ? '/phonics' : '/reading'}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 font-emphasis text-on-primary transition-colors hover:bg-primary-container"
                >
                  <span className="material-symbols-outlined">{nextMilestone ? 'school' : 'menu_book'}</span>
                  {nextMilestone ? 'Tiếp tục học' : 'Mở trang đọc'}
                </Link>
              </section>
            )}
            <div className="mt-10 text-center"><Link to="/phonics" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 font-emphasis text-on-primary transition-colors hover:bg-primary-container"><span className="material-symbols-outlined">school</span>Tiếp tục học</Link></div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
};
