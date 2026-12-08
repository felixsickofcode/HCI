import { useEffect, useRef } from 'react';
import { recordLearningEvent } from '../lib/api';

/**
 * Tracks active study time (in whole minutes) and reports `phonics_time` events
 * while the tab is visible and the user has interacted within the last 2 minutes.
 */
export function useStudyTimer(enabled: boolean, lessonId: string) {
  const activeSinceRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled) return;
    let lastInteraction = Date.now();
    activeSinceRef.current = lastInteraction;
    const activity = () => {
      lastInteraction = Date.now();
    };
    const names = ['pointerdown', 'keydown', 'touchstart'];
    names.forEach((name) => window.addEventListener(name, activity, { passive: true }));

    const timer = window.setInterval(() => {
      const now = Date.now();
      const elapsed = Math.floor((now - lastInteraction) / 1000);
      if (document.visibilityState === 'visible' && elapsed < 120) {
        const minutes = Math.floor((now - activeSinceRef.current) / 60_000);
        if (minutes > 0) {
          activeSinceRef.current += minutes * 60_000;
          void recordLearningEvent({
            eventKey: `phonics:${lessonId}:${crypto.randomUUID()}`,
            eventType: 'phonics_time',
            lessonId,
            durationSeconds: minutes * 60,
          }).catch(() => undefined);
        }
      } else {
        activeSinceRef.current = now;
      }
    }, 15_000);

    return () => {
      window.clearInterval(timer);
      names.forEach((name) => window.removeEventListener(name, activity));
    };
  }, [enabled, lessonId]);
}
