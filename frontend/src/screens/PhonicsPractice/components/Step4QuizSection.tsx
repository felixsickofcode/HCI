import React from 'react';
import { Button } from '../../../components/common';
import { AudioButton } from '../../../components/phonics';
import type { Bai01Lesson } from '../../../types/phonics';
import { LESSON_FONT_CLASS } from '../../../types/phonics';

export interface Step4QuizSectionProps {
  items: Bai01Lesson['step4']['items'];
  step4Item: number;
  step4Choice: string | null;
  step4Dimmed: string[];
  learnedSummary?: string;
  isPlaying: boolean;
  activeUrl: string | null;
  onPlayAudio: (url: string) => void;
  onChoose: (option: string) => void;
  onAdvance: () => void;
  onRestart: () => void;
  onGoHome: () => void;
  onNextLesson?: () => void;
  onFreePractice?: () => void;
  finalActionLabel?: string;
  hideAdvanceButton?: boolean;
  hideProgressPill?: boolean;
  replayShortcut?: string;
  busy?: boolean;
}

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * Bước 4 (Nghe và chọn từ): nghe tiếng và chọn 1 trong 3 cách viết, hoặc màn hoàn thành bài học.
 */
export const Step4QuizSection: React.FC<Step4QuizSectionProps> = ({
  items,
  step4Item,
  step4Choice,
  step4Dimmed,
  learnedSummary = 'âm a, c, o, ô; huyền, sắc, hỏi, nặng',
  isPlaying,
  activeUrl,
  onPlayAudio,
  onChoose,
  onAdvance,
  onRestart,
  onGoHome,
  onNextLesson,
  onFreePractice,
  finalActionLabel = 'Kết thúc bài',
  hideAdvanceButton = false,
  hideProgressPill = false,
  replayShortcut,
  busy = false,
}) => {
  if (step4Item >= items.length) {
    return (
      <div className="xl:h-full px-1 sm:px-6 py-4 flex flex-col items-center justify-center animate-ui-fade">
        <div className="w-full max-w-xl rounded-panel bg-surface-container-lowest p-6 sm:p-8 border border-outline-variant animate-ui-enter">
          <span
            className="w-14 h-14 rounded-card bg-tertiary-fixed text-on-tertiary-fixed flex items-center justify-center"
            aria-hidden="true"
          >
            <span className="material-symbols-outlined text-[32px]">celebration</span>
          </span>
          <h2 className="mt-4 text-3xl font-label font-strong text-on-surface leading-snug">
            Bạn đã hoàn thành bài học!
          </h2>
          <p className="mt-3 max-w-prose font-label text-lg text-on-surface-variant leading-relaxed">
            Hôm nay bạn đã học: {learnedSummary}.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button variant="secondary" size="lg" icon="replay" iconPosition="left" onClick={onRestart} className="border border-outline">
              Học lại
            </Button>
            {onNextLesson && (
              <Button variant="primary-solid" size="lg" icon="arrow_forward" iconPosition="right" onClick={onNextLesson}>
                Bài tiếp theo
              </Button>
            )}
            {onFreePractice && (
              <Button variant="secondary" size="lg" icon="fitness_center" iconPosition="left" onClick={onFreePractice}>
                Luyện tập tự do
              </Button>
            )}
            <Button variant={onNextLesson ? 'secondary' : 'primary-solid'} size="lg" icon="home" iconPosition="left" onClick={onGoHome}>
              Về trang chủ
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const item = items[step4Item];
  const isCorrect = step4Choice === item.answer;

  return (
    <div className="xl:h-full px-1 sm:px-6 py-4 flex flex-col items-center justify-center animate-ui-fade select-none">
      {!hideProgressPill && (
        <p className="inline-flex items-center rounded-full bg-primary-fixed px-3 py-1 font-label text-sm font-strong text-on-primary-fixed">
          Câu {step4Item + 1} / {items.length}
        </p>
      )}
      <h2 className={`${hideProgressPill ? '' : 'mt-3 '}text-2xl font-label font-strong text-on-surface text-center leading-snug`}>
        Đọc tiếng và chọn cách viết đúng
      </h2>
      <AudioButton
        label="Nghe lại"
        variant="primary"
        size="lg"
        shortcut={replayShortcut}
        isPlaying={isPlaying && (activeUrl === item.answer || activeUrl === item.audio)}
        onClick={() => onPlayAudio(item.audio)}
        className="mt-3"
      />

      <div key={step4Item} className="mt-5 grid grid-cols-1 min-[420px]:grid-cols-3 gap-3 sm:gap-4 w-full max-w-xl animate-ui-fade">
        {item.options.map((option, index) => {
          const isAnswerShown = isCorrect && option === item.answer;
          const isTried = !isAnswerShown && (step4Choice === option || step4Dimmed.includes(option));

          return (
            <button
              key={option}
              type="button"
              onClick={() => {
                if (!isCorrect) onChoose(option);
              }}
              disabled={isCorrect || busy}
              aria-label={`Lựa chọn ${index + 1}: ${option}${isAnswerShown ? ', đúng rồi' : ''}${isTried ? ', đã thử' : ''}`}
              className={`relative min-h-[120px] sm:min-h-[170px] rounded-panel border-2 flex flex-col items-center justify-center gap-2 pt-9 pb-3 px-3 transition-ui enabled:active:scale-press ${FOCUS_RING} ${
                isAnswerShown
                  ? 'border-primary bg-primary-fixed'
                  : isTried
                  ? 'border-dashed border-outline bg-surface-container'
                  : 'border-outline-variant bg-surface-container-lowest enabled:hover:border-primary enabled:hover:bg-surface-container-low dark:enabled:hover:bg-white/[0.08] enabled:hover:shadow-ui-hover'
              }`}
            >
              <span
                className="absolute top-3 left-3 w-8 h-8 rounded-control bg-surface-container-high font-label text-sm font-strong text-on-surface-variant flex items-center justify-center"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <span
                className={`text-5xl sm:text-6xl font-bold leading-none ${LESSON_FONT_CLASS} ${
                  isAnswerShown ? 'text-on-primary-fixed' : 'text-on-surface'
                }`}
                aria-hidden="true"
              >
                {option}
              </span>
              {isAnswerShown && (
                <span className="inline-flex items-center gap-1 font-label text-base font-strong text-on-primary-fixed" aria-hidden="true">
                  <span className="material-symbols-outlined text-[20px] text-primary">check_circle</span>
                  Đúng rồi
                </span>
              )}
              {isTried && (
                <span className="inline-flex items-center gap-1 font-label text-base text-on-surface-variant" aria-hidden="true">
                  <span className="material-symbols-outlined text-[20px]">history</span>
                  Đã thử
                </span>
              )}
            </button>
          );
        })}
      </div>

      {isCorrect ? (
        !hideAdvanceButton && (
          <Button
            variant="primary-solid"
            size="lg"
            icon={step4Item < items.length - 1 ? 'arrow_forward' : 'flag'}
            onClick={onAdvance}
            disabled={busy}
            className="mt-5"
          >
            {step4Item < items.length - 1 ? 'Tiếp tục' : finalActionLabel}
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
