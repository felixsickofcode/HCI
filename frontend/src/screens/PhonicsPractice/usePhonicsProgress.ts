import { useCallback, useEffect, useMemo, useState } from 'react';
import type { LessonStars } from '../../data/lessons/phonicsWorlds';
import { getAchievementProgress, recordLearningEvent, type AuthUser } from '../../lib/api';

/** Bài đã xong của khách (chưa đăng nhập). Gửi lên server rồi xoá khi đăng nhập. */
export const PHONICS_GUEST_PROGRESS_KEY = 'lexiease:phonics:guest-completed';

/** Số sao (1–3) đạt được theo từng bài của khách. Gộp vào tài khoản khi đăng nhập. */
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

function mergeStarMaps(
  base: Record<string, LessonStars>,
  incoming: Record<string, LessonStars>,
): Record<string, LessonStars> {
  const next: Record<string, LessonStars> = { ...base };
  for (const [lessonId, stars] of Object.entries(incoming)) {
    const current = next[lessonId] ?? 0;
    if (stars > current) next[lessonId] = stars;
  }
  return next;
}

/**
 * Danh sách bài phonics đã hoàn thành và số sao (1–3) theo từng bài.
 * - Đã đăng nhập: server là nguồn đúng (`completedLessons` của `GET /me/achievements`,
 *   ghi bằng sự kiện `lesson_completed` trong usePhonicsTelemetry).
 * - Khách: localStorage. Khi đăng nhập, các bài này được gửi lên tài khoản
 *   (khoá sự kiện cố định nên không ghi trùng) rồi xoá khỏi máy.
 */
export function usePhonicsProgress(user: AuthUser | null) {
  const [guestIds, setGuestIds] = useState<string[]>(readGuest);
  const [guestStars, setGuestStars] = useState<Record<string, LessonStars>>(() => readStars(PHONICS_STARS_GUEST_KEY));
  const [account, setAccount] = useState<{ userId: number; ids: string[] } | null>(null);
  const [accountStars, setAccountStars] = useState<{ userId: number; stars: Record<string, LessonStars> } | null>(null);
  const userId = user?.id ?? null;

  useEffect(() => {
    if (userId === null) return;
    let cancelled = false;

    const userStarsKey = starsStorageKey(userId);
    const existingUserStars = readStars(userStarsKey);
    const pendingGuestStars = readStars(PHONICS_STARS_GUEST_KEY);
    const mergedStars = mergeStarMaps(existingUserStars, pendingGuestStars);
    if (Object.keys(pendingGuestStars).length > 0) {
      writeStars(userStarsKey, mergedStars);
      writeStars(PHONICS_STARS_GUEST_KEY, {});
    }

    getAchievementProgress()
      .then((progress) => {
        if (cancelled) return;
        const pending = readGuest().filter((id) => !progress.completedLessons.includes(id));
        pending.forEach((lessonId) => {
          void recordLearningEvent({
            eventKey: `lesson:${lessonId}:completed`,
            eventType: 'lesson_completed',
            lessonId,
          }).catch(() => undefined);
        });
        writeGuest([]);
        setGuestIds([]);
        setGuestStars({});
        setAccount({ userId, ids: [...progress.completedLessons, ...pending] });
        setAccountStars({ userId, stars: mergedStars });
      })
      .catch(() => {
        if (cancelled) return;
        setGuestStars({});
        setAccountStars({ userId, stars: mergedStars });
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
    return accountStars?.userId === userId ? accountStars.stars : {};
  }, [accountStars, guestStars, userId]);

  const markCompleted = useCallback(
    (lessonId: string, stars?: LessonStars) => {
      if (userId === null) {
        setGuestIds((current) => {
          if (current.includes(lessonId)) return current;
          const next = [...current, lessonId];
          writeGuest(next);
          return next;
        });
        if (stars !== undefined) {
          setGuestStars((current) => {
            const existing = current[lessonId] ?? 0;
            if (stars <= existing) return current;
            const next = { ...current, [lessonId]: stars };
            writeStars(PHONICS_STARS_GUEST_KEY, next);
            return next;
          });
        }
        return;
      }

      setAccount((current) => {
        const ids = current?.userId === userId ? current.ids : [];
        return ids.includes(lessonId) ? current : { userId, ids: [...ids, lessonId] };
      });
      if (stars !== undefined) {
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
      }
    },
    [userId],
  );

  return { completedLessonIds, lessonStars, markCompleted };
}
