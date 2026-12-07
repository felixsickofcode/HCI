import { useCallback, useEffect, useMemo, useState } from 'react';
import { getAchievementProgress, recordLearningEvent, type AuthUser } from '../../lib/api';

/** Bài đã xong của khách (chưa đăng nhập). Gửi lên server rồi xoá khi đăng nhập. */
export const PHONICS_GUEST_PROGRESS_KEY = 'lexiease:phonics:guest-completed';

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

/**
 * Danh sách bài phonics đã hoàn thành.
 * - Đã đăng nhập: server là nguồn đúng (`completedLessons` của `GET /me/achievements`,
 *   ghi bằng sự kiện `lesson_completed` trong usePhonicsTelemetry).
 * - Khách: localStorage. Khi đăng nhập, các bài này được gửi lên tài khoản
 *   (khoá sự kiện cố định nên không ghi trùng) rồi xoá khỏi máy.
 */
export function usePhonicsProgress(user: AuthUser | null) {
  const [guestIds, setGuestIds] = useState<string[]>(readGuest);
  const [account, setAccount] = useState<{ userId: number; ids: string[] } | null>(null);
  const userId = user?.id ?? null;

  useEffect(() => {
    if (userId === null) return;
    let cancelled = false;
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
        setAccount({ userId, ids: [...progress.completedLessons, ...pending] });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const completedLessonIds = useMemo(() => {
    if (userId === null) return guestIds;
    return account?.userId === userId ? account.ids : [];
  }, [account, guestIds, userId]);

  const markCompleted = useCallback(
    (lessonId: string) => {
      if (userId === null) {
        setGuestIds((current) => {
          if (current.includes(lessonId)) return current;
          const next = [...current, lessonId];
          writeGuest(next);
          return next;
        });
        return;
      }
      setAccount((current) => {
        const ids = current?.userId === userId ? current.ids : [];
        return ids.includes(lessonId) ? current : { userId, ids: [...ids, lessonId] };
      });
    },
    [userId],
  );

  return { completedLessonIds, markCompleted };
}
