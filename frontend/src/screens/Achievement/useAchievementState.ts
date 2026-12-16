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
  const [progressState, setProgressState] = useState<{ userId: number; data: AchievementProgress } | null>(null);
  const [errorUserId, setErrorUserId] = useState<number | null>(null);
  const [settledUserId, setSettledUserId] = useState<number | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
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
        setProgressState({ userId, data: result });
        setErrorUserId(null);
        const storageKey = `achievement-badges:${userId}`;
        const spotlightSeenKey = `achievement-spotlight-seen:${userId}`;
        const uniqueAchievements = Array.from(new Set(result.achievements));

        let previouslyKnown: string[] = [];
        try {
          const raw = localStorage.getItem(storageKey);
          if (raw) {
            const parsed: unknown = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              previouslyKnown = parsed.filter((item): item is string => typeof item === 'string');
            }
          }
        } catch {
          // keep empty fallback
        }

        let seenSpotlight: string[] = [];
        try {
          const raw = localStorage.getItem(spotlightSeenKey);
          if (raw) {
            const parsed: unknown = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              seenSpotlight = parsed.filter((item): item is string => typeof item === 'string');
            }
          }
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
      })
      .catch(() => {
        if (active) setErrorUserId(userId);
      })
      .finally(() => {
        if (active) setSettledUserId(userId);
      });
    return () => {
      active = false;
    };
  }, [userId, loadAttempt]);

  const progress = userId && progressState?.userId === userId ? progressState.data : null;
  const loadError = Boolean(userId && errorUserId === userId);
  const progressLoading = Boolean(userId && settledUserId !== userId);

  useEffect(() => {
    if (spotlightQueue.length === 0) return;
    const timer = window.setTimeout(() => {
      setSpotlightQueue((prev) => prev.slice(1));
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [spotlightQueue]);

  const retryLoad = useCallback(() => {
    if (!userId) return;
    setErrorUserId(null);
    setSettledUserId(null);
    setLoadAttempt((value) => value + 1);
  }, [userId]);

  const dismissSpotlight = useCallback(() => {
    setSpotlightQueue((prev) => prev.slice(1));
  }, []);

  const toggleToastEnabled = useCallback(() => {
    const next = !toastEnabled;
    setToastEnabled(next);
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
  }, [toastEnabled]);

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
