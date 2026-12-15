import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LessonStars } from '../../data/lessons/phonicsWorlds';
import { getAchievementProgress, recordLearningEvent, type AuthUser } from '../../lib/api';

/** Bài đã xong của khách (chưa đăng nhập). */
export const PHONICS_GUEST_PROGRESS_KEY = 'lexiease:phonics:guest-completed';

/** Số sao (1–3) đạt được theo từng bài của khách. */
export const PHONICS_STARS_GUEST_KEY = 'lexiease:phonics:stars:guest';

export function starsStorageKey(userId: number | null): string {
  return userId === null ? PHONICS_STARS_GUEST_KEY : `lexiease:phonics:stars:user:${userId}`;
}

function readGuest(): string[] {
  try {
    const raw = localStorage.getItem(PHONICS_GUEST_PROGRESS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function writeGuest(ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(PHONICS_GUEST_PROGRESS_KEY, JSON.stringify(ids));
    else localStorage.removeItem(PHONICS_GUEST_PROGRESS_KEY);
  } catch {
    // Không lưu được thì vẫn hiện tiến trình trong phiên này.
  }
}

function isValidStars(value: unknown): value is LessonStars {
  return value === 1 || value === 2 || value === 3;
}

function readStars(key: string): Record<string, LessonStars> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, LessonStars> = {};
    for (const [lessonId, stars] of Object.entries(parsed as Record<string, unknown>)) {
      if (isValidStars(stars)) result[lessonId] = stars;
    }
    return result;
  } catch {
    return {};
  }
}

function writeStars(key: string, starsMap: Record<string, LessonStars>) {
  try {
    if (Object.keys(starsMap).length > 0) {
      localStorage.setItem(key, JSON.stringify(starsMap));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Không lưu được thì vẫn giữ trong bộ nhớ phiên hiện tại.
  }
}

/**
 * Dấu thưởng theo cơ chế cũ và số sao (1–3) theo từng bài.
 * Bài đủ bằng chứng qua nhiều lượt dùng sự kiện lesson_completed idempotent hiện có.
 * Kết quả khách giữ riêng trên máy, không tự nhập vào tài khoản khi đăng nhập.
 */
export function usePhonicsProgress(user: AuthUser | null) {
  const [guestIds, setGuestIds] = useState<string[]>(readGuest);
  const [guestStars, setGuestStars] = useState<Record<string, LessonStars>>(() => readStars(PHONICS_STARS_GUEST_KEY));
  const [account, setAccount] = useState<{ userId: number; ids: string[] } | null>(null);
  const [accountStars, setAccountStars] = useState<{ userId: number; stars: Record<string, LessonStars> } | null>(null);
  const userId = user?.id ?? null;
  const known = useRef(new Set<string>());
  const awarding = useRef(new Map<string, Promise<void>>());

  useEffect(() => {
    if (userId === null) return;
    let cancelled = false;
    const userStarsKey = starsStorageKey(userId);

    getAchievementProgress()
      .then((progress) => {
        if (cancelled) return;
        progress.completedLessons.forEach((id) => known.current.add(`${userId}:${id}`));
        setAccount((current) => ({
          userId,
          ids: [...new Set([...progress.completedLessons, ...(current?.userId === userId ? current.ids : [])])],
        }));
        setAccountStars({ userId, stars: readStars(userStarsKey) });
      })
      .catch(() => {
        if (cancelled) return;
        setAccountStars({ userId, stars: readStars(userStarsKey) });
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const completedLessonIds = useMemo(() => {
    if (userId === null) return guestIds;
    return account?.userId === userId ? account.ids : [];
  }, [account, guestIds, userId]);

  const lessonStars = useMemo(() => {
    if (userId === null) return guestStars;
    return accountStars?.userId === userId ? accountStars.stars : readStars(starsStorageKey(userId));
  }, [accountStars, guestStars, userId]);

  const saveLessonStars = useCallback(
    (lessonId: string, stars: LessonStars) => {
      if (userId === null) {
        setGuestStars((current) => {
          const existing = current[lessonId] ?? 0;
          if (stars <= existing) return current;
          const next = { ...current, [lessonId]: stars };
          writeStars(PHONICS_STARS_GUEST_KEY, next);
          return next;
        });
        return;
      }
      const key = starsStorageKey(userId);
      setAccountStars((current) => {
        const base = current?.userId === userId ? current.stars : readStars(key);
        const existing = base[lessonId] ?? 0;
        if (stars <= existing && current?.userId === userId) return current;
        const best = Math.max(existing, stars) as LessonStars;
        const next = { ...base, [lessonId]: best };
        writeStars(key, next);
        return { userId, stars: next };
      });
    },
    [userId],
  );

  const markCompleted = useCallback(
    (lessonId: string, stars?: LessonStars): Promise<void> => {
      if (stars !== undefined) {
        saveLessonStars(lessonId, stars);
      }
      if (userId === null) {
        setGuestIds((current) => {
          if (current.includes(lessonId)) return current;
          const next = [...current, lessonId];
          writeGuest(next);
          return next;
        });
        return Promise.resolve();
      }
      const key = `${userId}:${lessonId}`;
      if (known.current.has(key)) return Promise.resolve();
      const existing = awarding.current.get(key);
      if (existing) return existing;
      const work = recordLearningEvent({
        eventKey: `lesson:${lessonId}:completed`,
        eventType: 'lesson_completed',
        lessonId,
      })
        .then(() => {
          known.current.add(key);
          setAccount((current) => ({
            userId,
            ids: [...new Set([...(current?.userId === userId ? current.ids : []), lessonId])],
          }));
        })
        .finally(() => {
          awarding.current.delete(key);
        });
      awarding.current.set(key, work);
      return work;
    },
    [saveLessonStars, userId],
  );

  return { completedLessonIds, lessonStars, saveLessonStars, markCompleted };
}
