import { preloadPhonicsSpeech } from '../../hooks/usePhonicsAudio';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { Bai01Lesson } from '../../types/phonics';
import type { WordReadingInitialResult } from '../../types/word-reading';
import type { usePhonicsLearningSession } from './usePhonicsLearningSession';
import type { usePhonicsLessonState } from './usePhonicsLessonState';

type SessionState = ReturnType<typeof usePhonicsLearningSession>;
type LessonState = ReturnType<typeof usePhonicsLessonState>;

export function useReturnFocus(isOpen: boolean, triggerRef: RefObject<HTMLButtonElement | null>) {
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (isOpen) { wasOpenRef.current = true; return; }
    if (wasOpenRef.current) { wasOpenRef.current = false; triggerRef.current?.focus(); }
  }, [isOpen, triggerRef]);
}

/** Restore a persisted snapshot, then record checkpoints without treating views as answers. */
export function usePhonicsLearningTracking(learning: SessionState, lesson: LessonState, lessonData: Bai01Lesson, paused = false) {
  const [hydratedSession, setHydratedSession] = useState<string | null>(null);
  const [wordCursor, setWordCursor] = useState('');
  useEffect(() => {
    if (!learning.ready || !learning.session || hydratedSession === learning.session.sessionId) return;
    const snapshot = learning.session;
    let cancelled = false;
    // Session data arrives asynchronously; restore all React state together.
    void Promise.resolve().then(() => {
      if (cancelled) return;
      if (!learning.interacted.current) {
        lesson.restoreProgress({
          currentStep: snapshot.status === 'completed' ? 5 : snapshot.currentStep,
          currentItemId: snapshot.currentItemId,
          completed: snapshot.status === 'completed',
          correctItemIds: snapshot.items.filter((item) => item.latestValidResult?.outcome === 'correct').map((item) => item.itemId),
          viewedItemIds: snapshot.items.filter((item) => item.status !== 'not_started').map((item) => item.itemId),
        });
      }
      setHydratedSession(snapshot.sessionId);
    });
    return () => { cancelled = true; };
  }, [hydratedSession, learning.ready, learning.session, learning.interacted, lesson]);

  useEffect(() => {
    if (lesson.step5Completed || paused) return;
    if (!learning.interacted.current && (!learning.ready || hydratedSession !== learning.sessionId)) return;
    let itemId: string | undefined;
    if (lesson.currentStep === 1) {
      const sound = lessonData.step1.sounds[lesson.step1Screen];
      if (sound) {
        itemId = `step1:sound:${sound.symbol}`;
        void learning.recordAction(itemId, 'viewed');
      } else {
        for (const tone of lessonData.step1.tones) void learning.recordAction(`step1:tone:${tone.name}`, 'viewed');
        itemId = lessonData.step1.tones[0] && `step1:tone:${lessonData.step1.tones[0].name}`;
      }
    } else if (lesson.currentStep === 2) {
      itemId = `step2:${lessonData.step2.examples[lesson.step2Example]?.result}`;
      void learning.recordAction(itemId, 'viewed');
    } else if (lesson.currentStep === 3) itemId = `step3:${lessonData.step3.items[lesson.step3Exercise]?.word}`;
    else if (lesson.currentStep === 4) itemId = `step4:${lessonData.step4.items[lesson.step4Item]?.answer}`;
    else itemId = wordCursor || (learning.session?.currentItemId?.startsWith('step5:') ? learning.session.currentItemId : learning.catalog?.items[0]?.id);
    if (itemId) learning.recordCursor(itemId);
  }, [hydratedSession, learning, lesson.currentStep, lesson.step1Screen, lesson.step2Example, lesson.step3Exercise, lesson.step4Item, lesson.step5Completed, lessonData, wordCursor, paused]);
  const wordResults = useMemo<Record<string, WordReadingInitialResult>>(() => Object.fromEntries(
    (learning.session?.items ?? []).filter((item) => item.step === 5).map((item) => [item.itemId, {
      outcome: item.latestResult?.outcome === 'matched' || item.latestResult?.outcome === 'not_matched' || item.latestResult?.outcome === 'unclear' ? item.latestResult.outcome : undefined,
      transcript: item.latestResult?.transcript,
      skipped: item.status === 'skipped',
    }]),
  ), [learning.session?.items]);
  return { wordCursor, wordResults, setWordCursor };
}

export function usePhonicsSpeechPreload(enabled: boolean, lesson: LessonState, lessonData: Bai01Lesson) {
  const { currentStep, step1Screen, step3Exercise, step4Item } = lesson;
  useEffect(() => {
    if (!enabled) return;
    if (currentStep === 1) {
      const sound = lessonData.step1.sounds[step1Screen];
      if (sound?.readAs) preloadPhonicsSpeech([sound.readAs]);
    } else if (currentStep === 3) {
      const item = lessonData.step3.items[step3Exercise];
      if (item?.word) preloadPhonicsSpeech([item.word]);
    } else if (currentStep === 4) {
      const item = lessonData.step4.items[step4Item];
      if (item?.answer) preloadPhonicsSpeech([item.answer]);
    }
  }, [enabled, currentStep, step1Screen, step3Exercise, step4Item, lessonData]);
}
