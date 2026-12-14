import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { FeedbackBanner } from '../common';
import { AudioButton } from './AudioButton';
import { VietnameseToneGlyph } from './VietnameseToneGlyph';
import { PHONICS_TONE_OPTIONS } from '../../data/phonics/toneMarks';
import { LESSON_FONT_CLASS } from '../../types/phonics';

export interface ElkoninItem {
  word: string;
  audio: string;
  consonant: string;
  vowel: string;
  tone: string | null;
  chips: string[];
}

export interface ElkoninAttemptResult {
  firstLetter: string | null;
  secondLetter: string | null;
  tone: string | null;
  toneSlot: 0 | 1 | null;
  correct: boolean;
}

interface ElkoninExerciseProps {
  item: ElkoninItem;
  exerciseIndex: number;
  savedResult?: ElkoninAttemptResult;
  isPlaying?: boolean;
  onReplay: (audio: string, text?: string, automatic?: boolean) => void;
  onStateChange: (state: { isReady: boolean; isCorrect: boolean; isAnswered: boolean }) => void;
  onAttempt?: (result: ElkoninAttemptResult) => void;
  onAnswerFeedback?: (correct: boolean) => void;
  onSubmitAnswer?: (answer: { consonant: string; vowel: string; tone: string | null }) => void;
  /** Khi màn cha hiển thị FeedbackBanner ở vị trí cố định chung thì ẩn hàng phản hồi nội bộ. */
  hideInlineFeedback?: boolean;
}

export interface ElkoninExerciseHandle {
  checkAnswer: () => void;
}

const TONE_OPTIONS = PHONICS_TONE_OPTIONS;

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
const SQUARE_SLOT_BASE =
  'relative w-28 h-28 sm:w-32 sm:h-32 px-2 rounded-card border-2 flex items-center justify-center transition-colors disabled:cursor-default';
// Thẻ âm và thẻ dấu: không viền, luôn có bóng nổi shadow-ui-float giống thẻ chuẩn trong DESIGN.md.
const CHIP_BASE =
  'bg-surface-container-lowest shadow-ui-float flex flex-col items-center justify-center transition-ui enabled:cursor-grab enabled:hover:bg-surface-container-low dark:enabled:hover:bg-white/[0.08] enabled:active:scale-press disabled:cursor-default';

type SlotIndex = 0 | 1;

function blockVisualClass(filled: boolean, draggingOver: boolean): string {
  if (draggingOver) return 'border-primary bg-primary-fixed shadow-ui-float';
  return filled
    ? 'border-primary bg-surface-container-lowest shadow-ui-float'
    : 'border-outline-variant bg-surface-container-low';
}

export const ElkoninExercise = forwardRef<ElkoninExerciseHandle, ElkoninExerciseProps>(({
  item,
  exerciseIndex,
  savedResult,
  isPlaying = false,
  onReplay,
  onStateChange,
  onAttempt,
  onAnswerFeedback,
  onSubmitAnswer,
  hideInlineFeedback = false,
}, ref) => {
  const [slotLetters, setSlotLetters] = useState<[string | null, string | null]>(
    savedResult ? [savedResult.firstLetter, savedResult.secondLetter] : [null, null],
  );
  const [tone, setTone] = useState<string | null>(savedResult?.tone ?? null);
  const [toneSlot, setToneSlot] = useState<SlotIndex | null>(savedResult?.toneSlot ?? null);
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<SlotIndex | null>(null);
  const [isAnswered, setIsAnswered] = useState(Boolean(savedResult));
  const [isCorrect, setIsCorrect] = useState(Boolean(savedResult?.correct));
  const [feedback, setFeedback] = useState<{ message: string; type: 'correct' | 'tryAgain' } | null>(() => {
    if (!savedResult) return null;
    return savedResult.correct
      ? { type: 'correct', message: 'Đúng rồi!' }
      : { type: 'tryAgain', message: `Chưa đúng — đáp án đúng là “${item.word}”.` };
  });

  useEffect(() => {
    setSlotLetters(savedResult ? [savedResult.firstLetter, savedResult.secondLetter] : [null, null]);
    setTone(savedResult?.tone ?? null);
    setToneSlot(savedResult?.toneSlot ?? null);
    setSelectedChip(null);
    setDragTarget(null);
    setIsAnswered(Boolean(savedResult));
    setIsCorrect(Boolean(savedResult?.correct));
    setFeedback(
      savedResult
        ? savedResult.correct
          ? { type: 'correct', message: 'Đúng rồi!' }
          : { type: 'tryAgain', message: `Chưa đúng — đáp án đúng là “${item.word}”.` }
        : null,
    );
  }, [exerciseIndex, item.word, savedResult]);

  const onReplayRef = useRef(onReplay);
  useEffect(() => {
    onReplayRef.current = onReplay;
  }, [onReplay]);

  useEffect(() => {
    onReplayRef.current(item.audio, item.word, true);
  }, [exerciseIndex, item.audio, item.word]);

  const firstLetter = slotLetters[0];
  const secondLetter = slotLetters[1];

  useEffect(() => {
    onStateChange({ isReady: Boolean(firstLetter || secondLetter), isCorrect, isAnswered });
  }, [firstLetter, secondLetter, isCorrect, isAnswered, onStateChange]);

  const placeLetterInSlot = (slotIndex: SlotIndex, chip: string) => {
    if (isAnswered) return;
    setSlotLetters((prev) => (slotIndex === 0 ? [chip, prev[1]] : [prev[0], chip]));
    setSelectedChip(null);
  };

  const checkAnswer = () => {
    if (isAnswered || (!firstLetter && !secondLetter)) return;
    onSubmitAnswer?.({ consonant: firstLetter ?? '', vowel: secondLetter ?? '', tone });
    const toneMatches =
      item.tone === null ? tone === null : tone === item.tone && toneSlot === 1;
    const correct = firstLetter === item.consonant && secondLetter === item.vowel && toneMatches;
    setIsAnswered(true);
    setIsCorrect(correct);
    setSelectedChip(null);
    if (correct) {
      setFeedback({ type: 'correct', message: 'Đúng rồi!' });
    } else {
      setFeedback({ type: 'tryAgain', message: `Chưa đúng — đáp án đúng là “${item.word}”.` });
    }
    onAttempt?.({ firstLetter, secondLetter, tone, toneSlot, correct });
    onAnswerFeedback?.(correct);
    onReplay(item.audio, item.word);
  };

  useImperativeHandle(ref, () => ({ checkAnswer }));

  const handleDragOver = (event: React.DragEvent, target: SlotIndex) => {
    event.preventDefault();
    if (!isAnswered && dragTarget !== target) setDragTarget(target);
  };

  const handleDragLeave = (target: SlotIndex) => {
    if (dragTarget === target) setDragTarget(null);
  };

  const handleDrop = (event: React.DragEvent, target: SlotIndex) => {
    event.preventDefault();
    setDragTarget(null);
    if (isAnswered) return;

    const toneName = event.dataTransfer.getData('application/tone');
    if (toneName) {
      setTone(toneName);
      setToneSlot(target);
      return;
    }

    const chip = event.dataTransfer.getData('text/plain');
    if (chip) {
      placeLetterInSlot(target, chip);
    }
  };

  const toneMark = TONE_OPTIONS.find((option) => option.name === tone)?.mark ?? null;

  const renderSoundSlot = (slotIndex: SlotIndex) => {
    const letter = slotLetters[slotIndex];
    const hasToneHere = toneSlot === slotIndex && Boolean(toneMark);
    const topMark = hasToneHere && tone !== 'nặng' ? toneMark : null;
    const bottomMark = hasToneHere && tone === 'nặng' ? toneMark : null;

    const isFilled = Boolean(letter || topMark || bottomMark);
    const isDragging = dragTarget === slotIndex;
    const visual = blockVisualClass(isFilled, isDragging);

    const slotNumber = slotIndex + 1;
    const contentParts = [
      letter ? `chữ ${letter}` : null,
      hasToneHere && tone ? `dấu ${tone}` : null,
    ].filter(Boolean);
    const ariaLabel = contentParts.length
      ? `Ô ghép âm ${slotNumber}: ${contentParts.join(', ')}${isAnswered ? '' : ', bấm để bỏ'}`
      : `Ô ghép âm ${slotNumber}`;

    return (
      <button
        type="button"
        disabled={isAnswered}
        onClick={() => {
          if (isAnswered) return;
          if (selectedChip) {
            placeLetterInSlot(slotIndex, selectedChip);
            return;
          }
          if (hasToneHere) {
            setTone(null);
            setToneSlot(null);
          } else if (letter) {
            setSlotLetters((prev) => (slotIndex === 0 ? [null, prev[1]] : [prev[0], null]));
          }
        }}
        onDragOver={(event) => handleDragOver(event, slotIndex)}
        onDragLeave={() => handleDragLeave(slotIndex)}
        onDrop={(event) => handleDrop(event, slotIndex)}
        className={`${SQUARE_SLOT_BASE} ${visual} ${FOCUS_RING}`}
        aria-label={ariaLabel}
      >
        {topMark && tone && (
          <span
            key={tone}
            className="pointer-events-none absolute top-1 sm:top-1.5 inset-x-0 flex justify-center text-on-surface animate-ui-fade"
          >
            <VietnameseToneGlyph tone={tone} className="w-7 h-6 sm:w-8 sm:h-7" />
          </span>
        )}

        {letter && (
          <span
            key={letter}
            className={`${letter.length >= 3 ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'} font-bold leading-none text-on-surface animate-ui-fade ${LESSON_FONT_CLASS}`}
          >
            {letter}
          </span>
        )}

        {bottomMark && tone && (
          <span
            key={tone}
            className="pointer-events-none absolute bottom-1 sm:bottom-1.5 inset-x-0 flex justify-center text-on-surface animate-ui-fade"
          >
            <VietnameseToneGlyph tone={tone} className="w-6 h-5 sm:w-7 sm:h-6" />
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="h-full min-h-0 flex flex-col justify-between gap-3 py-1 animate-ui-fade select-none">
      <div className="flex justify-center shrink-0">
        <AudioButton
          label="Nghe lại"
          variant="primary"
          size="lg"
          shortcut="Space"
          isPlaying={isPlaying}
          onClick={() => onReplay(item.audio, item.word)}
        />
      </div>

      <div className="flex items-center justify-center gap-x-2 sm:gap-x-5 gap-y-3 my-auto shrink-0">
        {renderSoundSlot(0)}

        <span className="text-2xl sm:text-3xl font-strong text-secondary" aria-hidden="true">+</span>

        {renderSoundSlot(1)}

        <span className="material-symbols-outlined text-2xl sm:text-3xl text-secondary" aria-hidden="true">arrow_forward</span>

        <div
          className={`w-28 h-28 sm:w-32 sm:h-32 px-2 rounded-card border-2 flex items-center justify-center ${
            isCorrect
              ? 'border-primary bg-primary-fixed'
              : isAnswered
                ? 'border-tertiary bg-tertiary-fixed'
                : 'border-outline-variant bg-surface-container-low'
          }`}
          aria-label={isAnswered ? `Kết quả ${item.word}` : 'Kết quả chưa biết'}
        >
          {isAnswered ? (
            <span
              className={`${item.word.length >= 4 ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'} font-bold animate-ui-fade ${LESSON_FONT_CLASS} ${
                isCorrect ? 'text-on-surface' : 'text-on-tertiary-fixed'
              }`}
            >
              {item.word}
            </span>
          ) : (
            <span className="font-label text-sm text-on-surface-variant">Kết quả</span>
          )}
        </div>
      </div>

      {/* Hàng giữ chỗ cho lời nhắn khi dùng độc lập (không gắn banner cố định của màn cha). */}
      {!hideInlineFeedback && (
        <div className="min-h-[52px] flex justify-center items-center shrink-0">
          {feedback && (
            <FeedbackBanner
              type={feedback.type}
              message={feedback.message}
              onDismiss={() => setFeedback(null)}
              className="animate-ui-enter"
            />
          )}
        </div>
      )}

      <div className="flex flex-wrap items-start justify-center gap-x-10 gap-y-4 shrink-0 pb-1">
        <div className="flex flex-col items-center gap-2">
          <p className="font-label text-base font-emphasis text-on-surface-variant text-center">
            Chọn hoặc kéo thẻ âm vào ô
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {item.chips.map((chip, index) => (
              <button
                key={`${chip}-${index}`}
                type="button"
                disabled={isAnswered}
                draggable={!isAnswered}
                onDragStart={(event) => {
                  window.getSelection()?.removeAllRanges();
                  event.dataTransfer.setData('text/plain', chip);
                }}
                onClick={() => {
                  if (!isAnswered) setSelectedChip((current) => (current === chip ? null : chip));
                }}
                aria-label={`Chip ${chip}`}
                aria-pressed={selectedChip === chip}
                className={`w-24 h-24 sm:w-28 sm:h-28 px-2 rounded-card enabled:active:cursor-grabbing ${CHIP_BASE} ${FOCUS_RING} ${
                  selectedChip === chip ? 'ring-4 ring-primary' : ''
                }`}
              >
                <span className={`${chip.length >= 3 ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'} font-bold leading-none text-on-surface ${LESSON_FONT_CLASS}`}>
                  {chip}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          <p className="font-label text-base font-emphasis text-on-surface-variant text-center">
            Kéo dấu thanh vào ô
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 min-h-[96px] sm:min-h-[112px]">
            {TONE_OPTIONS.map((option) => (
              <button
                key={option.name}
                type="button"
                disabled={isAnswered}
                draggable={!isAnswered}
                onDragStart={(event) => {
                  window.getSelection()?.removeAllRanges();
                  event.dataTransfer.setData('application/tone', option.name);
                }}
                aria-label={option.name}
                title={`Dấu ${option.name}`}
                aria-pressed={tone === option.name}
                className={`w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-card enabled:active:cursor-grabbing ${CHIP_BASE} ${FOCUS_RING} ${
                  tone === option.name ? 'ring-4 ring-primary' : ''
                }`}
              >
                <VietnameseToneGlyph tone={option.name} className="w-9 h-8 text-on-surface" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});
