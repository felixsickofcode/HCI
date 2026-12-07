import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Header, Footer } from '../../components/layout';
import { useAuth } from '../../context';
import { getAchievementProgress } from '../../lib/api';
import type { AchievementProgress } from '../../lib/api';
import { phonicsCurriculum } from '../../data/lessons/phonicsCurriculum';
import { ToastNotice } from '../../components/common';
import { useToastNotice } from '../../hooks/useToastNotice';

const milestones = [1, 3, 5, 10];
const pdfMilestones = [1, 5, 20, 100, 500];
const badgeInfo: Record<string, { title: string; description: string; icon: string; xpReward?: number }> = {
  first_lesson: { title: 'Bước đầu tiên', description: 'Hoàn thành bài học đầu tiên', icon: 'flag', xpReward: 25 },
  three_lessons: { title: 'Khởi đầu vững vàng', description: 'Hoàn thành 3 bài học', icon: 'school', xpReward: 50 },
  five_lessons: { title: 'Chăm chỉ mỗi ngày', description: 'Hoàn thành 5 bài học', icon: 'auto_awesome', xpReward: 100 },
  ten_lessons: { title: 'Hành trình 10 bài', description: 'Hoàn thành 10 bài học', icon: 'workspace_premium', xpReward: 200 },
  three_day_streak: { title: 'Ba ngày liên tiếp', description: 'Đăng nhập 3 ngày liên tiếp', icon: 'local_fire_department' },
  seven_day_streak: { title: 'Một tuần bền bỉ', description: 'Đăng nhập 7 ngày liên tiếp', icon: 'whatshot' },
  pdf_upload_1: { title: 'Tài liệu đầu tiên', description: 'Tải lên PDF đầu tiên', icon: 'upload_file', xpReward: 25 },
  pdf_upload_5: { title: 'Người khám phá', description: 'Tải lên 5 tài liệu PDF', icon: 'travel_explore', xpReward: 50 },
  pdf_upload_20: { title: 'Đọc giả bền bỉ', description: 'Tải lên 20 tài liệu PDF', icon: 'auto_stories', xpReward: 100 },
  pdf_upload_100: { title: 'Nhà sưu tầm tri thức', description: 'Tải lên 100 tài liệu PDF', icon: 'library_books', xpReward: 250 },
  pdf_upload_500: { title: 'Bậc thầy khám phá', description: 'Tải lên 500 tài liệu PDF', icon: 'workspace_premium', xpReward: 500 },
};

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
  const { toast, show, dismiss } = useToastNotice();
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
      const badge = newlyUnlocked.map((key) => badgeInfo[key]).find(Boolean);
      if (badge) show({ kind: 'achievement', title: 'Bạn vừa đạt thành tựu!', message: `Huy hiệu “${badge.title}” đã được thêm vào bộ sưu tập.`, xpGained: badge.xpReward });
      setLoadError(false);
    }).catch(() => setLoadError(true)).finally(() => setProgressLoading(false));
  }, [show, userId]);

  const totalLessons = useMemo(() => phonicsCurriculum.reduce((sum, chapter) => sum + chapter.lessons.length, 0), []);
  const completed = progress?.completedLessons.length ?? 0;
  const pdfCount = progress?.pdfUploadCount ?? 0;
  const percent = totalLessons ? Math.min(100, Math.round(completed / totalLessons * 100)) : 0;
  const nextMilestone = milestones.find((milestone) => completed < milestone);
  const minutesLabel = progress ? formatDuration(progress.totalStudySeconds) : '0 phút';

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <Header />
      {toast && <ToastNotice {...toast} onClose={dismiss} />}
      <main className="mx-auto max-w-7xl px-5 pb-16 pt-28 sm:px-8 lg:px-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-strong text-tertiary">Hành trình của bạn</p>
            <h1 className="mt-2 font-headline text-4xl font-bold leading-heading tracking-display sm:text-5xl/heading">Thành tựu học tập</h1>
            <p className="mt-2 text-on-surface-variant">Mỗi bước nhỏ đều đưa bạn tiến gần hơn đến mục tiêu đọc tốt.</p>
          </div>
          {user && <div className="min-w-52 rounded-card border border-outline-variant bg-gradient-to-br from-surface-container-lowest to-primary-fixed/40 px-5 py-3 shadow-card-subtle"><div className="flex items-center justify-between gap-5"><div><span className="text-sm text-on-surface-variant">Tổng kinh nghiệm</span><p className="text-2xl font-extrabold text-primary">{progress?.xp ?? 0} XP</p></div><span className="rounded-full bg-tertiary-fixed px-3 py-1.5 text-sm font-extrabold text-on-tertiary-fixed-variant">LVL {progress?.level ?? 0}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-container-lowest"><div className="h-full rounded-full bg-primary" style={{ width: `${progress?.levelProgressPercent ?? 0}%` }} /></div><p className="mt-1 text-right text-sm text-on-surface-variant">{progress?.level === 10 ? 'Đã đạt cấp tối đa' : progress?.level ? `${progress.xpToNextLevel} XP tới LVL ${progress.level + 1}` : `${progress?.xpToNextLevel ?? 25} XP tới LVL 1`}</p></div>}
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
                  const reward = badgeInfo[milestone === 1 ? 'first_lesson' : milestone === 3 ? 'three_lessons' : milestone === 5 ? 'five_lessons' : 'ten_lessons'];
                  return <article key={milestone} className={`rounded-card border p-4 ${achieved ? 'border-tertiary-fixed-dim bg-tertiary-fixed/40' : 'border-outline-variant bg-background'}`}><div className="flex items-center justify-between gap-2"><span className="text-sm font-bold">{milestone} bài học</span><span className={`material-symbols-outlined ${achieved ? 'text-tertiary' : 'text-outline'}`}>{achieved ? 'check_circle' : 'lock'}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-container-high"><div className={`h-full rounded-full ${achieved ? 'bg-tertiary-fixed/400' : 'bg-primary'}`} style={{ width: `${milestoneProgress}%` }} /></div><p className="mt-2 text-sm text-on-surface-variant">{Math.min(completed, milestone)}/{milestone} bài · {reward.description}</p></article>;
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
                  const badge = badgeInfo[key];
                  return <article key={milestone} className={`rounded-card border bg-surface-container-lowest/90 p-4 ${achieved ? 'border-outline-variant shadow-card-subtle' : 'border-outline-variant'}`}><div className="flex items-center justify-between gap-2"><span className="text-sm font-bold">{milestone} PDF</span><span className={`material-symbols-outlined ${achieved ? 'text-primary' : 'text-outline'}`}>{achieved ? badge.icon : 'lock'}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-container"><div className={`h-full rounded-full transition-all ${achieved ? 'bg-primary' : 'bg-primary'}`} style={{ width: `${milestoneProgress}%` }} /></div><p className="mt-2 min-h-8 text-sm leading-relaxed text-on-surface-variant">{Math.min(pdfCount, milestone)}/{milestone} · {badge.title}</p><p className="mt-1 text-sm font-bold text-primary">+{badge.xpReward} XP</p></article>;
                })}
              </div>
            </section>

            <section className="mt-10">
              <div className="mb-4 flex items-end justify-between"><div><p className="text-sm font-strong text-tertiary">Bộ sưu tập</p><h2 className="mt-1 text-2xl font-strong">Huy hiệu thành tựu</h2></div><span className="text-sm text-on-surface-variant">{progress?.achievements.length ?? 0} đã mở khóa</span></div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Object.entries(badgeInfo).map(([key, badge]) => {
                  const unlocked = progress?.achievements.includes(key) ?? false;
                  return <article key={key} className={`flex items-center gap-4 rounded-card border p-5 transition-all ${unlocked ? 'border-tertiary-fixed-dim bg-tertiary-fixed/40 shadow-card-subtle' : 'border-outline-variant bg-surface-container-lowest/70 opacity-70'}`}><span className={`grid h-14 w-14 shrink-0 place-items-center rounded-card ${unlocked ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant' : 'bg-surface-container-low text-outline'}`}><span className="material-symbols-outlined text-3xl">{unlocked ? badge.icon : 'lock'}</span></span><div className="min-w-0"><div className="flex flex-wrap items-center gap-x-2 gap-y-1"><h3 className="font-strong">{badge.title}</h3>{unlocked && <span className="rounded-full bg-tertiary-fixed px-2 py-0.5 text-sm font-bold text-on-tertiary-fixed-variant">Đã đạt</span>}</div><p className="mt-1 text-sm text-on-surface-variant">{badge.description}</p>{badge.xpReward && <p className="mt-2 text-sm font-bold text-primary">Thưởng mốc: +{badge.xpReward} XP</p>}</div></article>;
                })}
              </div>
            </section>
            <div className="mt-10 text-center"><Link to="/phonics" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 font-emphasis text-on-primary transition-colors hover:bg-primary-container"><span className="material-symbols-outlined">school</span>Tiếp tục học</Link></div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
};
