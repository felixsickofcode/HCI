import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '../../lib/api';
import {
  completeLearningSession, createLearningSession, getActiveLearningSession,
  recordLearningAction, getLearningSession, type LearningAction, type LearningSession,
} from '../../lib/learning-results';
import { getWordPracticeCatalog } from '../../lib/word-reading';
import { deferred } from '../../test/word-recording-mock';
import { allPhonicsLessons } from '../../data/lessons/allLessons';
import type { WordPracticeCatalog } from '../../types/word-reading';
import { PHONICS_SESSION_PREFIX, usePhonicsLearningSession } from './usePhonicsLearningSession';

vi.mock('../../lib/learning-results', () => ({
  completeLearningSession: vi.fn(), createLearningSession: vi.fn(),
  getActiveLearningSession: vi.fn(), recordLearningAction: vi.fn(),
  getLearningSession: vi.fn(),
}));
vi.mock('../../lib/word-reading', () => ({ getWordPracticeCatalog: vi.fn() }));
const lesson = allPhonicsLessons['bai-01'];
const catalog: WordPracticeCatalog = {
  lessonId: 'bai-01', chapterId: 'chapter-1', contentVersion: 'test-v1',
  items: [{ id: 'step5:cà', word: 'cà' }],
  learningItems: [
    { id: 'step1:sound:a', step: 1, index: 0, kind: 'sound' },
    { id: 'step2:ca', step: 2, index: 0, kind: 'blending_example' },
    { id: 'step3:cà', step: 3, index: 0, kind: 'blend_answer' },
    { id: 'step4:cá', step: 4, index: 0, kind: 'choice_answer' },
  ],
};
const user = { id: 7, email: 'learner@example.com', fullName: 'Learner', isActive: true, createdAt: '2026-12-10T00:00:00Z' } satisfies AuthUser;
const session = (sessionId = 'remote-session'): LearningSession => ({
  sessionId, lessonId: 'bai-01', chapterId: 'chapter-1', contentVersion: 'test-v1',
  status: 'in_progress', currentStep: 1, currentItemId: null,
  startedAt: '2026-12-10T00:00:00Z', updatedAt: '2026-12-10T00:00:00Z', finishedAt: null, items: [],
});
const storageKey = (owner: number | 'guest') => `${PHONICS_SESSION_PREFIX}${owner}:bai-01`;
const saved = (owner: number | 'guest') => JSON.parse(localStorage.getItem(storageKey(owner)) || 'null') as { session: LearningSession; pending: LearningAction[] } | null;

describe('usePhonicsLearningSession durable results', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(getWordPracticeCatalog).mockReset().mockResolvedValue(catalog);
    vi.mocked(getActiveLearningSession).mockReset().mockResolvedValue(null);
    vi.mocked(createLearningSession).mockReset().mockImplementation(async (input) => session(input.sessionId));
    vi.mocked(recordLearningAction).mockReset().mockImplementation(async (id) => session(id));
    vi.mocked(completeLearningSession).mockReset().mockImplementation(async (id) => ({ ...session(id), status: 'completed', finishedAt: '2026-12-10T01:00:00Z' }));
    vi.mocked(getLearningSession).mockReset().mockImplementation(async (id) => session(id));
  });

  it('restores guest item evidence and the cursor without duplicating counts after reload', async () => {
    const first = renderHook(() => usePhonicsLearningSession(null, lesson));
    await waitFor(() => expect(first.result.current.ready).toBe(true));
    await act(async () => {
      await first.result.current.recordAction('step1:sound:a', 'viewed');
      await first.result.current.recordAction('step2:ca', 'listened');
      await first.result.current.recordAction('step3:cà', 'answer_submitted', { consonant: 'c', vowel: 'a', tone: 'huyền' });
      await first.result.current.recordAction('step4:cá', 'answer_submitted', { choice: 'ca' });
      await first.result.current.recordAction('step4:cá', 'answer_submitted', { choice: 'cá' });
      first.result.current.recordCursor('step4:cá');
    });
    const id = first.result.current.sessionId;
    first.unmount();
    const resumed = renderHook(() => usePhonicsLearningSession(null, lesson));
    await waitFor(() => expect(resumed.result.current.ready).toBe(true));
    expect(resumed.result.current.sessionId).toBe(id);
    expect(resumed.result.current.session?.currentStep).toBe(4);
    expect(resumed.result.current.session?.items.find((item) => item.itemId === 'step2:ca')?.listenCount).toBe(1);
    const choice = resumed.result.current.session?.items.find((item) => item.itemId === 'step4:cá');
    expect(choice?.attemptCount).toBe(2);
    expect(choice?.firstResult?.outcome).toBe('incorrect');
    expect(choice?.latestValidResult?.outcome).toBe('correct');
  });

  it('keeps submissions made before the catalog response durable across reload', async () => {
    const delayedCatalog = deferred<WordPracticeCatalog>();
    vi.mocked(getWordPracticeCatalog).mockReturnValueOnce(delayedCatalog.promise);
    const first = renderHook(() => usePhonicsLearningSession(null, lesson));
    await act(async () => { await first.result.current.recordAction('step3:cà', 'answer_submitted', { consonant: 'c', vowel: 'a', tone: 'huyền' }); });
    first.unmount();
    const resumed = renderHook(() => usePhonicsLearningSession(null, lesson));
    await waitFor(() => expect(resumed.result.current.ready).toBe(true));
    expect(resumed.result.current.session?.items.find((item) => item.itemId === 'step3:cà')?.attemptCount).toBe(1);
    expect(resumed.result.current.session?.items.find((item) => item.itemId === 'step3:cà')?.latestValidResult?.outcome).toBe('correct');
    delayedCatalog.resolve(catalog);
  });

  it('does not lose pending account actions when another active session exists remotely', async () => {
    const action: LearningAction = { actionId: 'durable-action', itemId: 'step2:ca', actionType: 'listened', payload: {} };
    localStorage.setItem(storageKey(7), JSON.stringify({ session: session('cached-session'), catalog, pending: [action] }));
    vi.mocked(getActiveLearningSession).mockResolvedValue(session('other-session'));
    const acknowledged = deferred<LearningSession>();
    vi.mocked(recordLearningAction).mockReturnValue(acknowledged.promise);
    const { result } = renderHook(() => usePhonicsLearningSession(user, lesson));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.sessionId).toBe('cached-session');
    expect(saved(7)?.pending.map((queued) => queued.actionId)).toEqual(['durable-action']);
    await act(async () => { acknowledged.resolve(session('cached-session')); });
  });

  it('retries failed account writes with the same action id and only removes acknowledged work', async () => {
    vi.mocked(recordLearningAction).mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => usePhonicsLearningSession(user, lesson));
    await waitFor(() => expect(result.current.ready).toBe(true));
    await act(async () => { await result.current.recordAction('step2:ca', 'listened'); });
    const actionId = saved(7)!.pending[0].actionId;
    expect(result.current.session?.items.find((item) => item.itemId === 'step2:ca')?.listenCount).toBe(1);
    vi.mocked(recordLearningAction).mockImplementation(async (id, action) => {
      expect(action.actionId).toBe(actionId);
      return session(id);
    });
    act(() => result.current.retry());
    await waitFor(() => expect(saved(7)?.pending).toHaveLength(0));
    expect(result.current.error).toBeNull();
  });

  it('does not mark a session complete or erase pending work when synchronization fails', async () => {
    vi.mocked(recordLearningAction).mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => usePhonicsLearningSession(user, lesson));
    await waitFor(() => expect(result.current.ready).toBe(true));
    await act(async () => { await result.current.recordAction('step2:ca', 'listened'); });
    const previous = saved(7)!;
    await act(async () => { await expect(result.current.complete()).rejects.toThrow(); });
    await act(async () => { await expect(result.current.restart()).rejects.toThrow(); });
    expect(result.current.session?.status).toBe('in_progress');
    expect(saved(7)?.session.sessionId).toBe(previous.session.sessionId);
    expect(saved(7)?.pending).toEqual(previous.pending);
  });

  it('keeps guest and separate account histories isolated', async () => {
    const guest = renderHook(() => usePhonicsLearningSession(null, lesson));
    await waitFor(() => expect(guest.result.current.ready).toBe(true));
    await act(async () => { await guest.result.current.recordAction('step2:ca', 'listened'); });
    guest.unmount();
    const account = renderHook(() => usePhonicsLearningSession(user, lesson));
    await waitFor(() => expect(account.result.current.ready).toBe(true));
    expect(account.result.current.session?.items).toEqual([]);
    const accountId = account.result.current.sessionId;
    account.unmount();
    const other = renderHook(() => usePhonicsLearningSession({ ...user, id: 8 }, lesson));
    await waitFor(() => expect(other.result.current.ready).toBe(true));
    expect(other.result.current.sessionId).not.toBe(accountId);
    expect(saved('guest')?.session.items.find((item) => item.itemId === 'step2:ca')?.listenCount).toBe(1);
    expect(saved(7)?.session.items).toEqual([]);
  });

  it('preserves completed guest evidence when starting a new learning run', async () => {
    const { result } = renderHook(() => usePhonicsLearningSession(null, lesson));
    await waitFor(() => expect(result.current.ready).toBe(true));
    await act(async () => { await result.current.recordAction('step4:cá', 'answer_submitted', { choice: 'cá' }); await result.current.recordAction('step5:cà', 'skipped'); await result.current.complete(); });
    const previousId = result.current.sessionId;
    await act(async () => { await result.current.restart(); });
    expect(result.current.sessionId).not.toBe(previousId);
    expect(result.current.session?.items.every((item) => item.status === 'not_started')).toBe(true);
    const storedValues = Object.keys(localStorage).map((key) => localStorage.getItem(key) || '');
    expect(storedValues.some((value) => value.includes(previousId!) && value.includes('correct'))).toBe(true);
  });

  it('includes untouched guest items so later summaries can distinguish unstarted activities', async () => {
    const { result } = renderHook(() => usePhonicsLearningSession(null, lesson));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.session?.items.map((item) => [item.itemId, item.status, item.target])).toEqual([
      ['step1:sound:a', 'not_started', 'a'], ['step2:ca', 'not_started', 'ca'],
      ['step3:cà', 'not_started', 'cà'], ['step4:cá', 'not_started', 'cá'], ['step5:cà', 'not_started', 'cà'],
    ]);
  });

  it('does not complete a guest session while a microphone word is still unhandled', async () => {
    const { result } = renderHook(() => usePhonicsLearningSession(null, lesson));
    await waitFor(() => expect(result.current.ready).toBe(true));
    await act(async () => { await expect(result.current.complete()).rejects.toThrow(); });
    expect(saved('guest')?.session.status).toBe('in_progress');
  });

  it('refreshes server evidence without discarding queued work or moving the current cursor backwards', async () => {
    vi.mocked(recordLearningAction).mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => usePhonicsLearningSession(user, lesson));
    await waitFor(() => expect(result.current.ready).toBe(true));
    await act(async () => {
      await result.current.recordAction('step2:ca', 'listened');
      result.current.recordCursor('step5:cà');
    });
    const before = saved(7)!;
    await act(async () => { await result.current.refresh(); });
    expect(result.current.session?.currentItemId).toBe('step5:cà');
    expect(result.current.session?.items.find((item) => item.itemId === 'step2:ca')?.listenCount).toBe(1);
    expect(saved(7)?.pending.map((action) => action.actionId)).toEqual(before.pending.map((action) => action.actionId));
  });

  it('does not poison completed sessions with late playback events before restart', async () => {
    localStorage.setItem(storageKey(7), JSON.stringify({ session: { ...session('completed-session'), status: 'completed', finishedAt: '2026-12-10T01:00:00Z' }, catalog, pending: [] }));
    vi.mocked(createLearningSession).mockResolvedValueOnce({ ...session('completed-session'), status: 'completed', finishedAt: '2026-12-10T01:00:00Z' });
    vi.mocked(recordLearningAction).mockRejectedValue(new Error('session closed'));
    const { result } = renderHook(() => usePhonicsLearningSession(user, lesson));
    await waitFor(() => expect(result.current.ready).toBe(true));
    await act(async () => { await result.current.recordAction('step4:cá', 'listened', { automatic: true }); });
    expect(saved(7)?.pending).toEqual([]);
    await act(async () => { await result.current.restart(); });
    expect(result.current.session?.status).toBe('in_progress');
    expect(result.current.sessionId).not.toBe('completed-session');
  });

  it('keeps an acknowledged action when an older refresh response arrives afterwards', async () => {
    const pendingRefresh = deferred<LearningSession>();
    vi.mocked(getLearningSession).mockReturnValue(pendingRefresh.promise);
    const { result } = renderHook(() => usePhonicsLearningSession(user, lesson));
    await waitFor(() => expect(result.current.ready).toBe(true));
    let refreshing!: Promise<void>;
    act(() => { refreshing = result.current.refresh(); });
    const id = result.current.sessionId!;
    const acknowledgedItem = {
      itemId: 'step2:ca', step: 2, kind: 'blending_example', target: 'ca', status: 'completed' as const,
      attemptCount: 0, listenCount: 1, automaticListenCount: 0, skipCount: 0, technicalErrorCount: 0,
      reviewRequested: false, firstResult: null, latestResult: null, latestValidResult: null,
      lastError: null, updatedAt: '2026-12-10T00:00:01.000002Z',
    };
    vi.mocked(recordLearningAction).mockResolvedValue({ ...session(id), updatedAt: '2026-12-10T00:00:01.000002Z', items: [acknowledgedItem] });
    await act(async () => { await result.current.recordAction('step2:ca', 'listened'); });
    await act(async () => { pendingRefresh.resolve(session(id)); await refreshing; });
    expect(result.current.session?.items.find(item => item.itemId === 'step2:ca')?.listenCount).toBe(1);
  });

  it('keeps newer speech evidence when an older action acknowledgement arrives afterwards', async () => {
    const pendingAction = deferred<LearningSession>();
    vi.mocked(recordLearningAction).mockReturnValue(pendingAction.promise);
    const { result } = renderHook(() => usePhonicsLearningSession(user, lesson));
    await waitFor(() => expect(result.current.ready).toBe(true));
    const id = result.current.sessionId!;
    let saving!: Promise<void>;
    act(() => { saving = result.current.recordAction('step5:cà', 'listened'); });
    const speechResult = { outcome: 'matched' as const, actionId: 'speech-1', recordedAt: '2026-12-10T00:00:01.000002Z', transcript: 'cà' };
    const speechItem = {
      itemId: 'step5:cà', step: 5, kind: 'word_reading', target: 'cà', status: 'completed' as const,
      attemptCount: 1, listenCount: 1, automaticListenCount: 0, skipCount: 0, technicalErrorCount: 0,
      reviewRequested: false, firstResult: speechResult, latestResult: speechResult, latestValidResult: speechResult,
      lastError: null, updatedAt: '2026-12-10T00:00:01.000002Z',
    };
    vi.mocked(getLearningSession).mockResolvedValue({ ...session(id), updatedAt: '2026-12-10T00:00:01.000002Z', items: [speechItem] });
    await act(async () => { await result.current.refresh(); });
    await act(async () => {
      pendingAction.resolve({ ...session(id), updatedAt: '2026-12-10T07:00:01.000001+07:00', items: [{ ...speechItem, attemptCount: 0, firstResult: null, latestResult: null, latestValidResult: null }] });
      await saving;
    });
    const current = result.current.session?.items.find(item => item.itemId === 'step5:cà');
    expect(current?.latestResult?.outcome).toBe('matched');
    expect(current?.listenCount).toBe(1);
    expect(saved(7)?.pending).toEqual([]);
  });

  it('keeps the newest refresh result when concurrent responses resolve in reverse order', async () => {
    const older = deferred<LearningSession>();
    const newer = deferred<LearningSession>();
    vi.mocked(getLearningSession).mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);
    const { result } = renderHook(() => usePhonicsLearningSession(user, lesson));
    await waitFor(() => expect(result.current.ready).toBe(true));
    const id = result.current.sessionId!;
    let one!: Promise<void>; let two!: Promise<void>;
    act(() => { one = result.current.refresh(); two = result.current.refresh(); });
    await act(async () => { newer.resolve({ ...session(id), updatedAt: '2026-12-10T00:00:02Z', status: 'completed' }); await two; });
    await act(async () => { older.resolve({ ...session(id), updatedAt: '2026-12-10T00:00:01Z' }); await one; });
    expect(result.current.session?.status).toBe('completed');
  });
});
