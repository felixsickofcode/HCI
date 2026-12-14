import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ElkoninAttemptResult } from '../../components/phonics/ElkoninExercise';
import { calculateLessonStars } from '../../data/lessons/phonicsWorlds';
import type { GlyphFontStyle } from '../../data/phonics/glyphData';
import type { AuthUser } from '../../lib/api';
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
  play: (url: string, slow?: boolean, onEnded?: () => void, text?: string) => void;
  stop: () => void;
  onToast: (toast: PhonicsToast) => void;
}

/**
 * Quản lý toàn bộ trạng thái 4 bước, kết quả trả lời một lần (không retry) và tính sao cho bài học.
 */
export function usePhonicsLessonState({
  lessonData,
  user,
  activeLessonId,
  lessonAvailable,
  play,
  stop,
  onToast,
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
  const [lessonCompleted, setLessonCompleted] = useState(false);

  const timeoutRefs = useRef<number[]>([]);

  const { awardStep3Answer, awardStep4Answer, resetTelemetry } = usePhonicsTelemetry({
    user,
    activeLessonId,
    lessonAvailable,
    lessonCompleted,
    onToast,
  });

  const clearTimeouts = useCallback(() => {
    timeoutRefs.current.forEach((id) => window.clearTimeout(id));
    timeoutRefs.current = [];
  }, []);

  useEffect(() => () => clearTimeouts(), [clearTimeouts]);

  useEffect(() => {
    if (currentStep !== 4 || lessonCompleted) return;
    const item = lessonData.step4.items[step4Item];
    if (!item) return;
    const id = window.setTimeout(() => play(item.audio, false, undefined, item.answer), 80);
    return () => window.clearTimeout(id);
  }, [currentStep, lessonCompleted, step4Item, lessonData.step4.items, play]);

  const selectStep1Tab = useCallback(
    (idx: number) => {
      stop();
      setStep1Screen(idx);
      setViewedStep1Tabs((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
    },
    [stop],
  );

  const goBack = useCallback(() => {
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
    stop();
    setCurrentStep((value) => value - 1);
  }, [currentStep, step1Screen, step3Exercise, stop]);

  const advanceStep4 = useCallback(() => {
    if (!step4Results[step4Item]) return;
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
      setLessonCompleted(true);
      setStep4Feedback(null);
    }
  }, [lessonData.step4.items, step4Item, step4Results]);

  const goNext = useCallback(() => {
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
    lessonData.step1.sounds.length,
    lessonData.step3.items.length,
    selectStep1Tab,
    step1Screen,
    step3Exercise,
    stop,
  ]);

  // Phím tắt Enter để qua âm kế tiếp khi ở Bước 1.
  useEffect(() => {
    if (currentStep !== 1) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter') return;
      const target = event.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.closest('button')) return;
      goNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentStep, goNext]);

  const runBlendingExample = useCallback(
    (exampleIndex: number) => {
      clearTimeouts();
      setStep2Example(exampleIndex);
      setStep2Phase(-1);
      const example = lessonData.step2.examples[exampleIndex];
      if (!example) return;
      if (example.parts) {
        const [first, second] = example.parts;
        const firstSound = lessonData.step1.sounds.find((sound) => sound.symbol === first);
        const secondSound = lessonData.step1.sounds.find((sound) => sound.symbol === second);
        const phrase = `${firstSound?.readAs || first}, ${secondSound?.readAs || second}, ${example.result}.`;
        setStep2Phase(0);
        play(example.audio, false, undefined, phrase);
        timeoutRefs.current.push(window.setTimeout(() => setStep2Phase(1), 550));
        timeoutRefs.current.push(window.setTimeout(() => setStep2Phase(2), 1100));
      } else {
        const baseSound = lessonData.step1.sounds[0];
        const baseText = example.base || baseSound?.readAs || '';
        const phrase = `${baseText} ${example.tone} ${example.result}.`;
        setStep2Phase(1);
        play(example.audio, false, undefined, phrase);
        timeoutRefs.current.push(window.setTimeout(() => setStep2Phase(2), 700));
      }
    },
    [clearTimeouts, lessonData.step1.sounds, lessonData.step2.examples, play],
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
      setStep3Exercise(index);
      setStep3Ready(false);
      setStep3Correct(false);
      stop();
    },
    [stop],
  );

  const chooseStep4 = useCallback(
    (option: string) => {
      const item = lessonData.step4.items[step4Item];
      if (!item || step4Results[step4Item]) return;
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
    [awardStep4Answer, lessonData.step4.items, onToast, play, step4Item, step4Results, user],
  );

  useEffect(() => {
    if (currentStep !== 4 || lessonCompleted || step4Item >= lessonData.step4.items.length) return;
    if (step4Results[step4Item]) return;
    const handleKey = (event: KeyboardEvent) => {
      if (!['1', '2', '3'].includes(event.key)) return;
      const item = lessonData.step4.items[step4Item];
      const option = item?.options[Number(event.key) - 1];
      if (option) chooseStep4(option);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [chooseStep4, currentStep, lessonCompleted, lessonData.step4.items, step4Item, step4Results]);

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
    setLessonCompleted(false);
  }, [clearTimeouts, resetTelemetry, stop]);

  const selectStep = useCallback(
    (step: number) => {
      stop();
      setCurrentStep(step);
    },
    [stop],
  );

  const step3Completed = useMemo(
    () =>
      Object.entries(step3Results)
        .filter(([, result]) => result.correct)
        .map(([idx]) => Number(idx)),
    [step3Results],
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
    step4Feedback,
    lessonCompleted,
    correctCount,
    totalQuestions,
    earnedStars,
    chooseStep4,
    advanceStep4,
    goBack,
    goNext,
    resetLesson,
  };
}
