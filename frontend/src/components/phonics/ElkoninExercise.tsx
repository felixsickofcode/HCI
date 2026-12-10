import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { FeedbackBanner } from '../common';
import { AudioButton } from './AudioButton';
import { PHONICS_TONE_OPTIONS } from '../../data/phonics/toneMarks';
import { LESSON_FONT_CLASS, SOUND_COLORS } from '../../types/phonics';

export interface ElkoninItem {
  word: string;
  audio: string;
  consonant: string;
  vowel: string;
  tone: string | null;
  chips: string[];
}

interface ElkoninExerciseProps {
  item: ElkoninItem;
  exerciseIndex: number;
  onReplay: (audio: string, text?: string, automatic?: boolean) => void;
  onStateChange: (state: { isReady: boolean; isCorrect: boolean }) => void;
  onAnswerFeedback?: (correct: boolean) => void;
  onSubmitAnswer?: (answer: { consonant: string; vowel: string; tone: string | null }) => void;
}

export interface ElkoninExerciseHandle {
  checkAnswer: () => void;
}

const TONE_OPTIONS = PHONICS_TONE_OPTIONS;

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
const SLOT_BASE =
  'min-w-[80px] h-20 sm:min-w-[100px] sm:h-[100px] px-2 rounded-card border-2 bg-surface-container-lowest flex items-center justify-center transition-ui hover:bg-surface-container-low dark:hover:bg-white/[0.08] active:scale-press';
// Thẻ âm và thẻ dấu: viền 1px khi nghỉ, bóng rất nhẹ khi hover, không nhấc lên.
const CHIP_BASE =
  'bg-surface-container-lowest flex flex-col items-center justify-center cursor-grab transition-ui hover:bg-surface-container-low dark:hover:bg-white/[0.08] hover:shadow-ui-hover active:scale-press';
const SLOT_HINT = 'font-label text-sm text-on-surface-variant';

const consonantStyle = { color: SOUND_COLORS.consonant.text };
const vowelStyle = { color: SOUND_COLORS.vowel.text };

export const ElkoninExercise = forwardRef<ElkoninExerciseHandle, ElkoninExerciseProps>(({
  item,
  exerciseIndex,
  onReplay,
  onStateChange,
  onAnswerFeedback,
  onSubmitAnswer,
}, ref) => {
  const [consonant, setConsonant] = useState<string | null>(null);
  const [vowel, setVowel] = useState<string | null>(null);
  const [tone, setTone] = useState<string | null>(null);
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; type: 'correct' | 'tryAgain' } | null>(null);
  const [isCorrect, setIsCorrect] = useState(false);

  useEffect(() => {
    setConsonant(null);
    setVowel(null);
    setTone(null);
    setSelectedChip(null);
    setFeedback(null);
    setIsCorrect(false);
  }, [exerciseIndex, item.word]);

  const onReplayRef = useRef(onReplay);
  useEffect(() => {
    onReplayRef.current = onReplay;
  }, [onReplay]);

  useEffect(() => {
    onReplayRef.current(item.audio, item.word, true);
  }, [exerciseIndex, item.audio, item.word]);

  useEffect(() => {
    onStateChange({ isReady: Boolean(consonant && vowel), isCorrect });
  }, [consonant, vowel, isCorrect, onStateChange]);

  const placeChip = (chip: string) => {
    if (isCorrect) return;
    if (chip === item.consonant) setConsonant(chip);
    else setVowel(chip);
    setSelectedChip(null);
  };

  const toggleTone = (value: string) => {
    if (isCorrect) return;
    setTone((current) => (current === value ? null : value));
  };

  const checkAnswer = () => {
    if (isCorrect || !consonant || !vowel) return;
    onSubmitAnswer?.({ consonant, vowel, tone });
    const toneMatches = item.tone === null ? tone === null : tone === item.tone;
    if (consonant === item.consonant && vowel === item.vowel && toneMatches) {
      setIsCorrect(true);
      setFeedback({ type: 'correct', message: 'Đúng rồi!' });
      onAnswerFeedback?.(true);
      onReplay(item.audio, item.word, true);
    } else {
      setFeedback({ type: 'tryAgain', message: 'Chưa đúng, mình nghe lại nhé.' });
      onAnswerFeedback?.(false);
      onReplay(item.audio, item.word, true);
    }
  };

  useImperativeHandle(ref, () => ({ checkAnswer }));

  const handleDrop = (event: React.DragEvent, target: 'consonant' | 'vowel' | 'tone') => {
    event.preventDefault();
    const chip = event.dataTransfer.getData('text/plain');
    if (target === 'tone') {
      const toneName = event.dataTransfer.getData('application/tone');
      if (toneName && !isCorrect) setTone(toneName);
      return;
    }
    if (chip) placeChip(chip);
  };

  const toneMark = TONE_OPTIONS.find((option) => option.name === tone)?.mark;

  return (
    <div className="h-full min-h-0 flex flex-col justify-between gap-3 py-1 animate-ui-fade">
      <div className="flex justify-center shrink-0">
        <AudioButton
          label="Nghe lại âm thanh mẫu"
          variant="primary"
          size="lg"
          onClick={() => onReplay(item.audio, item.word)}
        />
      </div>

      <div className="flex items-end justify-center gap-x-2 sm:gap-x-5 gap-y-3 my-auto shrink-0">
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={() => {
              if (selectedChip) placeChip(selectedChip);
              else if (!isCorrect && consonant) setConsonant(null);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => handleDrop(event, 'consonant')}
            className={`${SLOT_BASE} ${consonant ? 'border-outline-variant' : 'border-dashed border-outline'} ${FOCUS_RING}`}
            aria-label="Ô phụ âm"
          >
            {consonant ? (
              <span className={`text-4xl sm:text-5xl font-bold animate-ui-fade ${LESSON_FONT_CLASS}`} style={consonantStyle}>{consonant}</span>
            ) : (
              <span className={SLOT_HINT}>Phụ âm</span>
            )}
          </button>
        </div>

        <span className="pb-7 sm:pb-9 text-2xl sm:text-3xl font-strong text-secondary" aria-hidden="true">+</span>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!isCorrect && tone) setTone(null);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => handleDrop(event, 'tone')}
            className={`w-16 h-14 sm:w-[72px] sm:h-[64px] rounded-card border-2 bg-surface-container-lowest flex items-center justify-center transition-ui hover:bg-surface-container-low dark:hover:bg-white/[0.08] ${toneMark ? 'border-outline-variant' : 'border-dashed border-outline'} ${FOCUS_RING}`}
            aria-label={tone ? `Ô dấu thanh: ${tone}, bấm để bỏ` : 'Ô dấu thanh'}
          >
            {toneMark ? (
              <span key={toneMark} className={`text-3xl text-on-surface animate-ui-fade ${LESSON_FONT_CLASS}`}>{toneMark}</span>
            ) : (
              <span className={SLOT_HINT}>Dấu</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              if (selectedChip) placeChip(selectedChip);
              else if (!isCorrect && vowel) setVowel(null);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => handleDrop(event, 'vowel')}
            className={`${SLOT_BASE} ${vowel ? 'border-outline-variant' : 'border-dashed border-outline'} ${FOCUS_RING}`}
            aria-label="Ô nguyên âm"
          >
            {vowel ? (
              <span key={vowel} className={`${vowel.length >= 3 ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-5xl'} font-bold animate-ui-fade ${LESSON_FONT_CLASS}`} style={vowelStyle}>{vowel}</span>
            ) : (
              <span className={SLOT_HINT}>Nguyên âm</span>
            )}
          </button>
        </div>

        <span className="pb-7 sm:pb-9 material-symbols-outlined text-2xl sm:text-3xl text-secondary" aria-hidden="true">arrow_forward</span>

        <div
          className="min-w-[80px] h-20 sm:min-w-[100px] sm:h-[100px] px-2 rounded-card border-2 border-outline-variant bg-surface-container-low flex items-center justify-center"
          aria-label={isCorrect ? `Kết quả ${item.word}` : 'Kết quả chưa biết'}
        >
          {isCorrect ? (
            <span className={`${item.word.length >= 4 ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'} font-bold text-primary animate-ui-fade ${LESSON_FONT_CLASS}`}>{item.word}</span>
          ) : (
            <span className={SLOT_HINT}>Kết quả</span>
          )}
        </div>
      </div>

      {/* Hàng giữ chỗ cho lời nhắn, để lời nhắn không đè lên thẻ âm. */}
      <div className="min-h-[52px] flex justify-center items-center shrink-0">
        {feedback && <FeedbackBanner type={feedback.type} message={feedback.message} className="animate-ui-enter" />}
      </div>

      <div className="flex flex-wrap items-start justify-center gap-x-10 gap-y-4 shrink-0 pb-1">
      <div className="flex flex-col items-center gap-2">
        <p className="font-label text-base font-emphasis text-on-surface-variant text-center">
          Chọn hoặc kéo thẻ âm vào ô tương ứng
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          {item.chips.map((chip, index) => {
            const isConsonant = chip === item.consonant;
            return (
              <button
                key={`${chip}-${index}`}
                type="button"
                draggable
                onDragStart={(event) => event.dataTransfer.setData('text/plain', chip)}
                onClick={() => setSelectedChip((current) => current === chip ? null : chip)}
                aria-label={`Chip ${chip}`}
                aria-pressed={selectedChip === chip}
                className={`min-w-[80px] h-20 sm:min-w-[100px] sm:h-[100px] px-2 rounded-card active:cursor-grabbing ${CHIP_BASE} ${FOCUS_RING} ${
                  selectedChip === chip ? 'ring-4 ring-primary' : 'ring-1 ring-outline-variant'
                }`}
              >
                <span className={`${chip.length >= 3 ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'} font-bold leading-none ${LESSON_FONT_CLASS}`} style={isConsonant ? consonantStyle : vowelStyle}>{chip}</span>
                <span className="mt-1.5 sm:mt-2 font-label text-sm font-emphasis text-on-surface-variant">
                  {isConsonant ? 'phụ âm' : 'nguyên âm'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col items-center gap-2">
        <p className="font-label text-base font-emphasis text-on-surface-variant text-center">
          Dấu thanh (bấm để chọn)
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 min-h-[80px] sm:min-h-[100px]">
          {TONE_OPTIONS.map((option) => (
            <button
              key={option.name}
              type="button"
              draggable
              onDragStart={(event) => event.dataTransfer.setData('application/tone', option.name)}
              onClick={() => toggleTone(option.name)}
              aria-label={option.name}
              aria-pressed={tone === option.name}
              className={`w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-card ${CHIP_BASE} ${FOCUS_RING} ${
                tone === option.name ? 'ring-4 ring-primary' : 'ring-1 ring-outline-variant'
              }`}
            >
              <span className={`text-2xl sm:text-3xl leading-none text-on-surface ${LESSON_FONT_CLASS}`} aria-hidden="true">{option.mark}</span>
              <span className="mt-1 font-label text-sm font-emphasis text-on-surface-variant">
                {option.name[0].toUpperCase() + option.name.slice(1)}
              </span>
            </button>
          ))}
        </div>
      </div>
      </div>
    </div>
  );
});
