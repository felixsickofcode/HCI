import { useEffect, useState } from 'react';
import { RANK_TIERS } from '../../data/achievements';
import { getAchievementProgress, type AchievementProgress } from '../../lib/api';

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
  const [loaded, setLoaded] = useState<{ userId: number; data: AchievementProgress | null } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    getAchievementProgress()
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

  const progress = userId && loaded?.userId === userId ? loaded.data : null;
  const loading = Boolean(userId && loaded?.userId !== userId);
  return { progress, loading };
}
