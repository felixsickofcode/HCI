import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ElkoninAttemptResult } from '../../components/phonics/ElkoninExercise';
import { calculateLessonStars } from '../../data/lessons/phonicsWorlds';
import type { GlyphFontStyle } from '../../data/phonics/glyphData';
import type { AuthUser } from '../../lib/api';
import { getPhonicsSpeed, toAudioPlaybackRate } from '../../lib/phonics-speed';
import { buildSpelling, buildToneSpelling, computeSegmentOffsets } from '../../lib/phonics-spelling';
import type { Bai01Lesson } from '../../types/phonics';
import { usePhonicsTelemetry, type PhonicsToast } from './usePhonicsTelemetry';

export interface Step4AttemptResult {
  chosen: string;
  correct: boolean;
}

interface UsePhonicsLessonStateOptions {
  lessonData: Bai01Lesson;
  user: AuthUser | null;
  activeLessonId: string;
  lessonAvailable: boolean;
  play: (
    url: string,
    slow?: boolean,
    onEnded?: () => void,
    text?: string,
    onProgress?: (currentTime: number, duration: number) => void,
  ) => void;
  stop: () => void;
  onToast: (toast: PhonicsToast) => void;
  onLearningAction?: (itemId: string, actionType: 'listened' | 'answer_submitted', payload?: Record<string, unknown>) => void;
  onNavigate?: () => void;
}

/**
 * Quản lý trạng thái năm bước, kết quả trả lời một lần (không retry) và tính sao cho bài học.
 */
export function usePhonicsLessonState({
  lessonData,
  user,
  activeLessonId,
  lessonAvailable,
  play,
  stop,
  onToast,
  onLearningAction,
  onNavigate,
}: UsePhonicsLessonStateOptions) {
  const [currentStep, setCurrentStep] = useState(1);
  const [step1Screen, setStep1Screen] = useState(0);
  const [viewedStep1Tabs, setViewedStep1Tabs] = useState<number[]>([0]);
  const [strokeFontStyle, setStrokeFontStyle] = useState<GlyphFontStyle>('script');

  const [step2Example, setStep2Example] = useState(0);
  const [step2Phase, setStep2Phase] = useState(-1);

  const [step3Exercise, setStep3Exercise] = useState(0);
  const [step3Ready, setStep3Ready] = useState(false);
  const [step3Correct, setStep3Correct] = useState(false);
  const [step3Results, setStep3Results] = useState<Record<number, ElkoninAttemptResult>>({});

  const [step4Item, setStep4Item] = useState(0);
  const [step4Choice, setStep4Choice] = useState<string | null>(null);
  const [step4Results, setStep4Results] = useState<Record<number, Step4AttemptResult>>({});
  const [step4Feedback, setStep4Feedback] = useState<{ message: string; type: 'correct' | 'tryAgain' } | null>(null);
  const [step5Completed, setStep5Completed] = useState(false);

  const timeoutRefs = useRef<number[]>([]);

  const { awardStep3Answer, awardStep4Answer, resetTelemetry } = usePhonicsTelemetry({
    user,
    activeLessonId,
    lessonAvailable,
    lessonCompleted: step5Completed,
    onToast,
  });

  const clearTimeouts = useCallback(() => {
    timeoutRefs.current.forEach((id) => window.clearTimeout(id));
    timeoutRefs.current = [];
  }, []);

  useEffect(() => () => clearTimeouts(), [clearTimeouts]);

  useEffect(() => {
    if (currentStep !== 4 || step5Completed) return;
    const item = lessonData.step4.items[step4Item];
    if (!item) return;
    const id = window.setTimeout(() => {
      onLearningAction?.(`step4:${item.answer}`, 'listened', { automatic: true });
      play(item.audio, false, undefined, item.answer);
    }, 80);
    return () => window.clearTimeout(id);
  }, [currentStep, step4Item, step5Completed, lessonData.step4.items, onLearningAction, play]);

  const selectStep1Tab = useCallback(
    (idx: number) => {
      onNavigate?.();
      stop();
      setStep1Screen(idx);
      setViewedStep1Tabs((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
    },
    [onNavigate, stop],
  );

  const goBack = useCallback(() => {
    onNavigate?.();
    if (currentStep === 1) {
      if (step1Screen > 0) {
        stop();
        setStep1Screen((value) => value - 1);
      }
      return;
    }
    if (currentStep === 3 && step3Exercise > 0) {
      stop();
      setStep3Exercise((value) => value - 1);
      setStep3Ready(false);
      setStep3Correct(false);
      return;
    }
    if (currentStep === 4 && step4Item > 0) {
      stop();
      const prevIndex = step4Item - 1;
      const prevItem = lessonData.step4.items[prevIndex];
      const prevResult = step4Results[prevIndex];
      setStep4Item(prevIndex);
      setStep4Choice(prevResult?.chosen ?? null);
      setStep4Feedback(
        prevResult
          ? prevResult.correct
            ? { type: 'correct', message: 'Đúng rồi!' }
            : { type: 'tryAgain', message: `Chưa đúng — đáp án đúng là “${prevItem?.answer ?? ''}”.` }
          : null,
      );
      return;
    }
    stop();
    setCurrentStep((value) => value - 1);
  }, [currentStep, lessonData.step4.items, onNavigate, step1Screen, step3Exercise, step4Item, step4Results, stop]);

  const advanceStep4 = useCallback(() => {
    if (!step4Results[step4Item]) return;
    onNavigate?.();
    const totalStep4 = lessonData.step4.items.length;
    if (step4Item < totalStep4 - 1) {
      const nextIndex = step4Item + 1;
      const nextItem = lessonData.step4.items[nextIndex];
      const nextResult = step4Results[nextIndex];
      setStep4Item(nextIndex);
      setStep4Choice(nextResult?.chosen ?? null);
      setStep4Feedback(
        nextResult
          ? nextResult.correct
            ? { type: 'correct', message: 'Đúng rồi!' }
            : { type: 'tryAgain', message: `Chưa đúng — đáp án đúng là “${nextItem?.answer ?? ''}”.` }
          : null,
      );
    } else {
      stop();
      setCurrentStep(5);
      setStep4Feedback(null);
    }
  }, [lessonData.step4.items, onNavigate, step4Item, step4Results, stop]);

  const goNext = useCallback(() => {
    onNavigate?.();
    if (currentStep === 1) {
      if (step1Screen < lessonData.step1.sounds.length) {
        selectStep1Tab(step1Screen + 1);
        return;
      }
      stop();
      setCurrentStep(2);
      return;
    }
    if (currentStep === 3) {
      stop();
      if (step3Exercise < lessonData.step3.items.length - 1) {
        setStep3Exercise((value) => value + 1);
        setStep3Ready(false);
        setStep3Correct(false);
      } else {
        setCurrentStep(4);
      }
      return;
    }
    if (currentStep === 4) {
      stop();
      advanceStep4();
      return;
    }
    if (currentStep < 4) {
      stop();
      setCurrentStep((value) => value + 1);
    }
  }, [
    advanceStep4,
    currentStep,
    onNavigate,
    lessonData.step1.sounds.length,
    lessonData.step3.items.length,
    selectStep1Tab,
    step1Screen,
    step3Exercise,
    stop,
  ]);

  const runBlendingExample = useCallback(
    (exampleIndex: number) => {
      clearTimeouts();
      setStep2Example(exampleIndex);
      setStep2Phase(-1);
      const example = lessonData.step2.examples[exampleIndex];
      if (!example) return;
      onLearningAction?.(`step2:${example.result}`, 'listened', { automatic: false });

      const spelling = example.parts
        ? buildSpelling(example.parts[0], example.result)
        : buildToneSpelling(
            example.base || lessonData.step1.sounds[0]?.readAs || '',
            example.tone || '',
            example.result,
          );

      const { ratios, weights } = computeSegmentOffsets(spelling.segments);
      const lastPhase = spelling.segments.length - 1;
      let syncedByAudio = false;

      setStep2Phase(0);
      play(
        example.audio,
        false,
        () => {
          clearTimeouts();
          setStep2Phase(lastPhase);
        },
        spelling.phrase,
        (currentTime, duration) => {
          if (!syncedByAudio) {
            syncedByAudio = true;
            clearTimeouts();
          }
          const progress = Math.min(1, Math.max(0, currentTime / duration));
          let phase = 0;
          for (let i = ratios.length - 1; i >= 0; i -= 1) {
            if (progress >= ratios[i]) {
              phase = i;
              break;
            }
          }
          setStep2Phase(phase);
        },
      );

      // Dự phòng khi đọc bằng speechSynthesis (không có ontimeupdate): chia thời gian theo trọng số đoạn và tốc độ đọc.
      const rate = toAudioPlaybackRate(getPhonicsSpeed());
      let elapsedMs = 0;
      for (let i = 1; i < spelling.segments.length; i += 1) {
        elapsedMs += Math.round((weights[i - 1] * 110) / rate);
        const nextPhase = i;
        timeoutRefs.current.push(
          window.setTimeout(() => {
            if (!syncedByAudio) {
              setStep2Phase(nextPhase);
            }
          }, elapsedMs),
        );
      }
    },
    [clearTimeouts, lessonData.step1.sounds, lessonData.step2.examples, onLearningAction, play],
  );

  const handleStep3StateChange = useCallback(
    (state: { isReady: boolean; isCorrect: boolean; isAnswered: boolean }) => {
      setStep3Ready(state.isReady);
      setStep3Correct(state.isCorrect);
    },
    [],
  );

  const handleStep3Attempt = useCallback(
    (result: ElkoninAttemptResult) => {
      setStep3Results((current) => {
        if (current[step3Exercise]) return current;
        return { ...current, [step3Exercise]: result };
      });
      if (result.correct) {
        awardStep3Answer(step3Exercise);
      }
    },
    [awardStep3Answer, step3Exercise],
  );

  const selectStep3Exercise = useCallback(
    (index: number) => {
      onNavigate?.();
      setStep3Exercise(index);
      setStep3Ready(false);
      setStep3Correct(false);
      stop();
    },
    [onNavigate, stop],
  );

  const selectStep4Item = useCallback(
    (index: number) => {
      onNavigate?.();
      const item = lessonData.step4.items[index];
      const existing = step4Results[index];
      setStep4Item(index);
      setStep4Choice(existing?.chosen ?? null);
      setStep4Feedback(
        existing
          ? existing.correct
            ? { type: 'correct', message: 'Đúng rồi!' }
            : { type: 'tryAgain', message: `Chưa đúng — đáp án đúng là “${item?.answer ?? ''}”.` }
          : null,
      );
      stop();
    },
    [lessonData.step4.items, onNavigate, step4Results, stop],
  );

  const chooseStep4 = useCallback(
    (option: string) => {
      const item = lessonData.step4.items[step4Item];
      if (!item || step4Results[step4Item]) return;
      onLearningAction?.(`step4:${item.answer}`, 'answer_submitted', { choice: option });
      const correct = option === item.answer;
      setStep4Results((current) => {
        if (current[step4Item]) return current;
        return { ...current, [step4Item]: { chosen: option, correct } };
      });
      setStep4Choice(option);
      if (correct) {
        setStep4Feedback({ type: 'correct', message: 'Đúng rồi!' });
        onToast({
          kind: 'success',
          title: 'Chính xác!',
          message: 'Bạn làm rất tốt, tiếp tục giữ nhịp nhé.',
          xpGained: user ? 5 : undefined,
        });
        play(item.audio, false, undefined, item.answer);
        awardStep4Answer(step4Item);
      } else {
        setStep4Feedback({ type: 'tryAgain', message: `Chưa đúng — đáp án đúng là “${item.answer}”.` });
        onToast({
          kind: 'encouragement',
          title: 'Chưa đúng lần này',
          message: `Đáp án đúng là “${item.answer}”. Mình tiếp tục câu sau nhé!`,
        });
        play(item.audio, true, undefined, item.answer);
      }
    },
    [awardStep4Answer, lessonData.step4.items, onLearningAction, onToast, play, step4Item, step4Results, user],
  );

  useEffect(() => {
    if (currentStep !== 4 || step5Completed || step4Item >= lessonData.step4.items.length) return;
    if (step4Results[step4Item]) return;
    const handleKey = (event: KeyboardEvent) => {
      if (!['1', '2', '3'].includes(event.key)) return;
      const item = lessonData.step4.items[step4Item];
      const option = item?.options[Number(event.key) - 1];
      if (option) chooseStep4(option);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [chooseStep4, currentStep, lessonData.step4.items, step4Item, step4Results, step5Completed]);

  const resetLesson = useCallback(() => {
    clearTimeouts();
    stop();
    resetTelemetry();
    setCurrentStep(1);
    setStep1Screen(0);
    setViewedStep1Tabs([0]);
    setStep2Example(0);
    setStep2Phase(-1);
    setStep3Exercise(0);
    setStep3Ready(false);
    setStep3Correct(false);
    setStep3Results({});
    setStep4Item(0);
    setStep4Choice(null);
    setStep4Results({});
    setStep4Feedback(null);
    setStep5Completed(false);
  }, [clearTimeouts, resetTelemetry, stop]);

  const selectStep = useCallback(
    (step: number) => {
      if (step5Completed || step < 1 || step > 5) return;
      onNavigate?.();
      stop();
      setCurrentStep(step);
    },
    [onNavigate, step5Completed, stop],
  );

  const step3Completed = useMemo(
    () =>
      Object.entries(step3Results)
        .filter(([, result]) => result.correct)
        .map(([idx]) => Number(idx)),
    [step3Results],
  );

  const step4Completed = useMemo(
    () =>
      Object.entries(step4Results)
        .filter(([, result]) => result.correct)
        .map(([idx]) => Number(idx)),
    [step4Results],
  );

  const step3Answered = Boolean(step3Results[step3Exercise]);
  const step4CurrentResult = step4Results[step4Item];
  const step4Answered = Boolean(step4CurrentResult);

  const correctCount = useMemo(() => {
    const s3 = Object.values(step3Results).filter((r) => r.correct).length;
    const s4 = Object.values(step4Results).filter((r) => r.correct).length;
    return s3 + s4;
  }, [step3Results, step4Results]);

  const totalQuestions = lessonData.step3.items.length + lessonData.step4.items.length;
  const earnedStars = useMemo(
    () => calculateLessonStars(correctCount, totalQuestions),
    [correctCount, totalQuestions],
  );

  const clearStep4Feedback = useCallback(() => setStep4Feedback(null), []);
  const finishStep5 = useCallback(() => setStep5Completed(true), []);

  const restoreProgress = useCallback(
    (progress: {
      currentStep: number;
      currentItemId: string | null;
      completed: boolean;
      correctItemIds: string[];
      viewedItemIds: string[];
    }) => {
      stop();
      setCurrentStep(progress.currentStep);
      setStep5Completed(progress.completed);
      setViewedStep1Tabs(
        lessonData.step1.sounds.flatMap((sound, index) =>
          progress.viewedItemIds.includes(`step1:sound:${sound.symbol}`) ? [index] : [],
        ),
      );
      const soundIndex = lessonData.step1.sounds.findIndex((s) => `step1:sound:${s.symbol}` === progress.currentItemId);
      if (soundIndex >= 0) setStep1Screen(soundIndex);
      else if (progress.currentItemId?.startsWith('step1:tone:')) setStep1Screen(lessonData.step1.sounds.length);
      const exampleIndex = lessonData.step2.examples.findIndex((item) => `step2:${item.result}` === progress.currentItemId);
      if (exampleIndex >= 0) setStep2Example(exampleIndex);

      const restoredStep3: Record<number, ElkoninAttemptResult> = {};
      lessonData.step3.items.forEach((item, index) => {
        if (progress.correctItemIds.includes(`step3:${item.word}`)) {
          restoredStep3[index] = {
            firstLetter: item.consonant,
            secondLetter: item.vowel,
            tone: item.tone,
            toneSlot: item.tone ? 1 : null,
            correct: true,
          };
        }
      });
      setStep3Results(restoredStep3);
      const blendIndex = lessonData.step3.items.findIndex((item) => `step3:${item.word}` === progress.currentItemId);
      if (blendIndex >= 0) setStep3Exercise(blendIndex);

      const restoredStep4: Record<number, Step4AttemptResult> = {};
      lessonData.step4.items.forEach((item, index) => {
        if (progress.correctItemIds.includes(`step4:${item.answer}`)) {
          restoredStep4[index] = { chosen: item.answer, correct: true };
        }
      });
      setStep4Results(restoredStep4);
      const quizIndex = lessonData.step4.items.findIndex((item) => `step4:${item.answer}` === progress.currentItemId);
      if (quizIndex >= 0) {
        setStep4Item(quizIndex);
        if (restoredStep4[quizIndex]) setStep4Choice(restoredStep4[quizIndex].chosen);
      }
    },
    [lessonData.step1.sounds, lessonData.step2.examples, lessonData.step3.items, lessonData.step4.items, stop],
  );

  return {
    currentStep,
    selectStep,
    step1Screen,
    viewedStep1Tabs,
    selectStep1Tab,
    strokeFontStyle,
    setStrokeFontStyle,
    step2Example,
    step2Phase,
    runBlendingExample,
    step3Exercise,
    step3Ready,
    step3Correct,
    step3Answered,
    step3Results,
    step3Completed,
    handleStep3StateChange,
    handleStep3Attempt,
    selectStep3Exercise,
    step4Item,
    step4Choice,
    step4Results,
    step4CurrentResult,
    step4Answered,
    step4Completed,
    step4Feedback,
    clearStep4Feedback,
    selectStep4Item,
    correctCount,
    totalQuestions,
    earnedStars,
    chooseStep4,
    advanceStep4,
    goBack,
    goNext,
    resetLesson,
    step5Completed,
    finishStep5,
    restoreProgress,
  };
}
