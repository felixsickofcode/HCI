import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { useReadingLessonSession, newSession } from './useReadingLessonSession';
import type { ReadingLesson } from '../../lib/reading-lessons';
import * as api from '../../lib/learning-results';
import { ApiError } from '../../lib/api';

vi.mock('../../lib/learning-results', () => ({
  createLearningSession: vi.fn(), getActiveLearningSession: vi.fn(), getLearningSession: vi.fn(),
  recordLearningAction: vi.fn(), completeLearningSession: vi.fn(),
}));

export const lesson: ReadingLesson = {
  id: 'reading:cat', title: 'Chú mèo', description: '', icon: 'pets', contentVersion: 'v1',
  sentences: [{ id: 'sentence:1', text: 'Lan có mèo.' }],
  questions: [{ id: 'question:1', prompt: 'Ai có mèo?', options: ['Lan', 'Nam'], answer: 'Lan', sourceSentenceId: 'sentence:1' }],
};

beforeEach(() => { sessionStorage.clear(); vi.resetAllMocks(); });
const newGuestSession = () => newSession(lesson);

it('opens a review containing only the selected question and keeps the first round', async () => {
  const hook = renderHook(() => useReadingLessonSession(lesson, null));
  await waitFor(() => expect(hook.result.current.ready).toBe(true));
  const original = hook.result.current.session!.sessionId;
  await act(async () => { await hook.result.current.record('question:1', 'answer_submitted', { choice: 'Nam' }); });
  await act(async () => { await hook.result.current.restart(['question:1']); });
  expect(hook.result.current.session!.items.map(item => item.itemId)).toEqual(['question:1']);
  expect(hook.result.current.session!.reviewItemIds).toEqual(['question:1']);
  expect(Object.keys(sessionStorage).some(key => key.includes(original))).toBe(true);
});

it('counts word support once per actual action without inventing answers', async () => {
  const hook = renderHook(() => useReadingLessonSession(lesson, null));
  await waitFor(() => expect(hook.result.current.ready).toBe(true));
  await act(async () => { await hook.result.current.record('sentence:1', 'word_explained', { word: 'Lan' }); });
  await act(async () => { await hook.result.current.record('sentence:1', 'word_selected', { word: 'Lan' }); });
  expect(hook.result.current.session!.support?.words).toEqual([expect.objectContaining({ word: 'Lan', explainCount: 1, selected: true })]);
  expect(hook.result.current.session!.items[0].attemptCount).toBe(0);
});

it('keeps the current exercise when explaining a word', async () => {
  const hook = renderHook(() => useReadingLessonSession(lesson, null));
  await waitFor(() => expect(hook.result.current.ready).toBe(true));
  await act(async () => { await hook.result.current.record('question:1', 'checkpoint'); });
  await act(async () => { await hook.result.current.record('sentence:1', 'word_explained', { word: 'Lan' }); });
  expect(hook.result.current.session!.currentItemId).toBe('question:1');
  expect(hook.result.current.session!.currentStep).toBe(4);
});

it('clears recovered review scope before starting a full reading again', async () => {
  const initial = { ...newGuestSession(), reviewItemIds: ['question:1'], items: newGuestSession().items.filter(item => item.itemId === 'question:1') };
  const key = `lexiease:reading:session:7:${lesson.id}:${lesson.contentVersion}`;
  sessionStorage.setItem(key, JSON.stringify({ session: initial, pending: null, restartId: 'recovered', restartScope: ['question:1'] }));
  vi.mocked(api.createLearningSession).mockImplementation(async payload => ({ ...newGuestSession(), sessionId: payload.sessionId, reviewItemIds: payload.reviewItemIds,
    items: newGuestSession().items.filter(item => !payload.reviewItemIds || payload.reviewItemIds.includes(item.itemId)) }));
  const hook = renderHook(() => useReadingLessonSession(lesson, 7));
  await waitFor(() => expect(hook.result.current.ready).toBe(true));
  await act(async () => { await hook.result.current.restart(); });
  expect(hook.result.current.session!.items).toHaveLength(2);
  expect(hook.result.current.session!.reviewItemIds).toBeUndefined();
});

it('keeps guest first/latest results, skipped microphone, and completion across remount', async () => {
  const first = renderHook(() => useReadingLessonSession(lesson, null));
  await waitFor(() => expect(first.result.current.ready).toBe(true));
  await act(async () => { await first.result.current.record('question:1', 'answer_submitted', { choice: 'Nam' }); });
  await act(async () => { await first.result.current.record('question:1', 'review_requested'); });
  await act(async () => { await first.result.current.record('question:1', 'answer_submitted', { choice: 'Lan' }); });
  await act(async () => { await first.result.current.record('sentence:1', 'skipped'); await first.result.current.complete(); });
  const item = first.result.current.session!.items.find(item => item.itemId === 'question:1')!;
  expect(item.firstResult?.outcome).toBe('incorrect');
  expect(item.latestResult?.outcome).toBe('correct');
  expect(item.reviewRequested).toBe(false);
  expect(item.firstValidResult?.outcome).toBe('incorrect');
  expect(first.result.current.session?.status).toBe('in_progress');
  expect(first.result.current.session?.finishedAt).not.toBeNull();
  first.unmount();
  const second = renderHook(() => useReadingLessonSession(lesson, null));
  await waitFor(() => expect(second.result.current.session?.finishedAt).not.toBeNull());
  expect(second.result.current.session?.status).toBe('in_progress');
  expect(api.createLearningSession).not.toHaveBeenCalled();
});

it('retries an uncertain network save with the same action UUID', async () => {
  // Reuse the actual guest structure as the server fixture, not mock-generated behavior.
  const guest = renderHook(() => useReadingLessonSession(lesson, null));
  await waitFor(() => expect(guest.result.current.ready).toBe(true));
  const initial = structuredClone(guest.result.current.session!);
  guest.unmount();
  vi.mocked(api.getActiveLearningSession).mockResolvedValue(initial);
  vi.mocked(api.recordLearningAction).mockRejectedValueOnce(new Error('mạng')).mockResolvedValue(initial);
  const authenticated = renderHook(() => useReadingLessonSession(lesson, 7));
  await waitFor(() => expect(authenticated.result.current.ready).toBe(true));
  await act(async () => { await authenticated.result.current.record('question:1', 'answer_submitted', { choice: 'Lan' }).catch(() => {}); });
  expect(authenticated.result.current.error).toBeTruthy();
  await act(async () => { await authenticated.result.current.record('question:1', 'answer_submitted', { choice: 'Lan' }); });
  const calls = vi.mocked(api.recordLearningAction).mock.calls;
  expect(calls[0][1].actionId).toBe(calls[1][1].actionId);
});

it('does not publish an old account response after switching learners', async () => {
  let resolveOld!: (value: api.LearningSession | null) => void;
  vi.mocked(api.getActiveLearningSession).mockReturnValue(new Promise(resolve => { resolveOld = resolve; }));
  const hook = renderHook(({ uid }) => useReadingLessonSession(lesson, uid), { initialProps: { uid: 7 as number | null } });
  hook.rerender({ uid: null });
  await waitFor(() => expect(hook.result.current.ready).toBe(true));
  const guestId = hook.result.current.session!.sessionId;
  await act(async () => { resolveOld({ ...hook.result.current.session!, sessionId: 'old-account' }); });
  expect(hook.result.current.session?.sessionId).toBe(guestId);
});

it('does not create a session for an old account after a late empty lookup', async () => {
  let resolveOld!: (value: api.LearningSession | null) => void;
  vi.mocked(api.getActiveLearningSession).mockReturnValue(new Promise(resolve => { resolveOld = resolve; }));
  const hook = renderHook(({ uid }) => useReadingLessonSession(lesson, uid), { initialProps: { uid: 7 as number | null } });
  hook.rerender({ uid: null });
  await waitFor(() => expect(hook.result.current.ready).toBe(true));
  await act(async () => { resolveOld(null); });
  expect(api.createLearningSession).not.toHaveBeenCalled();
});

it('reconciles a completed server session instead of keeping a rejected action pending', async () => {
  const guest = renderHook(() => useReadingLessonSession(lesson, null));
  await waitFor(() => expect(guest.result.current.ready).toBe(true));
  const initial = structuredClone(guest.result.current.session!); guest.unmount();
  const completed = { ...initial, status: 'completed' as const };
  vi.mocked(api.getActiveLearningSession).mockResolvedValue(initial);
  vi.mocked(api.getLearningSession).mockResolvedValue(completed);
  vi.mocked(api.recordLearningAction).mockRejectedValue(new ApiError('Đã kết thúc', 409));
  const hook = renderHook(() => useReadingLessonSession(lesson, 7));
  await waitFor(() => expect(hook.result.current.ready).toBe(true));
  await act(async () => { await hook.result.current.record('question:1', 'skipped').catch(() => {}); });
  expect(hook.result.current.session?.status).toBe('completed');
  expect(hook.result.current.error).toBeNull();
});

it('reuses the intended restart UUID after losing the create response', async () => {
  const guest = renderHook(() => useReadingLessonSession(lesson, null));
  await waitFor(() => expect(guest.result.current.ready).toBe(true));
  const initial = structuredClone(guest.result.current.session!); guest.unmount();
  vi.mocked(api.getActiveLearningSession).mockResolvedValue(initial);
  vi.mocked(api.createLearningSession).mockRejectedValue(new Error('mất phản hồi'));
  const hook = renderHook(() => useReadingLessonSession(lesson, 7));
  await waitFor(() => expect(hook.result.current.ready).toBe(true));
  await act(async () => { await hook.result.current.restart().catch(() => {}); });
  await act(async () => { await hook.result.current.restart().catch(() => {}); });
  const calls = vi.mocked(api.createLearningSession).mock.calls;
  expect(calls[0][0].sessionId).toBe(calls[1][0].sessionId);
});
