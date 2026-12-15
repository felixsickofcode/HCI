import { useEffect, useRef, useState } from 'react';
import { RANK_TIERS } from '../../data/achievements';
import { getAchievementProgress, type AchievementProgress } from '../../lib/api';

const CACHE_TTL_MS = 15_000;
const rankCache = new Map<number, { data: AchievementProgress; fetchedAt: number }>();
const inFlightByUser = new Map<number, Promise<AchievementProgress>>();

export function clearAccountRankCache(userId?: number) {
  if (userId !== undefined) {
    rankCache.delete(userId);
    inFlightByUser.delete(userId);
    return;
  }
  rankCache.clear();
  inFlightByUser.clear();
}

function fetchRankProgress(userId: number, forceRefresh: boolean): Promise<AchievementProgress> {
  if (!forceRefresh) {
    const cached = rankCache.get(userId);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return Promise.resolve(cached.data);
    }
  }
  const existing = inFlightByUser.get(userId);
  if (existing && !forceRefresh) return existing;

  const request = getAchievementProgress()
    .then((data) => {
      rankCache.set(userId, { data, fetchedAt: Date.now() });
      return data;
    })
    .finally(() => {
      if (inFlightByUser.get(userId) === request) {
        inFlightByUser.delete(userId);
      }
    });
  inFlightByUser.set(userId, request);
  return request;
}

export function resolveRank(progress: AchievementProgress | null) {
  const level = progress?.level ?? 0;
  const tier = RANK_TIERS.find((item) => level >= item.minLevel && level <= item.maxLevel) ?? RANK_TIERS[0];
  return {
    level,
    tier,
    title: progress?.rankTitle ?? tier.title,
  };
}

export function useAccountRank(userId: number | undefined, refreshOpen: boolean) {
  const [loaded, setLoaded] = useState<{ userId: number; data: AchievementProgress | null } | null>(() => {
    if (!userId) return null;
    const cached = rankCache.get(userId);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return { userId, data: cached.data };
    }
    return null;
  });
  const prevOpenRef = useRef(refreshOpen);
  const prevUserIdRef = useRef(userId);

  useEffect(() => {
    if (!userId) return;
    const invalidate = () => rankCache.delete(userId);
    window.addEventListener('gamification-toast', invalidate);
    window.addEventListener('lexiease:nav-badges-changed', invalidate);
    return () => {
      window.removeEventListener('gamification-toast', invalidate);
      window.removeEventListener('lexiease:nav-badges-changed', invalidate);
    };
  }, [userId]);

  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    const prevUserId = prevUserIdRef.current;
    prevOpenRef.current = refreshOpen;
    prevUserIdRef.current = userId;

    if (!userId) return;
    const openedMenu = refreshOpen && !wasOpen;
    const userChanged = prevUserId !== userId;
    if (wasOpen && !refreshOpen && !userChanged) {
      return;
    }

    let active = true;
    fetchRankProgress(userId, openedMenu)
      .then((data) => {
        if (active) setLoaded({ userId, data });
      })
      .catch(() => {
        if (active) {
          setLoaded((prev) => (prev?.userId === userId ? prev : { userId, data: null }));
        }
      });
    return () => {
      active = false;
    };
  }, [userId, refreshOpen]);

  const cachedFallback = userId ? rankCache.get(userId)?.data ?? null : null;
  const progress = userId ? (loaded?.userId === userId ? loaded.data : cachedFallback) : null;
  const loading = Boolean(userId && loaded?.userId !== userId && !cachedFallback);
  return { progress, loading };
}
