import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Button, FeedbackBanner, ToastNotice } from '../../components/common';
import { ReadingNav, SidebarTrigger } from '../../components/layout';
import {
  ElkoninExercise,
  type ElkoninExerciseHandle,
  GuidedBlendingGrid,
} from '../../components/phonics';
import { AuthContext } from '../../context/auth-context';
import { useDisplaySettings } from '../../context/DisplaySettingsProvider';
import { allPhonicsLessons, getPhonicsLessonById } from '../../data/lessons/allLessons';
import { usePhonicsAudio } from '../../hooks/usePhonicsAudio';
import { LessonUnavailableState } from './components/LessonUnavailableState';
import { PhonicsFooterNav } from './components/PhonicsFooterNav';
import { PhonicsLessonHeading } from './components/PhonicsLessonHeading';
import { PhonicsResultsBreadcrumbs } from './components/PhonicsResultsBreadcrumbs';
import { PhonicsSettingsSidebar } from './components/PhonicsSettingsSidebar';
import { Step1MultisensorySection } from './components/Step1MultisensorySection';
import { Step4QuizSection } from './components/Step4QuizSection';
import { Step5WordReadingSection } from './components/Step5WordReadingSection';
import { usePhonicsLessonState } from './usePhonicsLessonState';
import { usePhonicsLearningSession } from './usePhonicsLearningSession';
import { usePhonicsLearningTracking, useReturnFocus, usePhonicsSpeechPreload } from './usePhonicsLearningTracking';
import { usePhonicsProgress } from './usePhonicsProgress';
import type { PhonicsToast } from './usePhonicsTelemetry';
import { learningProgress } from '../../lib/learning-progress';
import { toStrokeGuideSpeed } from '../../lib/phonics-speed';
import { PhonicsLessonResults } from './components/PhonicsLessonResults';
import { usePhonicsChapterProgress } from './useChapterSummary';
import { usePhonicsResume } from './usePhonicsResume';

const NAV_STORAGE_KEY = 'reader-nav-collapsed';

const STEP_TITLES = [
  'Học đa giác quan',
  'Xem và nghe cách ghép',
  'Nghe và tự ghép',
  'Nghe và chọn từ',
  'Luyện đọc từ',
];

export const PhonicsPracticeView: React.FC = () => {
  const { lessonId } = useParams<{ lessonId?: string }>();
  const auth = React.useContext(AuthContext);
  const location = useLocation();
  const [settingsPanelOpen, setSettingsPanelOpen] = useState(false);

  return (
    <PhonicsLessonView
      key={`${lessonId ?? 'bai-01'}:${auth?.user?.id ?? 'guest'}:${location.search}`}
      lessonId={lessonId ?? 'bai-01'}
      settingsPanelOpen={settingsPanelOpen}
      onToggleSettings={() => setSettingsPanelOpen((prev) => !prev)}
      onCloseSettings={() => setSettingsPanelOpen(false)}
    />
  );
};

interface PhonicsLessonViewProps {
  lessonId: string;
  settingsPanelOpen: boolean;
  onToggleSettings: () => void;
  onCloseSettings: () => void;
}

const PhonicsLessonView: React.FC<PhonicsLessonViewProps> = ({
  lessonId,
  settingsPanelOpen,
  onToggleSettings,
  onCloseSettings,
}) => {
  const navigate = useNavigate();
  const auth = React.useContext(AuthContext);
  const { settings } = useDisplaySettings();
  const phonicsSpeed = settings.speech.rate;
  const user = auth?.user ?? null;
  const activeLessonId = lessonId;
  const activeLesson = getPhonicsLessonById(activeLessonId);
  const lessonAvailable = Boolean(activeLesson);
  const lessonData = activeLesson ?? allPhonicsLessons['bai-01'];
  const learning = usePhonicsLearningSession(user, lessonData, lessonAvailable);
  const location = useLocation();
  const resumeItemId = new URLSearchParams(location.search).get('resume');
  const [resultsVisible, setResultsVisible] = useState<boolean | null>(() => new URLSearchParams(location.search).has('results') ? true : resumeItemId ? false : null);
  const isCompletedScreen = resultsVisible ?? Boolean(learning.session?.finishedAt);
  const [progressRevision, setProgressRevision] = useState(0);
  const completedLessonIds = usePhonicsChapterProgress(user?.id ?? null, `${learning.session?.finishedAt ?? ''}:${progressRevision}`);
  const [completionError, setCompletionError] = useState<string | null>(null);
  const onLearningAction = learning.recordAction;

  const [toast, setToast] = useState<PhonicsToast | null>(null);
  const [step3Feedback, setStep3Feedback] = useState<{
    id: number;
    type: 'correct' | 'tryAgain';
    message: string;
  } | null>(null);
  const feedbackSeqRef = useRef(0);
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
    (
      url: string,
      slow = false,
      onEnded?: () => void,
      text?: string,
      onProgress?: (currentTime: number, duration: number) => void,
    ) => {
      clearNotification();
      playAudio(url, { slow, text, onEnded, onProgress });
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
  usePhonicsResume(resumeItemId, learning, lesson, setWordCursor);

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

  // Xoá banner phản hồi Bước 3 ngay khi rời câu hoặc đổi bước.
  const activeStep3Feedback =
    lesson.currentStep === 3 && step3Feedback ? step3Feedback : null;
  const activeBanner = lastNotification
    ? {
        key: `hint:${lastNotification}`,
        type: 'hint' as const,
        message: lastNotification,
        onDismiss: clearNotification,
      }
    : activeStep3Feedback
    ? {
        key: `step3:${activeStep3Feedback.id}`,
        type: activeStep3Feedback.type,
        message: activeStep3Feedback.message,
        onDismiss: () => setStep3Feedback(null),
      }
    : lesson.currentStep === 4 && lesson.step4Feedback
    ? {
        key: `step4:${lesson.step4Item}:${lesson.step4Feedback.type}:${lesson.step4Feedback.message}`,
        type: lesson.step4Feedback.type,
        message: lesson.step4Feedback.message,
        onDismiss: lesson.clearStep4Feedback,
      }
    : null;

  // Phím tắt toàn trang cho bài luyện âm (ăn ngay khi chuyển giữa các bước 1–5 mà không cần click chuột):
  // ArrowRight: Tiếp tục · ArrowLeft: Quay lại · Enter: Kiểm tra (Bước 3) · Space: Nghe lại (Bước 3, 4; Bước 1 do StrokeGuide xử lý).
  useEffect(() => {
    if (!lessonAvailable || isCompletedScreen) return;
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const isSpace = event.code === 'Space';
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Enter' && !isSpace) return;

      const target = event.target;
      if (target instanceof HTMLElement) {
        if (target.isContentEditable || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return;
        if (target.tagName === 'INPUT') {
          const type = (target as HTMLInputElement).type.toLowerCase();
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') return;
          if (type !== 'range' && type !== 'button' && type !== 'checkbox' && type !== 'radio') return;
        }
        if (
          target.closest(
            '[role="listbox"], [role="dialog"], [role="menu"], [role="tree"], [role="combobox"][aria-expanded="true"]',
          )
        ) {
          return;
        }
        if (event.key === 'Enter' && target.closest('a[href]')) return;
      }

      if (isSpace) {
        if (lesson.currentStep === 3) {
          const item = lessonData.step3.items[lesson.step3Exercise];
          if (!item) return;
          event.preventDefault();
          event.stopPropagation();
          handleReplayStep3(item.audio, item.word);
        } else if (lesson.currentStep === 4) {
          const item = lessonData.step4.items[lesson.step4Item];
          if (!item) return;
          event.preventDefault();
          event.stopPropagation();
          void onLearningAction(`step4:${item.answer}`, 'listened', { automatic: false });
          play(item.audio, false, undefined, item.answer);
        }
        return;
      }

      if (event.key === 'ArrowRight' && lesson.currentStep < 5) {
        event.preventDefault();
        event.stopPropagation();
        lesson.goNext();
      } else if (event.key === 'ArrowLeft') {
        if (lesson.currentStep === 5) {
          event.preventDefault();
          event.stopPropagation();
          lesson.selectStep(4);
        } else if (lesson.currentStep > 1 || lesson.step1Screen > 0) {
          event.preventDefault();
          event.stopPropagation();
          lesson.goBack();
        }
      } else if (event.key === 'Enter' && lesson.currentStep === 3 && lesson.step3Ready) {
        event.preventDefault();
        event.stopPropagation();
        step3ExerciseRef.current?.checkAnswer();
      }
    };
    window.addEventListener('keydown', handleShortcut, { capture: true });
    return () => window.removeEventListener('keydown', handleShortcut, { capture: true });
  }, [
    handleReplayStep3,
    isCompletedScreen,
    lesson,
    lessonAvailable,
    lessonData.step3.items,
    lessonData.step4.items,
    onLearningAction,
    play,
  ]);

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
        phonics={{ activeLessonId, completedLessonIds, onSelectLesson: handleSelectLesson, showingResults: isCompletedScreen }}
      />

      <main className={`flex-1 min-w-0 px-4 sm:px-6 lg:px-8 pt-0 pb-4 flex flex-col gap-1 xl:h-full ${isCompletedScreen ? '' : 'justify-between'}`}>
        {/* Nút thu gọn cố định ở góc trên trái, ngang hàng với logo LexiEase của thanh bên (h-72px). */}
        <div className={`sticky top-0 z-20 flex h-[72px] shrink-0 items-center justify-between gap-2 bg-background/95 backdrop-blur-sm ${isCompletedScreen ? 'border-b border-outline-variant' : ''}`}>
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger
              ref={mobileMenuButtonRef}
              collapsed={sidebarCollapsed}
              onClick={handleToggleSidebar}
              className="-ml-1 sm:-ml-3"
            />
            {isCompletedScreen && <PhonicsResultsBreadcrumbs lessonId={activeLessonId} />}
          </div>
          {!isCompletedScreen && activeBanner && (
            <div className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 max-w-[min(32rem,calc(100%-6rem))]">
              <FeedbackBanner
                key={activeBanner.key}
                type={activeBanner.type}
                message={activeBanner.message}
                onDismiss={activeBanner.onDismiss}
                className="pointer-events-auto animate-ui-enter"
              />
            </div>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon="tune"
            onClick={onToggleSettings}
            aria-pressed={settingsPanelOpen}
            aria-controls="phonics-settings-panel"
            aria-label="Tuỳ chỉnh giao diện và âm thanh"
            className="h-11 w-11 shrink-0 !p-0 md:hidden"
          />
        </div>

        {(learning.error || completionError) && (
          <div className="w-full max-w-6xl mx-auto flex flex-wrap items-center gap-3 py-2" role="alert">
            <p className="font-label text-sm text-on-surface-variant leading-relaxed">{completionError ?? learning.error}</p>
            <Button variant="secondary" size="sm" onClick={learning.retry}>Thử lưu lại</Button>
          </div>
        )}
        {!isCompletedScreen && <PhonicsLessonHeading data={lessonData} lesson={lesson} stepTitles={STEP_TITLES}
          onResults={() => { stop(); setResultsVisible(true); }} />}

        <section className="w-full max-w-6xl mx-auto flex-1 min-h-0 my-1 xl:overflow-y-auto">
          {lesson.currentStep === 1 && !isCompletedScreen && (
            <Step1MultisensorySection
              sounds={lessonData.step1.sounds}
              tones={lessonData.step1.tones}
              step1Screen={lesson.step1Screen}
              strokeFontStyle={lesson.strokeFontStyle}
              onChangeFontStyle={lesson.setStrokeFontStyle}
              writingSpeed={toStrokeGuideSpeed(phonicsSpeed)}
              compactRightSpace={settingsPanelOpen}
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
              isPlaying={
                isPlaying &&
                (activeUrl === lessonData.step3.items[lesson.step3Exercise].word ||
                  activeUrl === lessonData.step3.items[lesson.step3Exercise].audio)
              }
              hideInlineFeedback
              onReplay={handleReplayStep3}
              onStateChange={lesson.handleStep3StateChange}
              onSubmitAnswer={(answer) => { void onLearningAction(`step3:${lessonData.step3.items[lesson.step3Exercise].word}`, 'answer_submitted', answer); }}
              onAnswerFeedback={(correct) => {
                setStep3Feedback({
                  id: ++feedbackSeqRef.current,
                  type: correct ? 'correct' : 'tryAgain',
                  message: correct ? 'Đúng rồi!' : 'Chưa đúng, mình nghe lại nhé.',
                });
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
                );
              }}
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
              finalActionLabel="Tiếp tục"
              hideAdvanceButton
              hideProgressPill
              replayShortcut="Space"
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

      <PhonicsSettingsSidebar
        open={settingsPanelOpen}
        onToggle={onToggleSettings}
        onClose={onCloseSettings}
      />
    </div>
  );
};
