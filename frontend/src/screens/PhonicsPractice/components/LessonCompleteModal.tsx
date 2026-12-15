import React from 'react';
import { Button, Dialog } from '../../../components/common';
import { useDisplaySettings } from '../../../context/DisplaySettingsProvider';
import type { LessonStars, PhonicsWorld } from '../../../data/lessons/phonicsWorlds';
import { motionAllowed } from '../../../lib/motion-core';
import { LESSON_FONT_CLASS } from '../../../types/phonics';

export interface LessonCompleteModalProps {
  open: boolean;
  onClose: () => void;
  stars: LessonStars;
  correctCount: number;
  totalQuestions: number;
  lessonLabel: string;
  learnedSummary: string;
  nextChapterWorld?: PhonicsWorld;
  nextChapterShortTitle?: string;
  hasNextLesson: boolean;
  onNextLesson?: () => void;
  onRestart: () => void;
  onViewProgress: () => void;
  onFreePractice: () => void;
  onGoHome: () => void;
}

const STAR_DELAYS_MS = [150, 390, 630] as const;

const STAR_PATH =
  'M28 4.5C29 4.5 29.9 5.05 30.35 5.95L35.75 16.9L47.85 18.65C48.85 18.8 49.65 19.5 49.95 20.45C50.25 21.4 50 22.45 49.25 23.15L40.5 31.7L42.55 43.75C42.7 44.75 42.3 45.75 41.5 46.35C40.7 46.95 39.6 47.05 38.7 46.55L28 40.95L17.3 46.55C16.4 47.05 15.3 46.95 14.5 46.35C13.7 45.75 13.3 44.75 13.45 43.75L15.5 31.7L6.75 23.15C6 22.45 5.75 21.4 6.05 20.45C6.35 19.5 7.15 18.8 8.15 18.65L20.25 16.9L25.65 5.95C26.1 5.05 27 4.5 28 4.5Z';

function headingForStars(stars: LessonStars): string {
  if (stars === 3) return 'Xuất sắc! Hoàn thành bài học';
  if (stars === 2) return 'Làm tốt lắm! Hoàn thành bài học';
  return 'Bạn đã hoàn thành bài học!';
}

/**
 * Popup 3 sao khi hoàn thành bài học: đồng bộ thiết kế tối giản của LexiEase,
 * hiện từng ngôi sao theo hiệu ứng glide-bloom (tắt khi giảm chuyển động).
 */
export const LessonCompleteModal: React.FC<LessonCompleteModalProps> = ({
  open,
  onClose,
  stars,
  correctCount,
  totalQuestions,
  lessonLabel,
  learnedSummary,
  nextChapterWorld,
  nextChapterShortTitle,
  hasNextLesson,
  onNextLesson,
  onRestart,
  onViewProgress,
  onFreePractice,
  onGoHome,
}) => {
  const { settings } = useDisplaySettings();
  const animate = !settings.reduceMotion && motionAllowed();

  const nextActionLabel = nextChapterWorld ? 'Sang vùng đất mới' : 'Bài tiếp theo';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Hoàn thành bài học"
      hideTitle
      className="sm:max-w-xl"
    >
      <div className="overflow-y-auto px-6 pb-8 pt-10 sm:px-10 sm:pb-10">
        {/* Sân khấu 3 sao thoáng, không viền khung nặng */}
        <div
          className="relative mx-auto flex items-end justify-center gap-5 py-3"
          role="status"
          aria-label={`Đạt ${stars} trên 3 sao, đúng ${correctCount} trên ${totalQuestions} câu`}
        >
          {[0, 1, 2].map((index) => {
            const earned = index < stars;
            const isCenter = index === 1;
            const sizePx = isCenter ? 88 : 68;
            const arcClass = isCenter ? '-translate-y-2' : 'translate-y-1';
            const delayMs = STAR_DELAYS_MS[index];

            return (
              <div
                key={index}
                className={`relative flex items-center justify-center ${arcClass}`}
                style={{ width: sizePx, height: sizePx }}
              >
                {earned && animate && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full bg-tertiary-fixed/70 animate-phonics-star-ring"
                    style={{ animationDelay: `${delayMs + 80}ms` }}
                  />
                )}
                <svg
                  width={sizePx}
                  height={sizePx}
                  viewBox="0 0 56 56"
                  aria-hidden="true"
                  className={earned && animate ? 'animate-phonics-star-pop' : undefined}
                  style={earned && animate ? { animationDelay: `${delayMs}ms` } : undefined}
                >
                  <path
                    d={STAR_PATH}
                    fill={earned ? 'rgb(var(--c-tertiary-container))' : 'rgb(var(--c-surface-container-high))'}
                    stroke={earned ? 'rgb(var(--c-tertiary))' : 'rgb(var(--c-outline-variant))'}
                    strokeWidth="1.75"
                    strokeLinejoin="round"
                  />
                  {earned && (
                    <path
                      d="M28 9L32.8 19.2L43.8 20.8L35.8 28.6L28 24.5Z"
                      fill="rgb(var(--c-tertiary-fixed))"
                      opacity="0.35"
                    />
                  )}
                </svg>
              </div>
            );
          })}
        </div>

        <div className="mt-5 text-center">
          <p className="font-label text-sm font-emphasis text-on-surface-variant">{lessonLabel}</p>
          <h2 className="mt-1.5 font-headline text-3xl font-bold tracking-display text-on-surface leading-tight">
            {headingForStars(stars)}
          </h2>
          <p className="mt-3.5 inline-flex items-center gap-2 rounded-full bg-surface-container-low px-4 py-1.5 font-label text-sm font-strong text-on-surface">
            <span className="material-symbols-outlined text-[18px] text-tertiary [font-variation-settings:'FILL'_1]" aria-hidden="true">
              star
            </span>
            Đúng {correctCount} / {totalQuestions} câu · {stars} / 3 sao
          </p>
          <p className="mx-auto mt-4 max-w-prose font-body text-base text-on-surface-variant leading-relaxed">
            Hôm nay bạn đã học:{' '}
            <span className={`font-strong text-on-surface ${LESSON_FONT_CLASS}`}>{learnedSummary}</span>.
          </p>
          {nextChapterWorld && (
            <div className="mt-4 inline-flex items-center justify-center gap-2.5 rounded-card bg-primary-fixed px-4 py-3 font-label text-sm font-emphasis text-on-primary-fixed">
              <span
                className="material-symbols-outlined text-[20px] text-primary [font-variation-settings:'FILL'_1]"
                aria-hidden="true"
              >
                {nextChapterWorld.icon}
              </span>
              <span>
                Bạn đã sẵn sàng sang {nextChapterWorld.name}
                {nextChapterShortTitle ? ` (${nextChapterShortTitle})` : ''}!
              </span>
            </div>
          )}
        </div>

        <div className="mt-7 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {hasNextLesson && onNextLesson ? (
              <Button variant="primary" size="lg" icon="arrow_forward" iconPosition="right" onClick={onNextLesson}>
                {nextActionLabel}
              </Button>
            ) : (
              <Button variant="primary" size="lg" icon="map" iconPosition="left" onClick={onViewProgress}>
                Xem tiến trình học
              </Button>
            )}
            <Button variant="secondary" size="lg" icon="replay" iconPosition="left" onClick={onRestart}>
              Học lại
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-outline-variant/60 pt-4">
            {hasNextLesson && (
              <Button variant="ghost" size="sm" icon="map" iconPosition="left" onClick={onViewProgress}>
                Tiến trình học
              </Button>
            )}
            <Button variant="ghost" size="sm" icon="fitness_center" iconPosition="left" onClick={onFreePractice}>
              Luyện tập tự do
            </Button>
            <Button variant="ghost" size="sm" icon="home" iconPosition="left" onClick={onGoHome}>
              Về trang chủ
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
};
