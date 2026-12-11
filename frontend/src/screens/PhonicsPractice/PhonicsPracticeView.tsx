import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Button, FeedbackBanner, ToastNotice } from '../../components/common';
import { ReadingNav, SidebarTrigger } from '../../components/layout';
import {
  ElkoninExercise,
  type ElkoninExerciseHandle,
  GuidedBlendingGrid,
  LessonStepper,
  Step1SubNav,
} from '../../components/phonics';
import { AuthContext } from '../../context/auth-context';
import { allPhonicsLessons, getPhonicsLessonById } from '../../data/lessons/allLessons';
import { usePhonicsAudio } from '../../hooks/usePhonicsAudio';
import { LessonUnavailableState } from './components/LessonUnavailableState';
import { PhonicsFooterNav } from './components/PhonicsFooterNav';
import { PhonicsHeader } from './components/PhonicsHeader';
import { Step1MultisensorySection } from './components/Step1MultisensorySection';
import { Step3HeaderBar } from './components/Step3HeaderBar';
import { Step4QuizSection } from './components/Step4QuizSection';
import { Step5WordReadingSection } from './components/Step5WordReadingSection';
import { usePhonicsLessonState } from './usePhonicsLessonState';
import { usePhonicsLearningSession } from './usePhonicsLearningSession';
import { usePhonicsLearningTracking, useReturnFocus, usePhonicsSpeechPreload } from './usePhonicsLearningTracking';
import { usePhonicsProgress } from './usePhonicsProgress';
import type { PhonicsToast } from './usePhonicsTelemetry';
import { learningProgress } from '../../lib/learning-progress';
import { PhonicsLessonResults } from './components/PhonicsLessonResults';
import { usePhonicsChapterProgress } from './useChapterSummary';

const NAV_STORAGE_KEY = 'reader-nav-collapsed';

const STEP_TITLES = [
  'Học đa giác quan',
  'Xem và nghe cách ghép',
  'Nghe và tự ghép',
  'Tự đọc',
  'Luyện đọc từ',
];

export const PhonicsPracticeView: React.FC = () => {
  const { lessonId } = useParams<{ lessonId?: string }>();
  const auth = React.useContext(AuthContext);
  const location = useLocation();
  return <PhonicsLessonView key={`${lessonId ?? 'bai-01'}:${auth?.user?.id ?? 'guest'}:${location.search}`} lessonId={lessonId ?? 'bai-01'} />;
};

const PhonicsLessonView: React.FC<{ lessonId: string }> = ({ lessonId }) => {
  const navigate = useNavigate();
  const auth = React.useContext(AuthContext);
  const user = auth?.user ?? null;
  const activeLessonId = lessonId;
  const activeLesson = getPhonicsLessonById(activeLessonId);
  const lessonAvailable = Boolean(activeLesson);
  const lessonData = activeLesson ?? allPhonicsLessons['bai-01'];
  const learning = usePhonicsLearningSession(user, lessonData, lessonAvailable);
  const location = useLocation();
  const [resultsVisible, setResultsVisible] = useState<boolean | null>(() => new URLSearchParams(location.search).has('results') ? true : null);
  const isCompletedScreen = resultsVisible ?? Boolean(learning.session?.finishedAt);
  const [progressRevision, setProgressRevision] = useState(0);
  const completedLessonIds = usePhonicsChapterProgress(user?.id ?? null, `${learning.session?.finishedAt ?? ''}:${progressRevision}`);
  const [completionError, setCompletionError] = useState<string | null>(null);
  const onLearningAction = learning.recordAction;

  const [toast, setToast] = useState<PhonicsToast | null>(null);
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
    onLearningAction,
    onNavigate: learning.markInteracted,
  });

  const { markCompleted } = usePhonicsProgress(user);
  useEffect(() => {
    for (const id of completedLessonIds) void markCompleted(id).catch(() => {});
  }, [completedLessonIds, markCompleted]);
  const { wordCursor, wordResults, setWordCursor } = usePhonicsLearningTracking(learning, lesson, lessonData, isCompletedScreen);

  const handleReplayStep3 = useCallback(
    (audio: string, text?: string, automatic = false) => {
      const item = lessonData.step3.items[lesson.step3Exercise];
      if (item) void onLearningAction(`step3:${item.word}`, 'listened', { automatic });
      play(audio, false, undefined, text);
    },
    [lessonData.step3.items, lesson.step3Exercise, onLearningAction, play],
  );

  usePhonicsSpeechPreload(Boolean(user) && lessonAvailable, lesson, lessonData);

  useEffect(() => {
    window.dispatchEvent(new Event('gamification-toast-fast-close'));
    return () => {
      window.dispatchEvent(new Event('gamification-toast-fast-close'));
    };
  }, [activeLessonId, lesson.currentStep, lesson.step3Exercise, lesson.step4Item]);

  const handleComplete = async () => {
    const result = await learning.complete();
    if (learningProgress(result.items).isComplete && !result.reviewItemIds?.length) {
      void markCompleted(activeLessonId).catch(() => {});
      lesson.finishStep5();
    }
    setResultsVisible(true);
  };

  const handleRestart = async () => {
    try {
      await learning.restart();
      setWordCursor('');
      setCompletionError(null);
      lesson.resetLesson();
      return true;
    } catch (cause) {
      setCompletionError(cause instanceof Error ? cause.message : 'Chưa lưu được kết quả. Hãy thử lại.');
      return false;
    }
  };

  useReturnFocus(mobileSidebarOpen, mobileMenuButtonRef);

  // Như SidebarTrigger của shadcn: màn ≥ 1024px thì thu gọn/mở rộng, màn nhỏ hơn thì mở ngăn kéo.
  const isDesktop = () => typeof window.matchMedia !== 'function' || window.matchMedia('(min-width: 1024px)').matches;
  const handleToggleSidebar = () => {
    if (isDesktop()) toggleNavCollapsed();
    else setMobileSidebarOpen(true);
  };
  const sidebarCollapsed = isDesktop() ? navCollapsed : !mobileSidebarOpen;

  const handleSelectLesson = (id: string) => {
    lesson.resetLesson();
    setMobileSidebarOpen(false);
    navigate(`/phonics/${id}`);
  };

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
          phonics={{ activeLessonId, completedLessonIds, onSelectLesson: handleSelectLesson }}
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

  const lessonCode = String(lessonData.number).padStart(2, '0');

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
        phonics={{ activeLessonId, completedLessonIds, onSelectLesson: handleSelectLesson }}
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

        {(learning.error || completionError) && (
          <div className="w-full max-w-6xl mx-auto flex flex-wrap items-center gap-3 py-2" role="alert">
            <p className="font-label text-sm text-on-surface-variant leading-relaxed">{completionError ?? learning.error}</p>
            <Button variant="secondary" size="sm" onClick={learning.retry}>Thử lưu lại</Button>
          </div>
        )}
        <div className="w-full max-w-6xl mx-auto shrink-0">
          <PhonicsHeader
            title={`Bài ${lessonCode} – ${lessonData.title}`}
            currentStep={lesson.currentStep}
            totalSteps={STEP_TITLES.length}
          />

          <div className="my-2"><Button variant="ghost" size="sm" onClick={() => { stop(); setResultsVisible(true); }}>Kết quả chương</Button></div>
          {!isCompletedScreen && <LessonStepper
            currentStep={lesson.currentStep}
            totalSteps={STEP_TITLES.length}
            stepTitles={STEP_TITLES}
            onStepClick={isCompletedScreen ? undefined : lesson.selectStep}
          />}

          {lesson.currentStep === 1 && !isCompletedScreen && (
            <Step1SubNav
              sounds={lessonData.step1.sounds}
              activeIndex={lesson.step1Screen}
              viewedTabs={lesson.viewedStep1Tabs}
              lessonNumber={lessonData.number}
              onSelectTab={lesson.selectStep1Tab}
            />
          )}

          {lesson.currentStep === 3 && !isCompletedScreen && (
            <Step3HeaderBar
              items={lessonData.step3.items}
              activeExercise={lesson.step3Exercise}
              completedExercises={lesson.step3Completed}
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
          {lesson.currentStep === 1 && !isCompletedScreen && (
            <Step1MultisensorySection
              sounds={lessonData.step1.sounds}
              tones={lessonData.step1.tones}
              step1Screen={lesson.step1Screen}
              strokeFontStyle={lesson.strokeFontStyle}
              onChangeFontStyle={lesson.setStrokeFontStyle}
              isPlaying={isPlaying}
              activeUrl={activeUrl}
              onPlayAudio={(url, text) => {
                const sound = lessonData.step1.sounds[lesson.step1Screen];
                const tone = lessonData.step1.tones.find((value) => value.example === text);
                const itemId = sound ? `step1:sound:${sound.symbol}` : tone ? `step1:tone:${tone.name}` : null;
                if (itemId) void onLearningAction(itemId, 'listened', { automatic: false });
                play(url, false, undefined, text);
              }}
            />
          )}

          {lesson.currentStep === 2 && !isCompletedScreen && (
            <GuidedBlendingGrid
              examples={lessonData.step2.examples}
              activeExample={lesson.step2Phase >= 0 ? lesson.step2Example : null}
              activePhase={lesson.step2Phase}
              activeUrl={activeUrl}
              onPlayExample={lesson.runBlendingExample}
            />
          )}

          {lesson.currentStep === 3 && !isCompletedScreen && (
            <ElkoninExercise
              key={`step3-${activeLessonId}-${lesson.step3Exercise}`}
              ref={step3ExerciseRef}
              item={lessonData.step3.items[lesson.step3Exercise]}
              exerciseIndex={lesson.step3Exercise}
              onReplay={handleReplayStep3}
              onStateChange={lesson.handleStep3StateChange}
              onSubmitAnswer={(answer) => { void onLearningAction(`step3:${lessonData.step3.items[lesson.step3Exercise].word}`, 'answer_submitted', answer); }}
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
                        message: 'Cứ bình tĩnh nghe lại âm mẫu rồi thử tiếp nhé.',
                      },
                )
              }
            />
          )}

          {lesson.currentStep === 4 && !isCompletedScreen && (
            <Step4QuizSection
              items={lessonData.step4.items}
              step4Item={isCompletedScreen ? lessonData.step4.items.length : lesson.step4Item}
              step4Choice={lesson.step4Choice}
              step4Dimmed={lesson.step4Dimmed}
              isPlaying={isPlaying}
              activeUrl={activeUrl}
              onPlayAudio={(url) => {
                const item = lessonData.step4.items[lesson.step4Item];
                if (item) void onLearningAction(`step4:${item.answer}`, 'listened', { automatic: false });
                play(url, false, undefined, item?.answer);
              }}
              onChoose={lesson.chooseStep4}
              onAdvance={lesson.advanceStep4}
              onRestart={() => { void handleRestart(); }}
              onGoHome={() => navigate('/')}
              onFreePractice={() => navigate('/phonics/practice')}
              finalActionLabel="Sang bước 5"
            />
          )}

          {lesson.currentStep === 5 && !isCompletedScreen && (
            <Step5WordReadingSection
              key={learning.sessionId ?? 'loading'}
              lessonId={activeLessonId}
              sessionId={learning.ready ? learning.sessionId : null}
              authenticated={Boolean(user)}
              catalog={learning.catalog ?? undefined}
              onAction={onLearningAction}
              onResult={learning.refresh}
              onCursorChange={setWordCursor}
              onComplete={handleComplete}
              initialItemId={wordCursor || learning.session?.currentItemId || undefined}
              initialResults={wordResults}
            />
          )}
          {isCompletedScreen && <PhonicsLessonResults lessonId={activeLessonId} user={user} learning={learning} lesson={lesson}
            onChanged={() => setProgressRevision(value => value + 1)} onReturn={() => setResultsVisible(false)}
            onRestart={handleRestart} onWordCursor={setWordCursor} />}

        </section>

        {!isCompletedScreen && lesson.currentStep < 5 && (
          <PhonicsFooterNav
            currentStep={lesson.currentStep}
            step3Exercise={lesson.step3Exercise}
            step3Total={lessonData.step3.items.length}
            step3Ready={lesson.step3Ready}
            step3Correct={lesson.step3Correct}
            onBack={lesson.goBack}
            onCheckStep3={() => step3ExerciseRef.current?.checkAnswer()}
            onNext={lesson.goNext}
          />
        )}
      </main>
    </div>
  );
};
