import React from 'react';
import { Button } from '../../../components/common';
import { AudioButton } from '../../../components/phonics';
import type { Bai01Lesson } from '../../../types/phonics';
import { LESSON_FONT_CLASS } from '../../../types/phonics';
import type { Step4AttemptResult } from '../usePhonicsLessonState';

export interface Step4QuizSectionProps {
  items: Bai01Lesson['step4']['items'];
  step4Item: number;
  currentResult?: Step4AttemptResult;
  lessonCompleted: boolean;
  isPlaying: boolean;
  activeUrl: string | null;
  onPlayAudio: (url: string) => void;
  onChoose: (option: string) => void;
  onAdvance: () => void;
  onOpenResults?: () => void;
}

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * Bước 4 (Tự đọc): nghe tiếng và chọn 1 trong 3 cách viết (mỗi câu chọn một lần).
 */
export const Step4QuizSection: React.FC<Step4QuizSectionProps> = ({
  items,
  step4Item,
  currentResult,
  lessonCompleted,
  isPlaying,
  activeUrl,
  onPlayAudio,
  onChoose,
  onAdvance,
  onOpenResults,
}) => {
  const safeIndex = Math.min(step4Item, Math.max(items.length - 1, 0));
  const item = items[safeIndex];
  if (!item) return null;

  const isAnswered = Boolean(currentResult);
  const isLastItem = safeIndex >= items.length - 1;

  return (
    <div className="xl:h-full px-1 sm:px-6 py-4 flex flex-col items-center justify-center animate-ui-fade">
      <p className="inline-flex items-center rounded-full bg-primary-fixed px-3 py-1 font-label text-sm font-strong text-on-primary-fixed">
        Câu {safeIndex + 1} / {items.length}
      </p>
      <h2 className="mt-3 text-2xl font-label font-strong text-on-surface text-center leading-snug">
        Đọc tiếng và chọn cách viết đúng
      </h2>
      <AudioButton
        label="Nghe lại"
        variant="secondary"
        size="lg"
        isPlaying={isPlaying && (activeUrl === item.answer || activeUrl === item.audio)}
        onClick={() => onPlayAudio(item.audio)}
        className="mt-3"
      />

      <div key={safeIndex} className="mt-5 grid grid-cols-1 min-[420px]:grid-cols-3 gap-3 sm:gap-4 w-full max-w-xl animate-ui-fade">
        {item.options.map((option, index) => {
          const isAnswerOption = isAnswered && option === item.answer;
          const isWrongChosen = isAnswered && !currentResult?.correct && currentResult?.chosen === option;

          const cardClass = isAnswerOption
            ? 'border-primary bg-primary-fixed'
            : isWrongChosen
              ? 'border-tertiary bg-tertiary-fixed'
              : isAnswered
                ? 'border-outline-variant bg-surface-container'
                : 'border-outline-variant bg-surface-container-lowest enabled:hover:border-primary enabled:hover:bg-surface-container-low dark:enabled:hover:bg-white/[0.08] enabled:hover:shadow-ui-hover';

          const statusSuffix = isAnswerOption
            ? currentResult?.correct
              ? ', đúng rồi'
              : ', đáp án đúng'
            : isWrongChosen
              ? ', bạn đã chọn'
              : '';

          return (
            <button
              key={option}
              type="button"
              onClick={() => {
                if (!isAnswered) onChoose(option);
              }}
              disabled={isAnswered}
              aria-label={`Lựa chọn ${index + 1}: ${option}${statusSuffix}`}
              className={`relative min-h-[120px] sm:min-h-[170px] rounded-panel border-2 flex flex-col items-center justify-center gap-2 pt-9 pb-3 px-3 transition-ui enabled:active:scale-press disabled:cursor-default ${FOCUS_RING} ${cardClass}`}
            >
              <span
                className="absolute top-3 left-3 w-8 h-8 rounded-control bg-surface-container-high font-label text-sm font-strong text-on-surface-variant flex items-center justify-center"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <span
                className={`text-5xl sm:text-6xl font-bold leading-none ${LESSON_FONT_CLASS} ${
                  isAnswerOption
                    ? 'text-on-primary-fixed'
                    : isWrongChosen
                      ? 'text-on-tertiary-fixed'
                      : 'text-on-surface'
                }`}
                aria-hidden="true"
              >
                {option}
              </span>
              {isAnswerOption && (
                <span className="inline-flex items-center gap-1 font-label text-base font-strong text-on-primary-fixed" aria-hidden="true">
                  <span className="material-symbols-outlined text-[20px] text-primary">check_circle</span>
                  {currentResult?.correct ? 'Đúng rồi' : 'Đáp án đúng'}
                </span>
              )}
              {isWrongChosen && (
                <span className="inline-flex items-center gap-1 font-label text-base font-emphasis text-on-tertiary-fixed" aria-hidden="true">
                  <span className="material-symbols-outlined text-[20px]">info</span>
                  Bạn đã chọn
                </span>
              )}
            </button>
          );
        })}
      </div>

      {isAnswered ? (
        lessonCompleted && isLastItem && onOpenResults ? (
          <Button
            variant="primary-solid"
            size="lg"
            icon="star"
            onClick={onOpenResults}
            className="mt-5"
          >
            Xem kết quả sao
          </Button>
        ) : (
          <Button
            variant="primary-solid"
            size="lg"
            icon={isLastItem ? 'flag' : 'arrow_forward'}
            onClick={onAdvance}
            className="mt-5"
          >
            {isLastItem ? 'Tiếp tục' : 'Câu tiếp theo'}
          </Button>
        )
      ) : (
        <p className="mt-4 flex flex-wrap items-center justify-center gap-1.5 font-label text-sm text-on-surface-variant">
          Bấm phím
          <kbd className="rounded-control border border-outline bg-surface-container-lowest px-2 font-label text-sm text-on-surface">1</kbd>
          <kbd className="rounded-control border border-outline bg-surface-container-lowest px-2 font-label text-sm text-on-surface">2</kbd>
          <kbd className="rounded-control border border-outline bg-surface-container-lowest px-2 font-label text-sm text-on-surface">3</kbd>
          để chọn
        </p>
      )}
    </div>
  );
};
