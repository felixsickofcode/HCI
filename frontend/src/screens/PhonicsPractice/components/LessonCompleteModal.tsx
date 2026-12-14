import React from 'react';
import { Button, Dialog } from '../../../components/common';
import { useDisplaySettings } from '../../../context/DisplaySettingsProvider';
import type { LessonStars, PhonicsWorld } from '../../../data/lessons/phonicsWorlds';
import { motionAllowed } from '../../../lib/motion-core';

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

const STAR_DELAYS_MS = [140, 380, 620] as const;

const STAR_PATH =
  'M24 3.5L29.9 15.45L43.1 17.37L33.55 26.68L35.8 39.82L24 33.62L12.2 39.82L14.45 26.68L4.9 17.37L18.1 15.45L24 3.5Z';

function headingForStars(stars: LessonStars): string {
  if (stars === 3) return 'Xuất sắc! Hoàn thành bài học';
  if (stars === 2) return 'Làm tốt lắm! Hoàn thành bài học';
  return 'Bạn đã hoàn thành bài học!';
}

/**
 * Popup 3 sao khi hoàn thành bài học: hiện từng ngôi sao theo hiệu ứng entrance (tắt khi giảm chuyển động)
 * và gom các nút điều hướng tiếp theo vào chung một hộp thoại.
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
      <div className="overflow-y-auto px-6 pb-8 pt-8 sm:px-10 sm:pb-10">
        {/* Sân khấu 3 sao kiểu game */}
        <div
          className="relative mx-auto flex max-w-sm items-end justify-center gap-4 rounded-panel border border-outline-variant bg-surface-container-low px-6 py-7"
          role="status"
          aria-label={`Đạt ${stars} trên 3 sao, đúng ${correctCount} trên ${totalQuestions} câu`}
        >
          {[0, 1, 2].map((index) => {
            const earned = index < stars;
            const isCenter = index === 1;
            const sizePx = isCenter ? 92 : 70;
            const arcClass = isCenter ? '-translate-y-1' : index === 0 ? 'translate-y-2 -rotate-6' : 'translate-y-2 rotate-6';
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
                    className="pointer-events-none absolute inset-0 rounded-full border-2 border-tertiary animate-phonics-star-ring"
                    style={{ animationDelay: `${delayMs + 100}ms` }}
                  />
                )}
                <svg
                  width={sizePx}
                  height={sizePx}
                  viewBox="0 0 48 48"
                  aria-hidden="true"
                  className={earned && animate ? 'animate-phonics-star-pop' : undefined}
                  style={earned && animate ? { animationDelay: `${delayMs}ms` } : undefined}
                >
                  <path
                    d={STAR_PATH}
                    fill={earned ? 'rgb(var(--c-tertiary-container))' : 'rgb(var(--c-surface-container-high))'}
                    stroke={earned ? 'rgb(var(--c-tertiary))' : 'rgb(var(--c-outline-variant))'}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            );
          })}
        </div>

        <div className="mt-5 text-center">
          <p className="font-label text-sm font-strong text-primary">{lessonLabel}</p>
          <h2 className="mt-1 font-headline text-2xl sm:text-3xl font-strong text-on-surface leading-snug">
            {headingForStars(stars)}
          </h2>
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-tertiary-fixed px-4 py-1.5 font-label text-sm font-strong text-on-tertiary-fixed">
            <span className="material-symbols-outlined text-[18px] text-tertiary [font-variation-settings:'FILL'_1]" aria-hidden="true">
              star
            </span>
            Đúng {correctCount} / {totalQuestions} câu · {stars} / 3 sao
          </p>
          <p className="mt-3 font-label text-base text-on-surface-variant leading-relaxed">
            Hôm nay bạn đã học: {learnedSummary}.
          </p>
          {nextChapterWorld && (
            <p className="mt-2 rounded-card border border-outline-variant bg-primary-fixed px-4 py-2.5 font-label text-sm font-emphasis text-on-primary-fixed">
              Bạn đã sẵn sàng sang {nextChapterWorld.name}
              {nextChapterShortTitle ? ` (${nextChapterShortTitle})` : ''}!
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {hasNextLesson && onNextLesson ? (
              <Button variant="primary-solid" size="lg" icon="arrow_forward" iconPosition="right" onClick={onNextLesson}>
                {nextActionLabel}
              </Button>
            ) : (
              <Button variant="primary-solid" size="lg" icon="map" iconPosition="left" onClick={onViewProgress}>
                Xem tiến trình học
              </Button>
            )}
            <Button variant="secondary" size="lg" icon="replay" iconPosition="left" onClick={onRestart}>
              Học lại
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-outline-variant pt-4">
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
