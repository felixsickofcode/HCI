import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, FeedbackBanner } from '../../components/common';
import { ElkoninExercise, type ElkoninExerciseHandle, type ElkoninItem } from '../../components/phonics';
import { useAuth } from '../../context/auth-context';
import { preloadPhonicsSpeech, usePhonicsAudio } from '../../hooks/usePhonicsAudio';
import { useStudyTimer } from '../../hooks/useStudyTimer';
import { recordLearningEvent } from '../../lib/api';
import { PhonicsSettingsSidebar } from './components/PhonicsSettingsSidebar';
import { PhonicsShell } from './components/PhonicsShell';
import { Step4QuizSection } from './components/Step4QuizSection';
import { ToneQuizSection, type ToneQuizResult } from './components/ToneQuizSection';
import {
  PRACTICE_MODE_LABELS,
  PRACTICE_TONE_OPTIONS,
  PRACTICE_WORDS,
  type PracticeMode,
  type PracticeToneValue,
  type QuestionKind,
} from './freePracticeData';
import { mergeLessonStars, usePhonicsChapterData } from './useChapterSummary';
import type { Step4AttemptResult } from './usePhonicsLessonState';
import { usePhonicsProgress } from './usePhonicsProgress';

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

const KBD_SECONDARY =
  '-me-1 inline-flex h-6 min-w-[24px] items-center justify-center rounded-control bg-surface-container-highest dark:bg-white/[0.12] px-1.5 font-label text-sm font-emphasis leading-none text-on-surface-variant';

const KBD_PRIMARY =
  '-me-1 inline-flex h-6 min-w-[24px] items-center justify-center rounded-control bg-primary-container px-1.5 font-label text-sm font-emphasis leading-none text-on-primary';

function emitToast(detail: { kind: 'success' | 'encouragement' | 'achievement'; title: string; message: string; xpGained?: number }) {
  window.dispatchEvent(new CustomEvent('gamification-toast', { detail }));
}

function fastCloseQuestionToasts() {
  window.dispatchEvent(new Event('gamification-toast-fast-close'));
}

export function FreePracticeView() {
  const { user } = useAuth();
  const { isPlaying, activeUrl, playAudio, stop, lastNotification, clearNotification } = usePhonicsAudio();
  useStudyTimer(Boolean(user), 'free-practice');

  const { completedLessonIds: progressCompletedIds, lessonStars } = usePhonicsProgress(user);
  const { completedLessonIds: chapterCompletedIds, derivedLessonStars } = usePhonicsChapterData(user?.id ?? null, '');
  const mergedLessonStars = useMemo(
    () => mergeLessonStars(derivedLessonStars, lessonStars),
    [derivedLessonStars, lessonStars],
  );
  const completedLessonIds = useMemo(
    () => [...new Set([...chapterCompletedIds, ...progressCompletedIds, ...Object.keys(mergedLessonStars)])],
    [chapterCompletedIds, mergedLessonStars, progressCompletedIds],
  );

  const [settingsPanelOpen, setSettingsPanelOpen] = useState(false);
  const [mode, setMode] = useState<PracticeMode>('all');
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);

  const [listenResult, setListenResult] = useState<Step4AttemptResult | undefined>(undefined);
  const [toneResult, setToneResult] = useState<ToneQuizResult | undefined>(undefined);
  const [blendState, setBlendState] = useState({ isReady: false, isCorrect: false, isAnswered: false });
  const [bannerFeedback, setBannerFeedback] = useState<{ id: number; type: 'correct' | 'tryAgain'; message: string } | null>(null);
  const feedbackSeqRef = useRef(0);
  const elkoninRef = useRef<ElkoninExerciseHandle>(null);

  useEffect(() => () => {
    stop();
    fastCloseQuestionToasts();
  }, [stop]);

  const currentWord = PRACTICE_WORDS[index % PRACTICE_WORDS.length];
  useEffect(() => {
    preloadPhonicsSpeech([currentWord.word]);
  }, [currentWord]);

  const currentKind: QuestionKind = useMemo(() => {
    if (mode !== 'all') return mode;
    const cycle: QuestionKind[] = ['listen_pick', 'blend_word', 'pick_tone'];
    return cycle[index % cycle.length];
  }, [index, mode]);

  const isAnswered =
    currentKind === 'listen_pick'
      ? Boolean(listenResult)
      : currentKind === 'blend_word'
        ? blendState.isAnswered
        : Boolean(toneResult);

  const playCurrent = useCallback(
    (slow = false) => {
      clearNotification();
      playAudio('/assets/audio/silence.wav', { slow, text: currentWord.word });
    },
    [clearNotification, currentWord.word, playAudio],
  );

  const markCorrect = useCallback(
    (replayAudio = true) => {
      setScore((s) => s + 1);
      setStreak((st) => st + 1);
      setBannerFeedback({ id: ++feedbackSeqRef.current, type: 'correct', message: 'Đúng rồi!' });
      if (replayAudio) {
        playAudio('/assets/audio/silence.wav', { text: currentWord.word });
      }

      if (user) {
        void recordLearningEvent({
          eventKey: `practice:${currentWord.id}:${currentKind}:${Date.now()}`,
          eventType: 'practice_completed',
        })
          .then((res) => {
            emitToast({
              kind: 'success',
              title: 'Chính xác!',
              message: 'Bạn đang tích lũy thêm kinh nghiệm và thời gian luyện tập.',
              xpGained: res.accepted && res.awardedXp > 0 ? res.awardedXp : undefined,
            });
          })
          .catch(() => undefined);
      } else {
        emitToast({
          kind: 'success',
          title: 'Chính xác!',
          message: 'Bạn làm rất tốt! Đăng nhập để lưu điểm kinh nghiệm nhé.',
        });
      }
    },
    [currentKind, currentWord.id, currentWord.word, playAudio, user],
  );

  const markWrong = useCallback(
    (replayAudio = true) => {
      setStreak(0);
      setBannerFeedback({
        id: ++feedbackSeqRef.current,
        type: 'tryAgain',
        message: `Chưa đúng — đáp án đúng là “${currentWord.word}”.`,
      });
      if (replayAudio) {
        playAudio('/assets/audio/silence.wav', { slow: true, text: currentWord.word });
      }
      emitToast({
        kind: 'encouragement',
        title: 'Chưa khớp lần này',
        message: `Đáp án đúng là “${currentWord.word}”.`,
      });
    },
    [currentWord.word, playAudio],
  );

  const handleChooseListen = useCallback(
    (option: string) => {
      if (listenResult) return;
      const correct = option === currentWord.word;
      setListenResult({ chosen: option, correct });
      if (correct) markCorrect();
      else markWrong();
    },
    [currentWord.word, listenResult, markCorrect, markWrong],
  );

  const handleChooseTone = useCallback(
    (tone: PracticeToneValue) => {
      if (toneResult) return;
      const correct = tone === currentWord.tone;
      setToneResult({ chosen: tone, correct });
      if (correct) markCorrect();
      else markWrong();
    },
    [currentWord.tone, markCorrect, markWrong, toneResult],
  );

  const handleBlendStateChange = useCallback(
    (state: { isReady: boolean; isCorrect: boolean; isAnswered: boolean }) => {
      setBlendState(state);
    },
    [],
  );

  const handleBlendFeedback = useCallback(
    (correct: boolean) => {
      if (correct) markCorrect(false);
      else markWrong(false);
    },
    [markCorrect, markWrong],
  );

  const resetQuestionState = useCallback(() => {
    stop();
    clearNotification();
    fastCloseQuestionToasts();
    setListenResult(undefined);
    setToneResult(undefined);
    setBlendState({ isReady: false, isCorrect: false, isAnswered: false });
    setBannerFeedback(null);
  }, [clearNotification, stop]);

  const handleNext = useCallback(() => {
    resetQuestionState();
    setIndex((i) => (i + 1) % PRACTICE_WORDS.length);
  }, [resetQuestionState]);

  const handleChangeMode = useCallback(
    (nextMode: PracticeMode) => {
      if (nextMode === mode) return;
      resetQuestionState();
      setMode(nextMode);
    },
    [mode, resetQuestionState],
  );

  const listenItems = useMemo(
    () => [
      {
        heard: currentWord.word,
        tone: currentWord.tone === 'ngang' ? null : currentWord.tone,
        audio: '/assets/audio/silence.wav',
        answer: currentWord.word,
        options: currentWord.options,
      },
    ],
    [currentWord.options, currentWord.tone, currentWord.word],
  );

  const elkoninItem: ElkoninItem = useMemo(
    () => ({
      word: currentWord.word,
      audio: '/assets/audio/silence.wav',
      consonant: currentWord.parts[0],
      vowel: currentWord.parts[1],
      tone: currentWord.tone === 'ngang' ? null : currentWord.tone,
      chips: currentWord.chips,
    }),
    [currentWord],
  );

  // Phím tắt: Space nghe lại, 1–3/1–5 chọn đáp án, Enter kiểm tra (Ghép âm), ArrowRight sang câu tiếp theo.
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const isSpace = event.code === 'Space';
      const digit = Number(event.key);
      const isDigit = Number.isInteger(digit) && digit >= 1 && digit <= 5;
      if (!isSpace && !isDigit && event.key !== 'Enter' && event.key !== 'ArrowRight') return;

      const target = event.target;
      if (target instanceof HTMLElement) {
        if (target.isContentEditable || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return;
        if (target.tagName === 'INPUT') {
          const type = (target as HTMLInputElement).type.toLowerCase();
          if (event.key === 'ArrowRight') return;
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
        event.preventDefault();
        event.stopPropagation();
        playCurrent(false);
        return;
      }

      if (isDigit && !isAnswered) {
        if (currentKind === 'listen_pick' && digit <= currentWord.options.length) {
          event.preventDefault();
          event.stopPropagation();
          handleChooseListen(currentWord.options[digit - 1]);
        } else if (currentKind === 'pick_tone' && digit <= PRACTICE_TONE_OPTIONS.length) {
          event.preventDefault();
          event.stopPropagation();
          handleChooseTone(PRACTICE_TONE_OPTIONS[digit - 1].value);
        }
        return;
      }

      if (event.key === 'Enter' && currentKind === 'blend_word' && blendState.isReady && !blendState.isAnswered) {
        event.preventDefault();
        event.stopPropagation();
        elkoninRef.current?.checkAnswer();
        return;
      }

      if (event.key === 'ArrowRight' && isAnswered) {
        event.preventDefault();
        event.stopPropagation();
        handleNext();
      }
    };

    window.addEventListener('keydown', handleShortcut, { capture: true });
    return () => window.removeEventListener('keydown', handleShortcut, { capture: true });
  }, [
    blendState.isAnswered,
    blendState.isReady,
    currentKind,
    currentWord.options,
    handleChooseListen,
    handleChooseTone,
    handleNext,
    isAnswered,
    playCurrent,
  ]);

  const activeBanner = lastNotification
    ? {
        key: `hint:${lastNotification}`,
        type: 'hint' as const,
        message: lastNotification,
        onDismiss: clearNotification,
      }
    : bannerFeedback
      ? {
          key: `feedback:${bannerFeedback.id}`,
          type: bannerFeedback.type,
          message: bannerFeedback.message,
          onDismiss: () => setBannerFeedback(null),
        }
      : null;

  const checkDisabled = !blendState.isReady || blendState.isAnswered;
  const nextDisabled = !isAnswered;

  return (
    <PhonicsShell
      fullHeightDesktop
      completedLessonIds={completedLessonIds}
      lessonStars={mergedLessonStars}
      mainClassName="px-4 sm:px-6 lg:px-8 pt-0 pb-4 flex flex-col gap-1 xl:h-full justify-between"
      topBarCenter={
        activeBanner ? (
          <div className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 max-w-[min(32rem,calc(100%-6rem))]">
            <FeedbackBanner
              key={activeBanner.key}
              type={activeBanner.type}
              message={activeBanner.message}
              onDismiss={activeBanner.onDismiss}
              className="pointer-events-auto animate-ui-enter"
            />
          </div>
        ) : null
      }
      topBarRight={
        <Button
          type="button"
          variant="ghost"
          size="sm"
          icon="tune"
          onClick={() => setSettingsPanelOpen((prev) => !prev)}
          aria-pressed={settingsPanelOpen}
          aria-controls="phonics-settings-panel"
          aria-label="Tuỳ chỉnh giao diện và âm thanh"
          className="h-11 w-11 shrink-0 !p-0 md:hidden"
        />
      }
      rightSidebar={
        <PhonicsSettingsSidebar
          open={settingsPanelOpen}
          onToggle={() => setSettingsPanelOpen((prev) => !prev)}
          onClose={() => setSettingsPanelOpen(false)}
        />
      }
    >
      <div className="mx-auto w-full max-w-6xl shrink-0">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-2">
          <h1 className="font-headline text-3xl sm:text-4xl font-bold tracking-display text-on-surface leading-tight">
            Luyện tập tự do
          </h1>
          <div className="flex flex-wrap items-center gap-2.5" aria-label="Thống kê buổi luyện tập">
            <span className="inline-flex items-center gap-1.5 rounded-card bg-surface-container-lowest px-3.5 py-2 font-label text-sm font-strong text-on-surface shadow-ui-float">
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">check_circle</span>
              Đúng: {score}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-card bg-surface-container-lowest px-3.5 py-2 font-label text-sm font-strong text-on-surface shadow-ui-float">
              <span className="material-symbols-outlined text-[18px] text-tertiary [font-variation-settings:'FILL'_1]" aria-hidden="true">local_fire_department</span>
              Chuỗi: {streak}
            </span>
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-2 py-1.5">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Chọn dạng bài luyện tập">
            {(Object.keys(PRACTICE_MODE_LABELS) as PracticeMode[]).map((item) => {
              const active = mode === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleChangeMode(item)}
                  className={`min-h-[44px] whitespace-nowrap rounded-full px-4 py-2 font-label text-sm font-emphasis transition-colors active:scale-press motion-reduce:transition-none ${FOCUS_RING} ${
                    active
                      ? 'bg-on-surface text-surface'
                      : 'bg-surface-container-low text-on-surface hover:bg-surface-container dark:hover:bg-white/[0.08]'
                  }`}
                >
                  {PRACTICE_MODE_LABELS[item]}
                </button>
              );
            })}
          </div>
          {mode === 'all' && (
            <span className="inline-flex min-h-[36px] items-center rounded-full bg-primary-fixed px-3.5 py-1 font-label text-sm font-strong text-on-primary-fixed">
              {PRACTICE_MODE_LABELS[currentKind]}
            </span>
          )}
        </div>
      </div>

      <section className="relative w-full max-w-6xl mx-auto flex-1 min-h-0 my-1 flex flex-col xl:overflow-y-auto">
        <div className="flex-1 min-h-0">
          {currentKind === 'listen_pick' && (
            <Step4QuizSection
              items={listenItems}
              step4Item={0}
              currentResult={listenResult}
              isPlaying={isPlaying && (activeUrl === currentWord.word || activeUrl === '/assets/audio/silence.wav')}
              activeUrl={activeUrl}
              onPlayAudio={() => playCurrent(false)}
              onChoose={handleChooseListen}
              onAdvance={handleNext}
              hideAdvanceButton
              hideProgressPill
              replayShortcut="Space"
            />
          )}

          {currentKind === 'blend_word' && (
            <ElkoninExercise
              key={`free-blend-${index}-${currentWord.id}`}
              ref={elkoninRef}
              item={elkoninItem}
              exerciseIndex={index}
              isPlaying={isPlaying && (activeUrl === currentWord.word || activeUrl === '/assets/audio/silence.wav')}
              hideInlineFeedback
              onReplay={(_audio, _text, automatic) => {
                if (!automatic) playCurrent(false);
              }}
              onStateChange={handleBlendStateChange}
              onAnswerFeedback={handleBlendFeedback}
            />
          )}

          {currentKind === 'pick_tone' && (
            <ToneQuizSection
              word={currentWord.word}
              baseWithoutTone={currentWord.baseWithoutTone}
              expectedTone={currentWord.tone}
              currentResult={toneResult}
              isPlaying={isPlaying && (activeUrl === currentWord.word || activeUrl === '/assets/audio/silence.wav')}
              onPlayAudio={() => playCurrent(false)}
              onChoose={handleChooseTone}
              replayShortcut="Space"
            />
          )}
        </div>

        <nav className="w-full mt-auto pt-3 flex flex-wrap items-center justify-between gap-3 shrink-0 select-none" aria-label="Điều hướng luyện tập">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              icon="slow_motion_video"
              iconPosition="left"
              onClick={() => playCurrent(true)}
            >
              Nghe chậm
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              icon="skip_next"
              iconPosition="right"
              onClick={handleNext}
            >
              Đổi câu khác
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {currentKind === 'blend_word' && (
              <Button
                type="button"
                variant="primary"
                size="lg"
                aria-label="Kiểm tra"
                title="Kiểm tra (phím Enter)"
                onClick={() => elkoninRef.current?.checkAnswer()}
                disabled={checkDisabled}
              >
                <span>Kiểm tra</span>
                <kbd className={!checkDisabled ? KBD_PRIMARY : KBD_SECONDARY} aria-hidden="true">
                  ↵
                </kbd>
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="lg"
              aria-label="Câu tiếp theo"
              title="Câu tiếp theo (phím mũi tên phải)"
              onClick={handleNext}
              disabled={nextDisabled}
            >
              <span>Câu tiếp theo</span>
              <kbd className={!nextDisabled ? KBD_PRIMARY : KBD_SECONDARY} aria-hidden="true">
                →
              </kbd>
            </Button>
          </div>
        </nav>
      </section>
    </PhonicsShell>
  );
}
