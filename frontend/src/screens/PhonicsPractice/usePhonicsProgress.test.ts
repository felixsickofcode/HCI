import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AchievementProgress, AuthUser } from '../../lib/api';
import { PHONICS_GUEST_PROGRESS_KEY, usePhonicsProgress } from './usePhonicsProgress';

const api = vi.hoisted(() => ({
  getAchievementProgress: vi.fn(),
  recordLearningEvent: vi.fn(),
}));
vi.mock('../../lib/api', () => api);

const user: AuthUser = { id: 7, email: 'a@b.c', fullName: 'An', isActive: true, createdAt: '' };

describe('usePhonicsProgress', () => {
  beforeEach(() => {
    localStorage.removeItem(PHONICS_GUEST_PROGRESS_KEY);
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

  it('loads only account progress and keeps guest results separate after login', async () => {
    localStorage.setItem(PHONICS_GUEST_PROGRESS_KEY, JSON.stringify(['bai-02']));
    api.getAchievementProgress.mockResolvedValue({ completedLessons: ['bai-01'] } as AchievementProgress);

    const { result } = renderHook(() => usePhonicsProgress(user));

    await waitFor(() => expect(result.current.completedLessonIds).toEqual(['bai-01']));
    expect(api.recordLearningEvent).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(PHONICS_GUEST_PROGRESS_KEY) ?? '[]')).toEqual(['bai-02']);
  });

  it('awards an account lesson completed through aggregated evidence once', async () => {
    api.getAchievementProgress.mockResolvedValue({ completedLessons: [] } as unknown as AchievementProgress);
    const { result } = renderHook(() => usePhonicsProgress(user));
    await act(async () => { await result.current.markCompleted('bai-01'); });
    await waitFor(() => expect(result.current.completedLessonIds).toContain('bai-01'));
    expect(api.recordLearningEvent).toHaveBeenCalledWith({ eventKey: 'lesson:bai-01:completed', eventType: 'lesson_completed', lessonId: 'bai-01' });
  });
});
