import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppSidebar } from '../../components/layout';
import { Button, FeedbackBanner } from '../../components/common';
import type { ToastKind } from '../../components/common/ToastNotice';
import {
  AudioButton,
  LetterDisplay,
  LessonStepper,
  StrokeGuide,
  Step1SubNav,
  StrokeCustomizerModal,
  ToneCardsDisplay,
  GuidedBlendingGrid,
  ElkoninExercise,
} from '../../components/phonics';
import type { GlyphFontStyle } from '../../data/phonics/glyphData';
import { bai01Lesson, phonicsLessonsById } from '../../data/lessons/lessonCatalog';
import { preloadPhonicsSpeech, usePhonicsAudio } from '../../hooks/usePhonicsAudio';
import { useStudyTimer } from '../../hooks/useStudyTimer';
import { isAchievementNotificationsEnabled } from '../../data/achievements';
import { recordLearningEvent } from '../../lib/api';
import { AuthContext } from '../../context/auth-context';
import { DEFAULT_STROKE_COLOR, LESSON_FONT_CLASS } from '../../types/phonics';

// Khi một bảng hoặc ngăn kéo đóng lại, trả focus về nút đã mở nó (docs/design/DESIGN.md).
const useReturnFocus = (isOpen: boolean, triggerRef: React.RefObject<HTMLButtonElement | null>) => {
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      return;
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
  }, [isOpen, triggerRef]);
};

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

const STEP_TITLES = [
  'Học đa giác quan',
  'Xem và nghe cách ghép',
  'Nghe và tự ghép',
  'Tự đọc',
];

export const PhonicsPracticeView: React.FC = () => {
  const navigate = useNavigate();
  const { lessonId } = useParams<{ lessonId?: string }>();
  const user = React.useContext(AuthContext)?.user ?? null;
  const activeLessonId = lessonId || 'bai-01';
  const activeLesson = phonicsLessonsById[activeLessonId] ?? bai01Lesson;
  const lessonAvailable = !lessonId || Boolean(phonicsLessonsById[lessonId]);
  const [currentStep, setCurrentStep] = useState(1);
  const [step1Screen, setStep1Screen] = useState(0);
  const [viewedStep1Tabs, setViewedStep1Tabs] = useState<number[]>([0]);
  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);
  const [strokeColor, setStrokeColor] = useState<string>(DEFAULT_STROKE_COLOR);
  const [strokeSpeed, setStrokeSpeed] = useState(1.0);
  const [strokeWidth, setStrokeWidth] = useState(14);
  const [strokeFontStyle, setStrokeFontStyle] = useState<GlyphFontStyle>('sans');
  const [step2Example, setStep2Example] = useState(0);
  const [step2Phase, setStep2Phase] = useState(-1);
  const [step3Exercise, setStep3Exercise] = useState(0);
  const [step3Ready, setStep3Ready] = useState(false);
  const [step3CheckedExercises, setStep3CheckedExercises] = useState<number[]>([]);
  const [step3Correct, setStep3Correct] = useState(false);
  const [step3Completed, setStep3Completed] = useState<number[]>([]);
  const step3ExerciseRef = useRef<import('../../components/phonics/ElkoninExercise').ElkoninExerciseHandle>(null);
  const [step4Item, setStep4Item] = useState(0);
  const [step4Choice, setStep4Choice] = useState<string | null>(null);
  const [step4Dimmed, setStep4Dimmed] = useState<string[]>([]);
  const [step4Feedback, setStep4Feedback] = useState<{ message: string; type: 'correct' | 'tryAgain' } | null>(null);
  const [step4AwardedItems, setStep4AwardedItems] = useState<number[]>([]);
  const showToast = (detail: { kind: ToastKind; title: string; message: string; xpGained?: number }) => {
    window.dispatchEvent(new CustomEvent('gamification-toast', { detail }));
  };
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const timeoutRefs = useRef<number[]>([]);
  const awardedStep3Ref = useRef<Set<number>>(new Set());
  const completedRef = useRef(false);
  const customizerButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);

  useReturnFocus(isCustomizerOpen, customizerButtonRef);
  useReturnFocus(mobileSidebarOpen, mobileMenuButtonRef);

  const { isPlaying, activeUrl, playAudio, stop, lastNotification, clearNotification } = usePhonicsAudio();

  const clearTimeouts = useCallback(() => {
    timeoutRefs.current.forEach((id) => window.clearTimeout(id));
    timeoutRefs.current = [];
  }, []);

  const handleStep3StateChange = useCallback((state: { isReady: boolean; isCorrect: boolean }) => {
    setStep3Ready(state.isReady);
    setStep3Correct(state.isCorrect);
    if (state.isCorrect) {
      setStep3Completed((current) =>
        current.includes(step3Exercise) ? current : [...current, step3Exercise],
      );
      if (user && !awardedStep3Ref.current.has(step3Exercise)) {
        awardedStep3Ref.current.add(step3Exercise);
        void recordLearningEvent({ eventKey: `correct:${activeLessonId}:step3:${step3Exercise}`, eventType: 'correct_answer', lessonId: activeLessonId })
          .then((result) => {
            if (result.accepted && result.awardedXp > 0) {
              showToast({ kind: 'success', title: 'Đúng rồi!', message: 'Bạn ghép âm rất chính xác.', xpGained: result.awardedXp });
            }
          })
          .catch(() => undefined);
      }
    }
  }, [activeLessonId, step3Exercise, user]);

  const play = useCallback((url: string, slow = false, onEnded?: () => void, text?: string) => {
    clearNotification();
    playAudio(url, { slow, text, onEnded });
  }, [clearNotification, playAudio]);

  const resetLesson = useCallback(() => {
    clearTimeouts();
    stop();
    setCurrentStep(1);
    setStep1Screen(0);
    setViewedStep1Tabs([0]);
    setIsCustomizerOpen(false);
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
    window.dispatchEvent(new Event('gamification-toast-fast-close'));
  }, [clearTimeouts, stop]);

  useEffect(() => () => clearTimeouts(), [clearTimeouts]);

  useEffect(() => {
    window.dispatchEvent(new Event('gamification-toast-fast-close'));
    return () => {
      window.dispatchEvent(new Event('gamification-toast-fast-close'));
    };
  }, [activeLessonId, currentStep, step3Exercise, step4Item]);

  useStudyTimer(Boolean(user && lessonAvailable), activeLessonId);

  useEffect(() => {
    if (!user || !lessonAvailable) return;
    if (currentStep === 1) {
      preloadPhonicsSpeech([
        ...activeLesson.step1.sounds.map((s) => s.readAs),
        ...activeLesson.step1.tones.map((t) => t.example),
      ]);
    } else if (currentStep === 2) {
      preloadPhonicsSpeech(activeLesson.step2.examples.map((e) => e.result));
    } else if (currentStep === 3) {
      preloadPhonicsSpeech(activeLesson.step3.items.map((i) => i.word));
    } else if (currentStep === 4) {
      preloadPhonicsSpeech(activeLesson.step4.items.map((i) => i.answer));
    }
  }, [activeLesson, currentStep, lessonAvailable, user]);

  useEffect(() => {
    if (currentStep !== 4) return;
    const item = activeLesson.step4.items[step4Item];
    if (!item) return;
    const id = window.setTimeout(() => play(item.audio, false, undefined, item.answer), 80);
    return () => window.clearTimeout(id);
  }, [currentStep, step4Item, play]);

  const goBack = () => {
    if (currentStep === 1) {
      if (step1Screen > 0) setStep1Screen((value) => value - 1);
      return;
    }
    stop();
    setCurrentStep((value) => value - 1);
  };

  const goNext = () => {
    if (currentStep === 1) {
      if (step1Screen < 4) {
        stop();
        const nextScreen = step1Screen + 1;
        setStep1Screen(nextScreen);
        setViewedStep1Tabs((prev) => (prev.includes(nextScreen) ? prev : [...prev, nextScreen]));
        return;
      }
      stop();
      setCurrentStep(2);
      return;
    }
    if (currentStep < 4) {
      stop();
      setCurrentStep((value) => value + 1);
    }
  };

  // Shortcut: Enter để qua âm kế tiếp khi ở Bước 1
  useEffect(() => {
    if (currentStep !== 1) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        const target = e.target as HTMLElement;
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.closest('button')) return;
        goNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const runBlendingExample = (exampleIndex: number) => {
    clearTimeouts();
    setStep2Example(exampleIndex);
    setStep2Phase(-1);
    const example = activeLesson.step2.examples[exampleIndex];
    if (!example) return;
    if (example.parts) {
      const first = example.parts[0];
      const second = example.parts[1];
      const firstSound = activeLesson.step1.sounds.find((sound) => sound.symbol === first);
      const secondSound = activeLesson.step1.sounds.find((sound) => sound.symbol === second);
      setStep2Phase(0);
      play(firstSound?.audio.normal || '', false, undefined, firstSound?.readAs || first);
      timeoutRefs.current.push(window.setTimeout(() => {
        setStep2Phase(1);
        play(secondSound?.audio.normal || '', false, undefined, secondSound?.readAs || second);
      }, 900));
      timeoutRefs.current.push(window.setTimeout(() => {
        setStep2Phase(2);
        play(example.audio, false, undefined, example.result);
      }, 1800));
    } else {
      setStep2Phase(1);
      const baseSound = activeLesson.step1.sounds[0];
      play(baseSound?.audio.normal || '', false, undefined, example.base || baseSound?.readAs || '');
      timeoutRefs.current.push(window.setTimeout(() => {
        setStep2Phase(2);
        play(example.audio, false, undefined, example.result);
      }, 900));
    }
  };

  const chooseStep4 = useCallback((option: string) => {
    if (step4Choice === activeLesson.step4.items[step4Item].answer) return;
    const item = activeLesson.step4.items[step4Item];
    if (option === item.answer) {
      setStep4Choice(option);
      setStep4Feedback(null);
      showToast({ kind: 'success', title: 'Chính xác!', message: 'Bạn làm rất tốt, tiếp tục giữ nhịp nhé.' });
      play(item.audio, false, undefined, item.answer);
    } else {
      setStep4Choice(null);
      setStep4Dimmed((current) => current.includes(option) ? current : [...current, option]);
      setStep4Feedback({ type: 'tryAgain', message: 'Chưa đúng, mình nghe lại nhé.' });
      showToast({ kind: 'encouragement', title: 'Chưa đúng lần này', message: 'Không sao, mình thử lại nhé. Bạn đang tiến bộ từng chút một!' });
      play(item.audio, true, undefined, item.answer);
    }
  }, [play, step4Choice, step4Item, user]);

  const awardStep4Answer = useCallback((itemIndex: number) => {
    if (!user || step4AwardedItems.includes(itemIndex)) return;
    setStep4AwardedItems((items) => items.includes(itemIndex) ? items : [...items, itemIndex]);
    void recordLearningEvent({ eventKey: `correct:${activeLessonId}:step4:${itemIndex}`, eventType: 'correct_answer', lessonId: activeLessonId })
      .then((result) => {
        if (result.accepted && result.awardedXp > 0) {
          showToast({ kind: 'success', title: 'Chính xác!', message: 'Bạn làm rất tốt, tiếp tục giữ nhịp nhé.', xpGained: result.awardedXp });
        }
      })
      .catch(() => undefined);
  }, [activeLessonId, step4AwardedItems, user]);

  useEffect(() => {
    if (currentStep !== 4 || step4Item !== 4 || completedRef.current || !user) return;
    completedRef.current = true;
    void recordLearningEvent({ eventKey: `lesson:${activeLessonId}:completed`, eventType: 'lesson_completed', lessonId: activeLessonId })
      .then((result) => {
        if (!result.accepted) return;
        if (result.awardedXp > 50) {
          if (isAchievementNotificationsEnabled()) {
            try {
              localStorage.setItem('lexiease:nav-dot:achievement', '1');
              window.dispatchEvent(new Event('lexiease:nav-badges-changed'));
            } catch {
              // ignore storage errors
            }
          }
          showToast({ kind: 'achievement', title: 'Huy hiệu mới được mở khóa!', message: `Hoàn thành bài học và nhận tổng ${result.awardedXp} XP.`, xpGained: result.awardedXp });
        } else {
          showToast({ kind: 'success', title: 'Hoàn thành bài học!', message: `Bạn nhận được ${result.awardedXp} XP. Tự hào về nỗ lực của mình nhé!`, xpGained: result.awardedXp });
        }
      })
      .catch(() => undefined);
  }, [activeLessonId, currentStep, step4Item, user]);

  useEffect(() => {
    if (currentStep !== 4) return;
    const handleKey = (event: KeyboardEvent) => {
      if (!['1', '2', '3'].includes(event.key)) return;
      const item = activeLesson.step4.items[step4Item];
      if (!item || step4Choice === item.answer) return;
      const option = item.options[Number(event.key) - 1];
      chooseStep4(option);
      if (option === item.answer) awardStep4Answer(step4Item);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeLessonId, awardStep4Answer, chooseStep4, currentStep, step4Feedback?.type, step4Item, user]);

  if (!lessonAvailable) {
    return (
      <div className="min-h-screen flex text-on-surface">
        <AppSidebar
          currentScreen="multisensory"
          isCollapsed={leftSidebarCollapsed}
          onToggleCollapse={() => setLeftSidebarCollapsed((value) => !value)}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          activeLessonId={lessonId}
          onSelectLesson={(id) => {
            resetLesson();
            navigate(`/phonics/${id}`);
          }}
        />
        <main className="flex-1 flex items-center justify-center p-8">
          <div role="status" className="rounded-panel border border-outline-variant bg-surface-container-lowest px-8 py-6 text-center animate-ui-enter">
            <p className="font-label text-xl font-strong text-on-surface">Bài này sắp có</p>
            <Button variant="primary-solid" size="lg" onClick={() => navigate('/phonics/bai-01')} className="mt-4">
              Mở Bài 01
            </Button>
          </div>
        </main>
      </div>
    );
  }

  const stepBackDisabled = currentStep === 1 && step1Screen === 0;

  return (
    <div className="min-h-screen xl:h-screen flex text-on-surface xl:overflow-hidden">
      <AppSidebar
        currentScreen="multisensory"
        isCollapsed={leftSidebarCollapsed}
        onToggleCollapse={() => setLeftSidebarCollapsed((value) => !value)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        activeLessonId={activeLessonId}
        onSelectLesson={(id) => {
          resetLesson();
          navigate(`/phonics/${id}`);
        }}
      />

      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-4 flex flex-col gap-1 xl:h-full xl:overflow-hidden justify-between">
        <div className="w-full max-w-6xl mx-auto shrink-0">
          <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Button
                ref={mobileMenuButtonRef}
                variant="icon"
                icon="menu"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Mở danh sách bài học"
                className="lg:hidden"
              />
              <h1 className="font-headline text-4xl font-bold tracking-display text-on-surface leading-tight">Bài 01 – Âm và chữ</h1>
              <span className="px-3 py-1 rounded-control bg-surface-container-high text-on-surface-variant text-sm font-label font-emphasis flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">schedule</span>
                Khoảng 40 phút
              </span>
            </div>
            <span className="text-sm font-label text-on-surface-variant font-emphasis">
              Tiến độ: {currentStep}/4 bước
            </span>
          </header>

          <LessonStepper
            currentStep={currentStep}
            totalSteps={4}
            stepTitles={STEP_TITLES}
            onStepClick={(step) => {
              stop();
              setCurrentStep(step);
            }}
          />

          {currentStep === 1 && (
            <Step1SubNav
              sounds={activeLesson.step1.sounds}
              activeIndex={step1Screen}
              viewedTabs={viewedStep1Tabs}
              onSelectTab={(idx) => {
                stop();
                setStep1Screen(idx);
                setViewedStep1Tabs((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
              }}
            />
          )}
          {currentStep === 3 && (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-1.5 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-label font-strong text-on-surface-variant mr-1">Bài tập thực hành:</span>
                {activeLesson.step3.items.map((item, index) => (
                  <button
                    key={item.word}
                    type="button"
                    onClick={() => {
                      setStep3Exercise(index);
                      setStep3Ready(false);
                      setStep3Correct(false);
                      stop();
                    }}
                    aria-label={`Bài tập ${index + 1}${step3Completed.includes(index) ? ', đã đúng' : ''}${index === step3Exercise ? ', đang chọn' : ''}`}
                    aria-current={index === step3Exercise ? 'step' : undefined}
                    className={`min-w-[44px] h-11 rounded-card font-label text-base font-strong flex items-center justify-center transition-ui active:scale-press ${FOCUS_RING} ${
                      index === step3Exercise
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-dim hover:text-on-surface'
                    }`}
                  >
                    {step3Completed.includes(index) ? (
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">check</span>
                    ) : (
                      index + 1
                    )}
                  </button>
                ))}
              </div>
              <p className="flex items-center gap-2 text-sm font-label text-on-surface-variant">
                <span className="material-symbols-outlined text-[20px] text-tertiary" aria-hidden="true">hearing</span>
                <span>Nghe kỹ âm mẫu, kéo hoặc bấm chọn âm tương ứng</span>
              </p>
            </div>
          )}
        </div>

        {(lastNotification || step4Feedback) && (
          <div className="w-full max-w-6xl mx-auto my-1 flex justify-center shrink-0 animate-ui-enter">
            {lastNotification ? (
              <FeedbackBanner type="hint" message={lastNotification} />
            ) : step4Feedback ? (
              <FeedbackBanner type={step4Feedback.type} message={step4Feedback.message} />
            ) : null}
          </div>
        )}

        <section className="w-full max-w-6xl mx-auto flex-1 min-h-0 my-1 xl:overflow-hidden">
          {currentStep === 1 && step1Screen < 4 && (() => {
            const sound = activeLesson.step1.sounds[step1Screen];
            return (
              <div className="xl:h-full flex flex-col xl:flex-row gap-5 items-stretch min-h-0">
                {/* CỘT TRÁI: 2/3 CHIỀU RỘNG (Trực quan hoá âm chữ và nút Phát lại duy nhất) */}
                {/* key theo âm: đổi âm thì khối chữ hiện lại bằng fade, không nhảy giật. */}
                <div key={sound.symbol} className="w-full xl:w-2/3 xl:h-full animate-ui-fade">
                  <StrokeGuide
                    symbol={sound.symbol}
                    soundType={sound.type}
                    fontStyle={strokeFontStyle}
                    strokeColor={strokeColor}
                    strokeWidth={strokeWidth}
                    speed={strokeSpeed}
                    onPlaySound={() => play(sound.audio.normal, false, undefined, sound.readAs)}
                  />
                </div>

                {/* CỘT PHẢI: 1/3 CHIỀU RỘNG (Khối hướng dẫn & Tuỳ chỉnh nét) */}
                <div className="w-full xl:w-1/3 xl:h-full min-h-0 flex flex-col md:flex-row xl:flex-col gap-3 justify-between xl:overflow-y-auto">
                  {/* Khối hướng dẫn giác quan trên */}
                  <div className="bg-surface-container-lowest p-4 rounded-card border border-outline-variant shrink-0 md:flex-1 xl:flex-none">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-card bg-tertiary-fixed text-on-tertiary-fixed flex items-center justify-center shrink-0" aria-hidden="true">
                        <span className="material-symbols-outlined text-[22px]">pan_tool_alt</span>
                      </div>
                      <div className="space-y-2">
                        <p className="font-label text-base font-strong text-on-surface leading-relaxed">
                          Bạn hãy vừa viết theo bằng tay, vừa đọc to âm{' '}
                          <span key={sound.readAs} className={`rounded px-1 bg-tertiary-fixed text-on-tertiary-fixed font-bold text-lg animate-ui-fade ${LESSON_FONT_CLASS}`}>“{sound.readAs}”</span> nhé.
                        </p>
                        <p className="font-label text-sm text-on-surface-variant leading-relaxed flex items-start gap-1.5">
                          <span className="material-symbols-outlined text-[20px] text-tertiary shrink-0" aria-hidden="true">hearing</span>
                          <span>Ghi nhớ vận động cơ tay kết hợp phản xạ thanh quản</span>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Khối tuỳ chỉnh nét dưới: khi mở là modal/panel, khi đóng là nút mở */}
                  {isCustomizerOpen ? (
                    <StrokeCustomizerModal
                      isOpen={isCustomizerOpen}
                      onClose={() => setIsCustomizerOpen(false)}
                      strokeColor={strokeColor}
                      onChangeColor={setStrokeColor}
                      speed={strokeSpeed}
                      onChangeSpeed={setStrokeSpeed}
                      strokeWidth={strokeWidth}
                      onChangeStrokeWidth={setStrokeWidth}
                      fontStyle={strokeFontStyle}
                      onChangeFontStyle={setStrokeFontStyle}
                    />
                  ) : (
                    <div className="flex-1 bg-surface-container-lowest p-5 rounded-card border border-outline-variant flex flex-col justify-between gap-4 animate-ui-fade">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-card bg-primary-fixed flex items-center justify-center text-primary shrink-0" aria-hidden="true">
                          <span className="material-symbols-outlined text-[22px]">palette</span>
                        </div>
                        <div>
                          <h3 className="font-label font-strong text-xl text-on-surface leading-snug">Tuỳ chỉnh nét</h3>
                          <p className="mt-1 font-label text-base text-on-surface-variant leading-relaxed">
                            Chọn màu nét (5 sắc xanh), chỉnh tốc độ, độ dày nét và 4 kiểu font hiển thị.
                          </p>
                          <p className="mt-2 font-label text-sm text-on-surface-variant">
                            Phông hiện tại: <span className="font-strong text-primary">Lexend</span>
                          </p>
                        </div>
                      </div>
                      <Button
                        ref={customizerButtonRef}
                        variant="secondary"
                        size="lg"
                        icon="tune"
                        iconPosition="left"
                        onClick={() => setIsCustomizerOpen(true)}
                        className="w-full text-primary"
                      >
                        Mở bảng tuỳ chỉnh nét
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {currentStep === 1 && step1Screen === 4 && (
            <div className="xl:h-full bg-surface-container-lowest rounded-card border border-outline-variant xl:overflow-y-auto animate-ui-fade">
              <ToneCardsDisplay
                tones={activeLesson.step1.tones}
                onPlayTone={(url) => {
                  const matchedTone = activeLesson.step1.tones.find((t) => t.audio === url);
                  play(url, false, undefined, matchedTone?.example);
                }}
                isPlaying={isPlaying}
                activeUrl={activeUrl}
              />
            </div>
          )}

          {currentStep === 2 && (() => {
            return (
              <GuidedBlendingGrid
                examples={activeLesson.step2.examples}
                activeExample={step2Phase >= 0 ? step2Example : null}
                activePhase={step2Phase}
                activeUrl={activeUrl}
                onPlayExample={runBlendingExample}
              />
            );
          })()}

          {currentStep === 3 && (
            <ElkoninExercise
              key={`step3-${step3Exercise}`}
              ref={step3ExerciseRef}
              item={activeLesson.step3.items[step3Exercise]}
              exerciseIndex={step3Exercise}
              onReplay={(audio) => play(audio, false, undefined, activeLesson.step3.items[step3Exercise]?.word)}
              onStateChange={handleStep3StateChange}
              onAnswerFeedback={(correct) => {
                if (correct) {
                  if (step3CheckedExercises.includes(step3Exercise)) return;
                  setStep3CheckedExercises((prev) => [...prev, step3Exercise]);
                  showToast({ kind: 'success', title: 'Đúng rồi!', message: 'Bạn ghép âm rất chính xác.' });
                } else {
                  showToast({ kind: 'encouragement', title: 'Chưa khớp lần này', message: 'Cứ bình tĩnh nghe lại âm mẫu rồi thử tiếp nhé.' });
                }
              }}
            />
          )}

          {currentStep === 4 && (() => {
            const item = activeLesson.step4.items[step4Item];
            const isCorrect = Boolean(item && step4Choice === item.answer);
            return (
              <div className="xl:h-full px-1 sm:px-6 py-4 flex flex-col items-center justify-center animate-ui-fade">
                {step4Item < 4 ? (
                  <>
                    <p className="inline-flex items-center rounded-full bg-primary-fixed px-3 py-1 font-label text-sm font-strong text-on-primary-fixed">
                      Câu {step4Item + 1} / 4
                    </p>
                    <h2 className="mt-3 text-2xl font-label font-strong text-on-surface text-center leading-snug">Đọc tiếng và chọn cách viết đúng</h2>
                    <AudioButton
                      label="Nghe lại"
                      variant="secondary"
                      size="lg"
                      isPlaying={isPlaying && activeUrl === item.audio}
                      onClick={() => play(item.audio, false, undefined, item.answer)}
                      className="mt-3"
                    />
                    {/* key theo câu: sang câu mới thì các lựa chọn hiện lại bằng fade. */}
                    <div key={step4Item} className="mt-5 grid grid-cols-3 gap-3 sm:gap-4 w-full max-w-xl animate-ui-fade">
                      {item.options.map((option, index) => {
                        const isAnswerShown = isCorrect && option === item.answer;
                        const isTried = !isAnswerShown && (step4Choice === option || step4Dimmed.includes(option));
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => {
                              const correct = option === item.answer;
                              if (!isCorrect) {
                                chooseStep4(option);
                                if (correct) awardStep4Answer(step4Item);
                              }
                            }}
                            disabled={isCorrect}
                            aria-label={`Lựa chọn ${index + 1}: ${option}${isAnswerShown ? ', đúng rồi' : ''}${isTried ? ', đã thử' : ''}`}
                            className={`relative min-h-[170px] rounded-panel border-2 flex flex-col items-center justify-center gap-1 pt-10 pb-3 transition-ui enabled:active:scale-press ${FOCUS_RING} ${
                              isAnswerShown
                                ? 'border-primary bg-primary-fixed'
                                : isTried
                                ? 'border-dashed border-outline bg-surface-container'
                                : 'border-outline-variant bg-surface-container-lowest enabled:hover:border-primary enabled:hover:bg-surface-container-low enabled:hover:shadow-ui-hover'
                            }`}
                          >
                            <span className="absolute top-3 left-3 w-8 h-8 rounded-control bg-surface-container-high font-label text-sm font-strong text-on-surface-variant flex items-center justify-center" aria-hidden="true">
                              {index + 1}
                            </span>
                            <LetterDisplay letter={option} type={item.answer === option ? (activeLesson.step1.sounds.find((sound) => sound.symbol === 'o')?.type || 'vowel') : 'consonant'} size="lg" />
                            {isAnswerShown ? (
                              <span className="inline-flex items-center gap-1 font-label text-base font-strong text-on-primary-fixed" aria-hidden="true">
                                <span className="material-symbols-outlined text-[20px] text-primary">check_circle</span>
                                Đúng rồi
                              </span>
                            ) : isTried ? (
                              <span className="inline-flex items-center gap-1 font-label text-base text-on-surface-variant" aria-hidden="true">
                                <span className="material-symbols-outlined text-[20px]">history</span>
                                Đã thử
                              </span>
                            ) : (
                              <span className="font-label text-base text-on-surface-variant" aria-hidden="true">{option}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {isCorrect ? (
                      step4Item < 3 ? (
                        <Button
                          variant="primary-solid"
                          size="lg"
                          icon="arrow_forward"
                          onClick={() => { setStep4Item((value) => value + 1); setStep4Choice(null); setStep4Dimmed([]); setStep4Feedback(null); }}
                          className="mt-5"
                        >
                          Câu tiếp theo
                        </Button>
                      ) : (
                        <Button variant="primary-solid" size="lg" icon="flag" onClick={() => setStep4Item(4)} className="mt-5">
                          Kết thúc bài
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
                  </>
                ) : (
                  <div className="w-full max-w-xl rounded-panel bg-surface-container-lowest p-6 sm:p-8 border border-outline-variant animate-ui-enter">
                    <span className="w-14 h-14 rounded-card bg-tertiary-fixed text-on-tertiary-fixed flex items-center justify-center" aria-hidden="true">
                      <span className="material-symbols-outlined text-[32px]">celebration</span>
                    </span>
                    <h2 className="mt-4 text-3xl font-label font-strong text-on-surface leading-snug">Bạn đã hoàn thành bài học!</h2>
                    <p className="mt-3 max-w-prose font-label text-lg text-on-surface-variant leading-relaxed">
                      Hôm nay bạn đã học: âm {activeLesson.step1.sounds.map((s) => s.symbol).join(', ')}; dấu {activeLesson.step1.tones.map((t) => t.name).join(', ')}.
                    </p>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <Button variant="secondary" size="lg" icon="replay" iconPosition="left" onClick={resetLesson} className="border border-outline">
                        Học lại
                      </Button>
                      {(() => {
                        const lessonIds = Object.keys(phonicsLessonsById);
                        const nextId = lessonIds[lessonIds.indexOf(activeLessonId) + 1];
                        if (!nextId) return null;
                        return (
                          <Button
                            variant="primary-solid"
                            size="lg"
                            icon="arrow_forward"
                            iconPosition="right"
                            onClick={() => {
                              resetLesson();
                              navigate(`/phonics/${nextId}`);
                            }}
                          >
                            Bài tiếp theo
                          </Button>
                        );
                      })()}
                      <Button variant="secondary" size="lg" icon="fitness_center" iconPosition="left" onClick={() => navigate('/phonics/practice')}>
                        Luyện tập tự do
                      </Button>
                      <Button variant="secondary" size="lg" icon="home" iconPosition="left" onClick={() => navigate('/')}>
                        Về trang chủ
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </section>

        {!(currentStep === 4 && step4Item === 4) && (
          <nav className="w-full max-w-6xl mx-auto pt-3 flex flex-wrap items-center justify-between gap-3 shrink-0 select-none" aria-label="Điều hướng bài học">
            <Button
              variant="secondary"
              size="lg"
              icon="arrow_back"
              iconPosition="left"
              aria-label={currentStep === 3 ? 'Bài tập trước' : 'Quay lại'}
              onClick={() => {
                if (currentStep === 3 && step3Exercise > 0) {
                  setStep3Exercise((value) => value - 1);
                  setStep3Ready(false);
                  setStep3Correct(false);
                  stop();
                } else {
                  goBack();
                }
              }}
              disabled={currentStep === 3 ? step3Exercise === 0 : stepBackDisabled}
              className="border border-outline"
            >
              {currentStep === 3 ? 'Bài tập trước' : 'Quay lại'}
            </Button>
            <div className="flex flex-wrap items-center justify-end gap-3">
              {currentStep === 1 && (
                <p className="hidden sm:flex items-center gap-1.5 font-label text-sm text-on-surface-variant">
                  Phím tắt:
                  <kbd className="rounded-control border border-outline bg-surface-container-lowest px-2 font-label text-sm text-on-surface">Enter</kbd>
                  để qua âm kế tiếp
                </p>
              )}
              {currentStep === 3 && (
                <Button
                  variant="primary-solid"
                  size="lg"
                  icon="spellcheck"
                  iconPosition="left"
                  aria-label="Kiểm tra"
                  onClick={() => step3ExerciseRef.current?.checkAnswer()}
                  disabled={!step3Ready || step3CheckedExercises.includes(step3Exercise)}
                >
                  Kiểm tra
                </Button>
              )}
              <Button
                variant="primary-solid"
                size="lg"
                icon="arrow_forward"
                aria-label={currentStep === 3
                  ? (step3Exercise === 3 ? 'Sang bước 4' : 'Bài tập tiếp theo')
                  : 'Tiếp tục'}
                onClick={() => {
                  if (currentStep === 3) {
                    if (!step3Correct) return;
                    if (step3Exercise < 3) {
                      setStep3Exercise((value) => value + 1);
                      setStep3Ready(false);
                      setStep3Correct(false);
                      stop();
                    } else {
                      stop();
                      setCurrentStep(4);
                    }
                  } else {
                    goNext();
                  }
                }}
                disabled={currentStep === 3 && !step3Correct}
              >
                {currentStep === 3 ? (step3Exercise === 3 ? 'Sang bước 4' : 'Bài tập tiếp theo') : 'Tiếp tục'}
              </Button>
            </div>
          </nav>
        )}
      </main>
      {/* TODO: gửi kết quả lên BE khi có API tiến độ. */}
    </div>
  );
};
