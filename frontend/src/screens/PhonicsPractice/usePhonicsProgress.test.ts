import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AchievementProgress, AuthUser } from '../../lib/api';
import {
  PHONICS_GUEST_PROGRESS_KEY,
  PHONICS_STARS_GUEST_KEY,
  starsStorageKey,
  usePhonicsProgress,
} from './usePhonicsProgress';

const api = vi.hoisted(() => ({
  getAchievementProgress: vi.fn(),
  recordLearningEvent: vi.fn(),
}));
vi.mock('../../lib/api', () => api);

const user: AuthUser = { id: 7, email: 'a@b.c', fullName: 'An', isActive: true, createdAt: '' };

describe('usePhonicsProgress', () => {
  beforeEach(() => {
    localStorage.removeItem(PHONICS_GUEST_PROGRESS_KEY);
    localStorage.removeItem(PHONICS_STARS_GUEST_KEY);
    localStorage.removeItem(starsStorageKey(user.id));
    api.recordLearningEvent.mockResolvedValue({ accepted: true, awardedXp: 50, totalXp: 50 });
  });
  afterEach(() => vi.clearAllMocks());

  it('keeps guest progress in localStorage', async () => {
    const { result } = renderHook(() => usePhonicsProgress(null));
    await act(async () => { await result.current.markCompleted('bai-01'); });

    expect(result.current.completedLessonIds).toEqual(['bai-01']);
    expect(JSON.parse(localStorage.getItem(PHONICS_GUEST_PROGRESS_KEY) ?? '[]')).toEqual(['bai-01']);
    expect(api.getAchievementProgress).not.toHaveBeenCalled();
  });

  it('stores and keeps the highest star rating per lesson for guests', async () => {
    const { result } = renderHook(() => usePhonicsProgress(null));
    await act(async () => { await result.current.markCompleted('bai-01', 1); });
    expect(result.current.lessonStars['bai-01']).toBe(1);

    await act(async () => { await result.current.markCompleted('bai-01', 3); });
    expect(result.current.lessonStars['bai-01']).toBe(3);

    await act(async () => { await result.current.markCompleted('bai-01', 2); });
    expect(result.current.lessonStars['bai-01']).toBe(3);
    expect(JSON.parse(localStorage.getItem(PHONICS_STARS_GUEST_KEY) ?? '{}')).toEqual({ 'bai-01': 3 });
  });

  it('loads only account progress and keeps guest results and stars separate after login', async () => {
    localStorage.setItem(PHONICS_GUEST_PROGRESS_KEY, JSON.stringify(['bai-02']));
    localStorage.setItem(PHONICS_STARS_GUEST_KEY, JSON.stringify({ 'bai-02': 2 }));
    api.getAchievementProgress.mockResolvedValue({ completedLessons: ['bai-01'] } as AchievementProgress);

    const { result } = renderHook(() => usePhonicsProgress(user));

    await waitFor(() => expect(result.current.completedLessonIds).toEqual(['bai-01']));
    expect(result.current.lessonStars).toEqual({});
    expect(api.recordLearningEvent).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(PHONICS_GUEST_PROGRESS_KEY) ?? '[]')).toEqual(['bai-02']);
    expect(JSON.parse(localStorage.getItem(PHONICS_STARS_GUEST_KEY) ?? '{}')).toEqual({ 'bai-02': 2 });
  });

  it('awards an account lesson completed through aggregated evidence once', async () => {
    api.getAchievementProgress.mockResolvedValue({ completedLessons: [] } as unknown as AchievementProgress);
    const { result } = renderHook(() => usePhonicsProgress(user));
    await act(async () => { await result.current.markCompleted('bai-01', 3); });
    await waitFor(() => expect(result.current.completedLessonIds).toContain('bai-01'));
    expect(result.current.lessonStars['bai-01']).toBe(3);
    expect(api.recordLearningEvent).toHaveBeenCalledWith({
      eventKey: 'lesson:bai-01:completed',
      eventType: 'lesson_completed',
      lessonId: 'bai-01',
    });
  });
});
