import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ACHIEVEMENT_TOAST_ENABLED_KEY,
  BADGE_INFO,
  isAchievementNotificationsEnabled,
} from '../../data/achievements';
import { getAchievementProgress, type AchievementProgress } from '../../lib/api';

const shownSpotlightKeysInSession = new Set<string>();

export function useAchievementState(
  userId: number | undefined,
  onSpotlightFirstBadge: (key: string) => void,
) {
  const [progress, setProgress] = useState<AchievementProgress | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [progressLoading, setProgressLoading] = useState(true);
  const [spotlightQueue, setSpotlightQueue] = useState<string[]>([]);
  const [toastEnabled, setToastEnabled] = useState(() => {
    try {
      return localStorage.getItem(ACHIEVEMENT_TOAST_ENABLED_KEY) !== 'false';
    } catch {
      return true;
    }
  });

  const onSpotlightRef = useRef(onSpotlightFirstBadge);
  useEffect(() => {
    onSpotlightRef.current = onSpotlightFirstBadge;
  }, [onSpotlightFirstBadge]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    getAchievementProgress()
      .then((result) => {
        if (!active) return;
        setProgress(result);
        const storageKey = `achievement-badges:${userId}`;
        const spotlightSeenKey = `achievement-spotlight-seen:${userId}`;
        const uniqueAchievements = Array.from(new Set(result.achievements));

        let previouslyKnown: string[] = [];
        try {
          const raw = localStorage.getItem(storageKey);
          if (raw) previouslyKnown = JSON.parse(raw) as string[];
        } catch {
          // keep empty fallback
        }

        let seenSpotlight: string[] = [];
        try {
          const raw = localStorage.getItem(spotlightSeenKey);
          if (raw) seenSpotlight = JSON.parse(raw) as string[];
        } catch {
          // keep empty fallback
        }
        const seenSet = new Set(seenSpotlight);
        const unseenForSpotlight = uniqueAchievements.filter(
          (key) => Boolean(BADGE_INFO[key]) && !seenSet.has(key) && !shownSpotlightKeysInSession.has(`${userId}:${key}`),
        );

        try {
          localStorage.setItem(storageKey, JSON.stringify(Array.from(new Set([...previouslyKnown, ...uniqueAchievements]))));
          localStorage.setItem(spotlightSeenKey, JSON.stringify(Array.from(new Set([...seenSpotlight, ...uniqueAchievements]))));
        } catch {
          // ignore storage errors
        }
        unseenForSpotlight.forEach((key) => shownSpotlightKeysInSession.add(`${userId}:${key}`));

        if (isAchievementNotificationsEnabled() && unseenForSpotlight.length > 0) {
          setSpotlightQueue(unseenForSpotlight);
          onSpotlightRef.current(unseenForSpotlight[0]);
        }
        setLoadError(false);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setProgressLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (spotlightQueue.length === 0) return;
    const timer = window.setTimeout(() => {
      setSpotlightQueue((prev) => prev.slice(1));
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [spotlightQueue]);

  const retryLoad = useCallback(() => {
    setLoadError(false);
    setProgressLoading(true);
    getAchievementProgress()
      .then(setProgress)
      .catch(() => setLoadError(true))
      .finally(() => setProgressLoading(false));
  }, []);

  const dismissSpotlight = useCallback(() => {
    setSpotlightQueue((prev) => prev.slice(1));
  }, []);

  const toggleToastEnabled = useCallback(() => {
    setToastEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ACHIEVEMENT_TOAST_ENABLED_KEY, String(next));
        if (!next) {
          localStorage.removeItem('lexiease:nav-dot:achievement');
          window.dispatchEvent(new Event('lexiease:nav-badges-changed'));
        }
        window.dispatchEvent(new Event('lexiease:achievement-notifications-changed'));
      } catch {
        // ignore storage errors
      }
      if (!next) {
        setSpotlightQueue([]);
      }
      return next;
    });
  }, []);

  return {
    progress,
    loadError,
    progressLoading,
    spotlightQueue,
    toastEnabled,
    retryLoad,
    dismissSpotlight,
    toggleToastEnabled,
  };
}
