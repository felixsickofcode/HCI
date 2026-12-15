import React from 'react';
import { AudioButton } from '../../../components/phonics';
import { VietnameseToneGlyph } from '../../../components/phonics/VietnameseToneGlyph';
import { LESSON_FONT_CLASS } from '../../../types/phonics';
import { PRACTICE_TONE_OPTIONS, type PracticeToneValue } from '../freePracticeData';

export interface ToneQuizResult {
  chosen: PracticeToneValue;
  correct: boolean;
}

export interface ToneQuizSectionProps {
  word: string;
  baseWithoutTone: string;
  expectedTone: PracticeToneValue;
  currentResult?: ToneQuizResult;
  isPlaying: boolean;
  onPlayAudio: () => void;
  onChoose: (tone: PracticeToneValue) => void;
  replayShortcut?: string;
}

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * Bài tập nghe tiếng mẫu và chọn dấu thanh đúng (5 lựa chọn, hỗ trợ phím 1–5).
 */
export const ToneQuizSection: React.FC<ToneQuizSectionProps> = ({
  word,
  baseWithoutTone,
  expectedTone,
  currentResult,
  isPlaying,
  onPlayAudio,
  onChoose,
  replayShortcut,
}) => {
  const isAnswered = Boolean(currentResult);
  const isCorrect = Boolean(currentResult?.correct);

  const wordBoxClass = isAnswered
    ? isCorrect
      ? 'bg-primary-fixed ring-2 ring-primary text-on-primary-fixed shadow-ui-float'
      : 'border-2 border-tertiary bg-tertiary-fixed text-on-tertiary-fixed'
    : 'bg-surface-container-lowest text-on-surface shadow-ui-float';

  return (
    <div className="xl:h-full px-1 sm:px-6 py-4 flex flex-col items-center justify-center animate-ui-fade select-none">
      <h2 className="text-2xl font-label font-strong text-on-surface text-center leading-snug">
        Nghe tiếng mẫu và chọn dấu thanh cho “{baseWithoutTone}”
      </h2>

      <AudioButton
        label="Nghe lại"
        variant="primary"
        size="lg"
        shortcut={replayShortcut}
        isPlaying={isPlaying}
        onClick={onPlayAudio}
        className="mt-3"
      />

      <div
        className={`mt-5 min-h-[96px] min-w-[140px] rounded-panel px-6 py-3 flex items-center justify-center transition-ui ${wordBoxClass}`}
        aria-live="polite"
      >
        <span className={`text-5xl sm:text-6xl font-bold leading-none ${LESSON_FONT_CLASS}`}>
          {isAnswered ? word : baseWithoutTone}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-3 w-full max-w-2xl">
        {PRACTICE_TONE_OPTIONS.map((toneOption, index) => {
          const isAnswerOption = isAnswered && toneOption.value === expectedTone;
          const isWrongChosen = isAnswered && !isCorrect && currentResult?.chosen === toneOption.value;

          const cardClass = isAnswerOption
            ? 'bg-primary-fixed ring-2 ring-primary shadow-ui-float text-on-primary-fixed'
            : isWrongChosen
              ? 'border-2 border-tertiary bg-tertiary-fixed text-on-tertiary-fixed'
              : isAnswered
                ? 'border-2 border-outline-variant bg-surface-container text-on-surface-variant'
                : 'bg-surface-container-lowest shadow-ui-float text-on-surface enabled:hover:bg-surface-container-low dark:enabled:hover:bg-white/[0.08]';

          const statusSuffix = isAnswerOption
            ? isCorrect
              ? ', đúng rồi'
              : ', đáp án đúng'
            : isWrongChosen
              ? ', bạn đã chọn'
              : '';

          return (
            <button
              key={toneOption.value}
              type="button"
              disabled={isAnswered}
              onClick={() => {
                if (!isAnswered) onChoose(toneOption.value);
              }}
              aria-label={`Lựa chọn ${index + 1}: ${toneOption.label}${statusSuffix}`}
              className={`relative min-h-[120px] rounded-panel flex flex-col items-center justify-center gap-2 pt-9 pb-3 px-3 transition-ui enabled:active:scale-press disabled:cursor-default ${FOCUS_RING} ${cardClass}`}
            >
              <span
                className="absolute top-3 left-3 w-8 h-8 rounded-control bg-surface-container-high font-label text-sm font-strong text-on-surface-variant flex items-center justify-center"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <span className="flex h-10 w-10 items-center justify-center" aria-hidden="true">
                <VietnameseToneGlyph tone={toneOption.value} className="w-9 h-8" />
              </span>
              <span className="font-label text-base font-strong leading-snug">{toneOption.label}</span>
              {isAnswerOption && (
                <span className="inline-flex items-center gap-1 font-label text-sm font-strong text-on-primary-fixed" aria-hidden="true">
                  <span className="material-symbols-outlined text-[18px] text-primary">check_circle</span>
                  {isCorrect ? 'Đúng rồi' : 'Đáp án đúng'}
                </span>
              )}
              {isWrongChosen && (
                <span className="inline-flex items-center gap-1 font-label text-sm font-emphasis text-on-tertiary-fixed" aria-hidden="true">
                  <span className="material-symbols-outlined text-[18px]">info</span>
                  Bạn đã chọn
                </span>
              )}
            </button>
          );
        })}
      </div>

      {!isAnswered && (
        <p className="mt-4 flex flex-wrap items-center justify-center gap-1.5 font-label text-sm text-on-surface-variant">
          Bấm phím
          {[1, 2, 3, 4, 5].map((num) => (
            <kbd
              key={num}
              className="rounded-control border border-outline bg-surface-container-lowest px-2 font-label text-sm text-on-surface"
            >
              {num}
            </kbd>
          ))}
          để chọn
        </p>
      )}
    </div>
  );
};
