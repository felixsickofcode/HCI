import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
 * Dấu thưởng theo cơ chế cũ; giao diện tiến độ lấy bằng chứng từ chapter summary.
 * Bài đủ bằng chứng qua nhiều lượt dùng sự kiện lesson_completed idempotent hiện có.
 * Kết quả khách giữ riêng trên máy, không tự nhập vào tài khoản khi đăng nhập.
 */
export function usePhonicsProgress(user: AuthUser | null) {
  const [guestIds, setGuestIds] = useState<string[]>(readGuest);
  const [account, setAccount] = useState<{ userId: number; ids: string[] } | null>(null);
  const userId = user?.id ?? null;
  const known = useRef(new Set<string>());
  const awarding = useRef(new Map<string, Promise<void>>());

  useEffect(() => {
    if (userId === null) return;
    let cancelled = false;
    getAchievementProgress()
      .then((progress) => {
        if (cancelled) return;
        progress.completedLessons.forEach(id => known.current.add(`${userId}:${id}`));
        setAccount(current => ({ userId, ids: [...new Set([...progress.completedLessons, ...(current?.userId === userId ? current.ids : [])])] }));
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
    (lessonId: string): Promise<void> => {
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
      const work = recordLearningEvent({ eventKey: `lesson:${lessonId}:completed`, eventType: 'lesson_completed', lessonId }).then(() => {
        known.current.add(key);
        setAccount(current => ({ userId, ids: [...new Set([...(current?.userId === userId ? current.ids : []), lessonId])] }));
      }).finally(() => { awarding.current.delete(key); });
      awarding.current.set(key, work);
      return work;
    },
    [userId],
  );

  return { completedLessonIds, markCompleted };
}
