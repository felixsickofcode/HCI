import React from 'react';
import { Link } from 'react-router-dom';
import { BADGE_INFO, getBadgeActionRoute, type BadgeInfo } from '../../../data/achievements';

const LESSON_MILESTONES = [1, 3, 5, 10] as const;
const PDF_MILESTONES = [1, 5, 20, 100, 500] as const;

export interface NearestGoalsSectionProps {
  completed: number;
  pdfCount: number;
  milestonesOpen: boolean;
  onToggleMilestones: () => void;
  nearestGoals: Array<[string, BadgeInfo]>;
}

export const NearestGoalsSection: React.FC<NearestGoalsSectionProps> = ({
  completed,
  pdfCount,
  milestonesOpen,
  onToggleMilestones,
  nearestGoals,
}) => (
  <>
    <section className="mt-8 rounded-panel bg-surface-container-lowest p-5 shadow-ui-float sm:p-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-strong text-tertiary">Các cột mốc</p>
          <h2 className="mt-1 font-headline text-xl font-strong">Tiến độ mở khóa</h2>
        </div>
        <button
          type="button"
          onClick={onToggleMilestones}
          aria-expanded={milestonesOpen}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-low px-4 text-sm font-emphasis text-on-surface transition-colors hover:bg-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span>{milestonesOpen ? 'Thu gọn' : 'Mở rộng'}</span>
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {milestonesOpen ? 'expand_less' : 'expand_more'}
          </span>
        </button>
      </div>

      {milestonesOpen && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {LESSON_MILESTONES.map((milestone) => {
            const achieved = completed >= milestone;
            const milestoneProgress = Math.min(100, Math.round((completed / milestone) * 100));
            const rewardKey =
              milestone === 1
                ? 'first_lesson'
                : milestone === 3
                  ? 'three_lessons'
                  : milestone === 5
                    ? 'five_lessons'
                    : 'ten_lessons';
            const reward = BADGE_INFO[rewardKey];
            return (
              <article
                key={milestone}
                className={`rounded-card border p-4 ${
                  achieved ? 'border-tertiary/40 bg-tertiary-fixed/40' : 'border-outline-variant bg-background'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-strong">{milestone} bài học</span>
                  <span
                    className={`material-symbols-outlined ${achieved ? 'text-tertiary' : 'text-outline'}`}
                    aria-hidden="true"
                  >
                    {achieved ? 'check_circle' : 'lock'}
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-container-high">
                  <div
                    className={`h-full rounded-full ${achieved ? 'bg-tertiary' : 'bg-primary'}`}
                    style={{ width: `${milestoneProgress}%` }}
                  />
                </div>
                <p className="mt-2 text-sm text-on-surface-variant">
                  {Math.min(completed, milestone)}/{milestone} bài · {reward.description}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </section>

    <section className="mt-8 rounded-panel bg-surface-container-lowest p-5 shadow-ui-float sm:p-7">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-strong text-primary">Hỗ trợ đọc</p>
          <h2 className="mt-1 font-headline text-xl font-strong">Khám phá tài liệu PDF</h2>
          <p className="mt-1 text-sm text-on-surface-variant">Mỗi PDF xử lý thành công sẽ góp vào hành trình của bạn.</p>
        </div>
        <div className="rounded-card border border-outline-variant bg-surface-container-lowest px-4 py-2 text-right shadow-card-subtle">
          <p className="text-sm text-on-surface-variant">Đã tải lên</p>
          <p className="text-xl font-strong text-primary">
            {pdfCount} <span className="text-sm font-strong">PDF</span>
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {PDF_MILESTONES.map((milestone) => {
          const achieved = pdfCount >= milestone;
          const milestoneProgress = Math.min(100, Math.round((pdfCount / milestone) * 100));
          const key = `pdf_upload_${milestone}`;
          const badge = BADGE_INFO[key];
          return (
            <article
              key={milestone}
              className={`rounded-card border border-outline-variant bg-surface-container-lowest p-4 ${
                achieved ? 'shadow-card-subtle' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-strong">{milestone} PDF</span>
                <span
                  className={`material-symbols-outlined ${achieved ? 'text-primary' : 'text-outline'}`}
                  aria-hidden="true"
                >
                  {achieved ? badge.icon : 'lock'}
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-container">
                <div className="h-full rounded-full bg-primary transition-all motion-reduce:transition-none" style={{ width: `${milestoneProgress}%` }} />
              </div>
              <p className="mt-2 min-h-8 text-sm leading-relaxed text-on-surface-variant">
                {Math.min(pdfCount, milestone)}/{milestone} · {badge.title}
              </p>
              <p className="mt-1 text-sm font-strong text-primary">+{badge.xpReward} XP</p>
            </article>
          );
        })}
      </div>
    </section>

    {nearestGoals.length > 0 && (
      <section className="mt-8 rounded-panel bg-surface-container-lowest p-6 shadow-ui-float">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-sm font-strong text-primary">Đề xuất cho bạn</p>
            <h2 className="mt-1 font-headline text-xl font-strong">3 mục tiêu gần nhất</h2>
          </div>
          <span className="text-sm text-on-surface-variant">Ưu tiên từ dễ đến khó</span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {nearestGoals.map(([key, goal]) => {
            const to = getBadgeActionRoute(key);
            const difficultyLabel = goal.difficulty === 1 ? 'Dễ' : goal.difficulty === 2 ? 'Vừa' : 'Khó';
            return (
              <Link
                key={key}
                to={to}
                className="group flex min-h-[44px] flex-col justify-between gap-3 rounded-card border border-outline-variant bg-surface-container-low p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/60 hover:bg-surface-container-lowest hover:shadow-ui-hover motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border ${goal.accentClass}`}
                    style={{ background: goal.accentGradient }}
                  >
                    <span className="material-symbols-outlined text-xl" aria-hidden="true">{goal.icon}</span>
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-strong text-on-surface">{goal.title}</p>
                    <p className="truncate text-sm text-on-surface-variant">{goal.description}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-surface-container-lowest px-2.5 py-0.5 text-sm text-on-surface-variant">
                    {difficultyLabel}
                  </span>
                  {goal.xpReward && (
                    <span className="rounded-full bg-primary-fixed px-2.5 py-0.5 text-sm font-strong text-on-primary-fixed">
                      +{goal.xpReward} XP
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    )}
  </>
);
