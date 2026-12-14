import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FeedbackBanner, ToastNotice } from '../../components/common';
import { ReadingNav, SidebarTrigger } from '../../components/layout';
import {
  ElkoninExercise,
  type ElkoninExerciseHandle,
  GuidedBlendingGrid,
  LessonStepper,
  Step1SubNav,
} from '../../components/phonics';
import { AuthContext } from '../../context/auth-context';
import { useDisplaySettings } from '../../context/DisplaySettingsProvider';
import { allPhonicsLessons, getPhonicsLessonById } from '../../data/lessons/allLessons';
import { phonicsCurriculum } from '../../data/lessons/phonicsCurriculum';
import {
  getChapterIndexByLessonId,
  getWorldByChapterId,
  isChapterCompleted,
  isLastLessonOfChapter,
  type PhonicsWorld,
} from '../../data/lessons/phonicsWorlds';
import { preloadPhonicsSpeech, usePhonicsAudio } from '../../hooks/usePhonicsAudio';
import { motionAllowed } from '../../lib/motion-core';
import { ChapterTransitionModal } from './components/ChapterTransitionModal';
import { LessonCompleteModal } from './components/LessonCompleteModal';
import { LessonUnavailableState } from './components/LessonUnavailableState';
import { PhonicsFooterNav } from './components/PhonicsFooterNav';
import { PhonicsHeader } from './components/PhonicsHeader';
import { Step1MultisensorySection } from './components/Step1MultisensorySection';
import { Step3HeaderBar } from './components/Step3HeaderBar';
import { Step4QuizSection } from './components/Step4QuizSection';
import { usePhonicsLessonState } from './usePhonicsLessonState';
import { usePhonicsProgress } from './usePhonicsProgress';
import type { PhonicsToast } from './usePhonicsTelemetry';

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

const NAV_STORAGE_KEY = 'reader-nav-collapsed';

const STEP_TITLES = [
  'Học đa giác quan',
  'Xem và nghe cách ghép',
  'Nghe và tự ghép',
  'Tự đọc',
];

interface ChapterTransitionState {
  fromWorld: PhonicsWorld;
  toWorld: PhonicsWorld;
  fromChapterShort: string;
  toChapterShort: string;
  targetLessonId: string;
}

export const PhonicsPracticeView: React.FC = () => {
  const navigate = useNavigate();
  const { lessonId } = useParams<{ lessonId?: string }>();
  const auth = React.useContext(AuthContext);
  const user = auth?.user ?? null;
  const { settings } = useDisplaySettings();
  const activeLessonId = lessonId || 'bai-01';
  const activeLesson = getPhonicsLessonById(activeLessonId);
  const lessonAvailable = Boolean(activeLesson);
  const lessonData = activeLesson ?? allPhonicsLessons['bai-01'];

  const [toast, setToast] = useState<PhonicsToast | null>(null);
  const [completionModalOpen, setCompletionModalOpen] = useState(false);
  const [chapterTransition, setChapterTransition] = useState<ChapterTransitionState | null>(null);
  const [navCollapsed, setNavCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem(NAV_STORAGE_KEY);
      if (saved !== null) return saved === '1';
    } catch {
      // Bỏ qua khi không truy cập được localStorage.
    }
    // Cùng mặc định với /reading, /vocabulary để chuyển trang không đổi độ rộng thanh bên.
    return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 1023px)').matches;
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const toggleNavCollapsed = useCallback(() => {
    setNavCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(NAV_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Bỏ qua khi không truy cập được localStorage.
      }
      return next;
    });
  }, []);

  const handleLogout = useCallback(() => {
    auth?.logout();
    navigate('/');
  }, [auth, navigate]);

  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const step3ExerciseRef = useRef<ElkoninExerciseHandle>(null);

  const { isPlaying, activeUrl, playAudio, stop, lastNotification, clearNotification } = usePhonicsAudio();

  const play = useCallback(
    (url: string, slow = false, onEnded?: () => void, text?: string) => {
      clearNotification();
      playAudio(url, { slow, text, onEnded });
    },
    [clearNotification, playAudio],
  );

  const lesson = usePhonicsLessonState({
    lessonData,
    user,
    activeLessonId,
    lessonAvailable,
    play,
    stop,
    onToast: setToast,
  });

  const { completedLessonIds, lessonStars, markCompleted } = usePhonicsProgress(user);

  const handleReplayStep3 = useCallback(
    (audio: string, text?: string) => play(audio, false, undefined, text),
    [play],
  );

  useEffect(() => {
    if (!user || !lessonAvailable) return;
    if (lesson.currentStep === 1) {
      const sound = lessonData.step1.sounds[lesson.step1Screen];
      if (sound?.readAs) preloadPhonicsSpeech([sound.readAs]);
    } else if (lesson.currentStep === 3) {
      const item = lessonData.step3.items[lesson.step3Exercise];
      if (item?.word) preloadPhonicsSpeech([item.word]);
    } else if (lesson.currentStep === 4) {
      const item = lessonData.step4.items[lesson.step4Item];
      if (item?.answer) preloadPhonicsSpeech([item.answer]);
    }
  }, [lesson.currentStep, lesson.step1Screen, lesson.step3Exercise, lesson.step4Item, lessonAvailable, lessonData, user]);

  useEffect(() => {
    window.dispatchEvent(new Event('gamification-toast-fast-close'));
    return () => {
      window.dispatchEvent(new Event('gamification-toast-fast-close'));
    };
  }, [activeLessonId, lesson.currentStep, lesson.step3Exercise, lesson.step4Item]);

  useReturnFocus(mobileSidebarOpen, mobileMenuButtonRef);

  // Như SidebarTrigger của shadcn: màn ≥ 1024px thì thu gọn/mở rộng, màn nhỏ hơn thì mở ngăn kéo.
  const isDesktop = () => typeof window.matchMedia !== 'function' || window.matchMedia('(min-width: 1024px)').matches;
  const handleToggleSidebar = () => {
    if (isDesktop()) toggleNavCollapsed();
    else setMobileSidebarOpen(true);
  };
  const sidebarCollapsed = isDesktop() ? navCollapsed : !mobileSidebarOpen;

  const handleSelectLesson = useCallback(
    (id: string) => {
      setCompletionModalOpen(false);
      setChapterTransition(null);
      lesson.resetLesson();
      setMobileSidebarOpen(false);
      navigate(`/phonics/${id}`);
    },
    [lesson, navigate],
  );

  if (!lessonAvailable) {
    return (
      <div className="min-h-screen flex text-on-surface">
        {toast && <ToastNotice {...toast} onClose={() => setToast(null)} />}
        <ReadingNav
          collapsed={navCollapsed}
          onToggleCollapsed={toggleNavCollapsed}
          user={user}
          onLogout={handleLogout}
          responsiveDrawer
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          phonics={{ activeLessonId, completedLessonIds, lessonStars, onSelectLesson: handleSelectLesson }}
        />
        <LessonUnavailableState
          mobileMenuButtonRef={mobileMenuButtonRef}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={handleToggleSidebar}
          onOpenBai01={() => navigate('/phonics/bai-01')}
        />
      </div>
    );
  }

  const lessonIds = Object.keys(allPhonicsLessons);
  const nextLessonId = lessonIds[lessonIds.indexOf(activeLessonId) + 1];
  const currentChapterIdx = getChapterIndexByLessonId(activeLessonId);
  const currentChapter = currentChapterIdx >= 0 ? phonicsCurriculum[currentChapterIdx] : undefined;
  const nextChapter = currentChapterIdx >= 0 ? phonicsCurriculum[currentChapterIdx + 1] : undefined;
  const updatedCompleted = new Set([...completedLessonIds, activeLessonId]);
  const shouldCrossChapter = Boolean(
    currentChapter &&
      nextChapter &&
      (isLastLessonOfChapter(activeLessonId) || isChapterCompleted(currentChapter.id, updatedCompleted)),
  );
  const fromWorld = currentChapter ? getWorldByChapterId(currentChapter.id) : undefined;
  const toWorld = nextChapter && shouldCrossChapter ? getWorldByChapterId(nextChapter.id) : undefined;

  // Câu cuối của bước 4 xong thì ghi sao, đánh dấu bài đã hoàn thành và mở popup 3 sao.
  const handleAdvanceStep4 = () => {
    if (!lesson.step4Answered) return;
    if (lesson.step4Item >= lessonData.step4.items.length - 1) {
      markCompleted(activeLessonId, lesson.earnedStars);
      lesson.advanceStep4();
      setCompletionModalOpen(true);
    } else {
      lesson.advanceStep4();
    }
  };

  const handleProceedNextFromPopup = () => {
    setCompletionModalOpen(false);
    if (shouldCrossChapter && currentChapter && nextChapter && fromWorld && toWorld) {
      const targetLessonId = nextChapter.lessons[0]?.id ?? nextLessonId;
      if (!targetLessonId) return;
      const canAnimate = !settings.reduceMotion && motionAllowed();
      if (canAnimate) {
        setChapterTransition({
          fromWorld,
          toWorld,
          fromChapterShort: currentChapter.shortTitle,
          toChapterShort: nextChapter.shortTitle,
          targetLessonId,
        });
      } else {
        handleSelectLesson(targetLessonId);
      }
      return;
    }
    if (nextLessonId) {
      handleSelectLesson(nextLessonId);
    }
  };

  const handleChapterTransitionDone = () => {
    const target = chapterTransition?.targetLessonId;
    setChapterTransition(null);
    if (target) handleSelectLesson(target);
  };

  const lessonCode = String(lessonData.number).padStart(2, '0');
  const learnedSummary = `${lessonData.step1.sounds.map((s) => s.symbol).join(', ')}; dấu ${lessonData.step1.tones.map((t) => t.name).join(', ')}`;

  return (
    <div className="min-h-screen xl:h-screen flex text-on-surface xl:overflow-hidden">
      {toast && <ToastNotice {...toast} onClose={() => setToast(null)} />}
      <ReadingNav
        collapsed={navCollapsed}
        onToggleCollapsed={toggleNavCollapsed}
        user={user}
        onLogout={handleLogout}
        responsiveDrawer
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        phonics={{ activeLessonId, completedLessonIds, lessonStars, onSelectLesson: handleSelectLesson }}
      />

      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-4 flex flex-col gap-1 xl:h-full justify-between">
        {/* Nút thu gọn ở góc trên trái vùng nội dung (cách mép thanh bên 12px, lg 20px; cách trên 18px), như /reading và /vocabulary. */}
        <div className="flex shrink-0">
          <SidebarTrigger
            ref={mobileMenuButtonRef}
            collapsed={sidebarCollapsed}
            onClick={handleToggleSidebar}
            className="-ml-1 mt-0.5 sm:-ml-3"
          />
        </div>
        <div className="w-full max-w-6xl mx-auto shrink-0">
          <PhonicsHeader
            title={`Bài ${lessonCode} – ${lessonData.title}`}
            currentStep={lesson.currentStep}
            totalSteps={STEP_TITLES.length}
          />

          <LessonStepper
            currentStep={lesson.currentStep}
            totalSteps={STEP_TITLES.length}
            stepTitles={STEP_TITLES}
            onStepClick={lesson.selectStep}
          />

          {lesson.currentStep === 1 && (
            <Step1SubNav
              sounds={lessonData.step1.sounds}
              activeIndex={lesson.step1Screen}
              viewedTabs={lesson.viewedStep1Tabs}
              lessonNumber={lessonData.number}
              onSelectTab={lesson.selectStep1Tab}
            />
          )}

          {lesson.currentStep === 3 && (
            <Step3HeaderBar
              items={lessonData.step3.items}
              activeExercise={lesson.step3Exercise}
              completedExercises={lesson.step3Completed}
              exerciseResults={lesson.step3Results}
              onSelectExercise={lesson.selectStep3Exercise}
            />
          )}
        </div>

        {(lastNotification || lesson.step4Feedback) && (
          <div className="w-full max-w-6xl mx-auto my-1 flex justify-center shrink-0 animate-ui-enter">
            {lastNotification ? (
              <FeedbackBanner type="hint" message={lastNotification} />
            ) : lesson.step4Feedback ? (
              <FeedbackBanner type={lesson.step4Feedback.type} message={lesson.step4Feedback.message} />
            ) : null}
          </div>
        )}

        <section className="w-full max-w-6xl mx-auto flex-1 min-h-0 my-1 xl:overflow-y-auto">
          {lesson.currentStep === 1 && (
            <Step1MultisensorySection
              sounds={lessonData.step1.sounds}
              tones={lessonData.step1.tones}
              step1Screen={lesson.step1Screen}
              strokeFontStyle={lesson.strokeFontStyle}
              onChangeFontStyle={lesson.setStrokeFontStyle}
              isPlaying={isPlaying}
              activeUrl={activeUrl}
              onPlayAudio={(url, text) => play(url, false, undefined, text)}
            />
          )}

          {lesson.currentStep === 2 && (
            <GuidedBlendingGrid
              examples={lessonData.step2.examples}
              activeExample={lesson.step2Phase >= 0 ? lesson.step2Example : null}
              activePhase={lesson.step2Phase}
              activeUrl={activeUrl}
              onPlayExample={lesson.runBlendingExample}
            />
          )}

          {lesson.currentStep === 3 && (
            <ElkoninExercise
              key={`step3-${activeLessonId}-${lesson.step3Exercise}`}
              ref={step3ExerciseRef}
              item={lessonData.step3.items[lesson.step3Exercise]}
              exerciseIndex={lesson.step3Exercise}
              savedResult={lesson.step3Results[lesson.step3Exercise]}
              onReplay={handleReplayStep3}
              onStateChange={lesson.handleStep3StateChange}
              onAttempt={lesson.handleStep3Attempt}
              onAnswerFeedback={(correct) =>
                setToast(
                  correct
                    ? {
                        kind: 'success',
                        title: 'Đúng rồi!',
                        message: 'Bạn ghép âm rất chính xác.',
                        xpGained: user ? 5 : undefined,
                      }
                    : {
                        kind: 'encouragement',
                        title: 'Chưa khớp lần này',
                        message: `Đáp án đúng là “${lessonData.step3.items[lesson.step3Exercise]?.word ?? ''}”.`,
                      },
                )
              }
            />
          )}

          {lesson.currentStep === 4 && (
            <Step4QuizSection
              items={lessonData.step4.items}
              step4Item={lesson.step4Item}
              currentResult={lesson.step4CurrentResult}
              lessonCompleted={lesson.lessonCompleted}
              isPlaying={isPlaying}
              activeUrl={activeUrl}
              onPlayAudio={(url) => play(url, false, undefined, lessonData.step4.items[lesson.step4Item]?.answer)}
              onChoose={lesson.chooseStep4}
              onAdvance={handleAdvanceStep4}
              onOpenResults={() => setCompletionModalOpen(true)}
            />
          )}
        </section>

        <PhonicsFooterNav
          currentStep={lesson.currentStep}
          step3Exercise={lesson.step3Exercise}
          step3Total={lessonData.step3.items.length}
          step3Ready={lesson.step3Ready}
          step3Correct={lesson.step3Correct}
          step3Answered={lesson.step3Answered}
          step4Answered={lesson.step4Answered}
          onBack={lesson.goBack}
          onCheckStep3={() => step3ExerciseRef.current?.checkAnswer()}
          onNext={lesson.currentStep === 4 ? handleAdvanceStep4 : lesson.goNext}
        />
      </main>

      <LessonCompleteModal
        open={completionModalOpen}
        onClose={() => setCompletionModalOpen(false)}
        stars={lesson.earnedStars}
        correctCount={lesson.correctCount}
        totalQuestions={lesson.totalQuestions}
        lessonLabel={`Bài ${lessonCode}${currentChapter ? ` · ${currentChapter.shortTitle}` : ''}`}
        learnedSummary={learnedSummary}
        nextChapterWorld={toWorld}
        nextChapterShortTitle={shouldCrossChapter ? nextChapter?.shortTitle : undefined}
        hasNextLesson={Boolean(nextLessonId || (shouldCrossChapter && nextChapter))}
        onNextLesson={nextLessonId || (shouldCrossChapter && nextChapter) ? handleProceedNextFromPopup : undefined}
        onRestart={() => {
          setCompletionModalOpen(false);
          lesson.resetLesson();
        }}
        onViewProgress={() => {
          setCompletionModalOpen(false);
          navigate('/phonics/progress');
        }}
        onFreePractice={() => {
          setCompletionModalOpen(false);
          navigate('/phonics/practice');
        }}
        onGoHome={() => {
          setCompletionModalOpen(false);
          navigate('/');
        }}
      />

      {chapterTransition && (
        <ChapterTransitionModal
          open={Boolean(chapterTransition)}
          fromWorld={chapterTransition.fromWorld}
          toWorld={chapterTransition.toWorld}
          fromChapterTitle={chapterTransition.fromChapterShort}
          toChapterTitle={chapterTransition.toChapterShort}
          user={user}
          onComplete={handleChapterTransitionDone}
        />
      )}
    </div>
  );
};
