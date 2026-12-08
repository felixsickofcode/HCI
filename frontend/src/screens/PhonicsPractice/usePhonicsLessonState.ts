import { useCallback, useEffect, useRef, useState } from 'react';
import type { GlyphFontStyle } from '../../data/phonics/glyphData';
import type { AuthUser } from '../../lib/api';
import type { Bai01Lesson } from '../../types/phonics';
import { usePhonicsTelemetry, type PhonicsToast } from './usePhonicsTelemetry';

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
 * Quản lý toàn bộ trạng thái 4 bước, tuỳ chỉnh nét viết và phím tắt cho trang luyện âm.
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
  const [step3Completed, setStep3Completed] = useState<number[]>([]);

  const [step4Item, setStep4Item] = useState(0);
  const [step4Choice, setStep4Choice] = useState<string | null>(null);
  const [step4Dimmed, setStep4Dimmed] = useState<string[]>([]);
  const [step4Feedback, setStep4Feedback] = useState<{ message: string; type: 'correct' | 'tryAgain' } | null>(null);

  const timeoutRefs = useRef<number[]>([]);

  const { awardStep3Answer, awardStep4Answer, resetTelemetry } = usePhonicsTelemetry({
    user,
    activeLessonId,
    lessonAvailable,
    currentStep,
    step4Item,
    onToast,
  });

  const clearTimeouts = useCallback(() => {
    timeoutRefs.current.forEach((id) => window.clearTimeout(id));
    timeoutRefs.current = [];
  }, []);

  useEffect(() => () => clearTimeouts(), [clearTimeouts]);

  useEffect(() => {
    if (currentStep !== 4) return;
    const item = lessonData.step4.items[step4Item];
    if (!item) return;
    const id = window.setTimeout(() => play(item.audio, false, undefined, item.answer), 80);
    return () => window.clearTimeout(id);
  }, [currentStep, step4Item, lessonData.step4.items, play]);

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
    const totalStep4 = lessonData.step4.items.length;
    if (step4Item < totalStep4 - 1) {
      setStep4Item((value) => value + 1);
      setStep4Choice(null);
      setStep4Dimmed([]);
      setStep4Feedback(null);
    } else {
      setStep4Item(totalStep4);
      setStep4Feedback(null);
    }
  }, [lessonData.step4.items.length, step4Item]);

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
        const phrase = `${baseText}, dấu ${example.tone}, ${example.result}.`;
        setStep2Phase(1);
        play(example.audio, false, undefined, phrase);
        timeoutRefs.current.push(window.setTimeout(() => setStep2Phase(2), 700));
      }
    },
    [clearTimeouts, lessonData.step1.sounds, lessonData.step2.examples, play],
  );

  const handleStep3StateChange = useCallback(
    (state: { isReady: boolean; isCorrect: boolean }) => {
      setStep3Ready(state.isReady);
      setStep3Correct(state.isCorrect);
      if (state.isCorrect) {
        setStep3Completed((current) =>
          current.includes(step3Exercise) ? current : [...current, step3Exercise],
        );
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
      if (!item || step4Choice === item.answer) return;
      if (option === item.answer) {
        setStep4Choice(option);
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
        setStep4Choice(null);
        setStep4Dimmed((current) => (current.includes(option) ? current : [...current, option]));
        setStep4Feedback({ type: 'tryAgain', message: 'Chưa đúng, mình nghe lại nhé.' });
        onToast({
          kind: 'encouragement',
          title: 'Chưa đúng lần này',
          message: 'Không sao, mình thử lại nhé. Bạn đang tiến bộ từng chút một!',
        });
        play(item.audio, true, undefined, item.answer);
      }
    },
    [awardStep4Answer, lessonData.step4.items, onToast, play, step4Choice, step4Item, user],
  );

  useEffect(() => {
    if (currentStep !== 4 || step4Item >= lessonData.step4.items.length) return;
    const handleKey = (event: KeyboardEvent) => {
      if (!['1', '2', '3'].includes(event.key)) return;
      if (step4Feedback?.type === 'correct') return;
      const item = lessonData.step4.items[step4Item];
      const option = item?.options[Number(event.key) - 1];
      if (option) chooseStep4(option);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [chooseStep4, currentStep, lessonData.step4.items, step4Feedback?.type, step4Item]);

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
    setStep3Completed([]);
    setStep4Item(0);
    setStep4Choice(null);
    setStep4Dimmed([]);
    setStep4Feedback(null);
  }, [clearTimeouts, resetTelemetry, stop]);

  const selectStep = useCallback(
    (step: number) => {
      stop();
      setCurrentStep(step);
    },
    [stop],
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
    step3Completed,
    handleStep3StateChange,
    selectStep3Exercise,
    step4Item,
    step4Choice,
    step4Dimmed,
    step4Feedback,
    chooseStep4,
    advanceStep4,
    goBack,
    goNext,
    resetLesson,
  };
}
