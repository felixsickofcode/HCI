import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { LearningSession } from '../../lib/learning-results';
import { usePhonicsResume } from './usePhonicsResume';

const item = { itemId: 'step5:cá', step: 5, target: 'cá', kind: 'word_reading', status: 'not_started' as const,
  attemptCount: 0, listenCount: 0, automaticListenCount: 0, skipCount: 0, technicalErrorCount: 0, reviewRequested: false,
  firstResult: null, latestResult: null, latestValidResult: null, lastError: null, updatedAt: '' };
const session: LearningSession = { sessionId: 'one', lessonId: 'bai-01', chapterId: 'chapter-1', contentVersion: 'v1',
  status: 'in_progress', currentStep: 1, currentItemId: null, startedAt: '', updatedAt: '', finishedAt: 'earlier', items: [item] };

it('waits for the saved session, restores the requested activity once and keeps later navigation', async () => {
  const markInteracted = vi.fn(); const restoreProgress = vi.fn(); const onWordCursor = vi.fn();
  const lesson = { restoreProgress };
  const { rerender } = renderHook(({ ready, value }) => usePhonicsResume(item.itemId,
    { ready, session: value, markInteracted }, lesson, onWordCursor),
  { initialProps: { ready: false, value: session } });
  expect(restoreProgress).not.toHaveBeenCalled();
  rerender({ ready: true, value: session });
  await waitFor(() => expect(restoreProgress).toHaveBeenCalledWith({ currentStep: 5, currentItemId: 'step5:cá', completed: false,
    correctItemIds: [], viewedItemIds: [] }));
  expect(markInteracted).toHaveBeenCalledOnce();
  expect(onWordCursor).toHaveBeenCalledWith('step5:cá');
  rerender({ ready: true, value: { ...session, currentItemId: 'step5:cà' } });
  expect(restoreProgress).toHaveBeenCalledOnce();
});

it('does not restore a deferred activity after leaving the lesson', async () => {
  const restoreProgress = vi.fn();
  const { unmount } = renderHook(() => usePhonicsResume(item.itemId, {
    ready: true, session, markInteracted: vi.fn(),
  }, { restoreProgress }, vi.fn()));
  unmount();
  await act(async () => { await Promise.resolve(); });
  expect(restoreProgress).not.toHaveBeenCalled();
});
