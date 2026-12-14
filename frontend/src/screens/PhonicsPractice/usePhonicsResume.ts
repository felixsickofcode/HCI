import { useEffect, useRef } from 'react';
import type { usePhonicsLearningSession } from './usePhonicsLearningSession';
import type { usePhonicsLessonState } from './usePhonicsLessonState';

// A result card can resume a missing activity in any lesson of the chapter.
export function usePhonicsResume(
  itemId: string | null,
  learning: Pick<ReturnType<typeof usePhonicsLearningSession>, 'ready' | 'session' | 'markInteracted'>,
  lesson: Pick<ReturnType<typeof usePhonicsLessonState>, 'restoreProgress'>,
  onWordCursor: (id: string) => void,
) {
  const resumed = useRef(false);
  useEffect(() => {
    if (!itemId || !learning.ready || !learning.session || resumed.current) return;
    const session = learning.session;
    const item = session.items.find(item => item.itemId === itemId);
    if (!item || session.status === 'completed') return;
    learning.markInteracted();
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      resumed.current = true;
      lesson.restoreProgress({ currentStep: item.step, currentItemId: item.itemId, completed: false,
        correctItemIds: session.items.filter(item => item.latestValidResult?.outcome === 'correct').map(item => item.itemId),
        viewedItemIds: session.items.filter(item => item.status !== 'not_started').map(item => item.itemId) });
      if (item.step === 5) onWordCursor(item.itemId);
    });
    return () => { cancelled = true; };
  }, [itemId, learning, lesson, onWordCursor]);
}
