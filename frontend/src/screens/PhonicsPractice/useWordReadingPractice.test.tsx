import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../lib/api';
import { checkWordReading } from '../../lib/word-reading';
import { deferred, installWordRecordingMock, MockMediaRecorder } from '../../test/word-recording-mock';
import type { WordPracticeCatalog, WordReadingResult, WordReadingSpeechInput } from '../../types/word-reading';
import { useWordReadingPractice } from './useWordReadingPractice';

vi.mock('../../lib/word-reading', () => ({ checkWordReading: vi.fn() }));
const catalog: WordPracticeCatalog = {
  lessonId: 'bai-01', chapterId: 'chapter-1', contentVersion: '1',
  items: [{ id: 's5-ca', word: 'cà' }, { id: 's5-co', word: 'cò' }],
};
const recognition = (input: WordReadingSpeechInput): WordReadingResult => ({
  attemptId: input.attemptId, itemId: input.itemId, transcript: 'cà', outcome: 'matched', provider: 'groq', model: 'whisper-large-v3',
});

describe('useWordReadingPractice', () => {
  let media: ReturnType<typeof installWordRecordingMock>;
  beforeEach(() => { media = installWordRecordingMock(); vi.mocked(checkWordReading).mockReset(); });
  afterEach(() => { media.restore(); vi.restoreAllMocks(); });

  it('does not count a last-item skip again when retrying a lost completion response', async () => {
    let skipCount = 0;
    let finishCount = 0;
    const { result } = renderHook(() => useWordReadingPractice({ catalog: { ...catalog, items: [catalog.items[0]] }, sessionId: 'round', authenticated: false,
      onAction: async (_id, type) => { if (type === 'skipped') skipCount += 1; },
      onComplete: async () => { finishCount += 1; if (finishCount === 1) throw new Error('lost completion response'); } }));
    await act(async () => { await result.current.advance(true); });
    expect(result.current.error).not.toBeNull();
    await act(async () => { await result.current.advance(true); });
    expect(skipCount).toBe(1);
    expect(finishCount).toBe(2);
    expect(result.current.error).toBeNull();
  });

  it('reuses the same attempt id and audio when retrying a failed upload', async () => {
    vi.mocked(checkWordReading).mockRejectedValueOnce(new ApiError('unavailable', 503))
      .mockImplementationOnce(async (input) => recognition(input));
    const { result } = renderHook(() => useWordReadingPractice({ catalog, sessionId: 'session', authenticated: true, onComplete: vi.fn() }));
    await act(async () => { await result.current.start(); });
    act(() => { MockMediaRecorder.instances[0].emitData(); result.current.recording.stop(); });
    await waitFor(() => expect(result.current.canRetryRecognition).toBe(true));
    expect(result.current.result).toBeUndefined();
    act(() => result.current.retryRecognition());
    await waitFor(() => expect(result.current.result?.outcome).toBe('matched'));
    const calls = vi.mocked(checkWordReading).mock.calls;
    expect(calls[1][0].attemptId).toBe(calls[0][0].attemptId);
    expect(calls[1][0].audio).toBe(calls[0][0].audio);
    expect(result.current.error).toBeNull();
  });

  it('aborts a recognition request on skip and ignores its late result', async () => {
    const pending = deferred<WordReadingResult>();
    let input!: WordReadingSpeechInput;
    vi.mocked(checkWordReading).mockImplementation((value) => { input = value; return pending.promise; });
    const onAction = vi.fn();
    const { result } = renderHook(() => useWordReadingPractice({ catalog, sessionId: 'session', authenticated: true, onAction, onComplete: vi.fn() }));
    await act(async () => { await result.current.start(); });
    act(() => { MockMediaRecorder.instances[0].emitData(); result.current.recording.stop(); });
    await waitFor(() => expect(result.current.processing).toBe(true));
    const signal = vi.mocked(checkWordReading).mock.calls[0][1];
    await act(async () => { await result.current.advance(true); });
    expect(signal?.aborted).toBe(true);
    expect(result.current.item.word).toBe('cò');
    await act(async () => { pending.resolve(recognition(input)); await pending.promise; });
    expect(result.current.result).toBeUndefined();
    expect(onAction).toHaveBeenCalledWith('s5-ca', 'skipped');
  });

  it('assigns a new attempt id to a newly recorded clip', async () => {
    vi.mocked(checkWordReading).mockImplementation(async (input) => recognition(input));
    const onAction = vi.fn();
    const { result } = renderHook(() => useWordReadingPractice({ catalog, sessionId: 'session', authenticated: true, onAction, onComplete: vi.fn() }));
    await act(async () => { await result.current.start(); });
    act(() => { MockMediaRecorder.instances[0].emitData(); result.current.recording.stop(); });
    await waitFor(() => expect(result.current.result?.outcome).toBe('matched'));
    await act(async () => { await result.current.start(); });
    act(() => { MockMediaRecorder.instances[1].emitData(); result.current.recording.stop(); });
    await waitFor(() => expect(checkWordReading).toHaveBeenCalledTimes(2));
    expect(vi.mocked(checkWordReading).mock.calls[1][0].attemptId).not.toBe(vi.mocked(checkWordReading).mock.calls[0][0].attemptId);
    expect(onAction).toHaveBeenCalledWith('s5-ca', 'review_requested');
  });

  it('allows a guest to skip words without calling the recognition endpoint', async () => {
    const onComplete = vi.fn();
    const { result } = renderHook(() => useWordReadingPractice({ catalog, sessionId: null, authenticated: false, onComplete }));
    await act(async () => { await result.current.start(); });
    expect(media.getUserMedia).not.toHaveBeenCalled();
    await act(async () => { await result.current.advance(true); });
    await act(async () => { await result.current.advance(true); });
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(checkWordReading).not.toHaveBeenCalled();
  });

  it('does not display an old sample-save failure on the next word', async () => {
    const saved = deferred<void>();
    const onAction = vi.fn((_: string, type: string) => type === 'listened' ? saved.promise : Promise.resolve());
    const { result } = renderHook(() => useWordReadingPractice({ catalog, sessionId: null, authenticated: false, onAction, onComplete: vi.fn() }));
    act(() => { void result.current.recordListen(); });
    await act(async () => { await result.current.advance(true); });
    await act(async () => { saved.reject(new Error('offline')); await saved.promise.catch(() => {}); });
    expect(result.current.item.word).toBe('cò');
    expect(result.current.error).toBeNull();
  });

  it.each([401, 403, 404, 413, 415, 422])('requires a new recording or corrected access for permanent HTTP %s errors', async (status) => {
    vi.mocked(checkWordReading).mockRejectedValue(new ApiError('invalid recording', status));
    const { result } = renderHook(() => useWordReadingPractice({ catalog, sessionId: 'session', authenticated: true, onComplete: vi.fn() }));
    await act(async () => { await result.current.start(); });
    act(() => { MockMediaRecorder.instances[0].emitData(); result.current.recording.stop(); });
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.canRetryRecognition).toBe(false);
  });

  it('publishes successful speech evidence to the shared session without losing feedback if refresh fails', async () => {
    vi.mocked(checkWordReading).mockImplementation(async (input) => recognition(input));
    const onResult = vi.fn().mockRejectedValue(new Error('refresh offline'));
    const { result } = renderHook(() => useWordReadingPractice({ catalog, sessionId: 'session', authenticated: true, onResult, onComplete: vi.fn() }));
    await act(async () => { await result.current.start(); });
    act(() => { MockMediaRecorder.instances[0].emitData(); result.current.recording.stop(); });
    await waitFor(() => expect(result.current.result?.outcome).toBe('matched'));
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ itemId: 's5-ca', outcome: 'matched', transcript: 'cà' }));
    expect(result.current.error).toBeNull();
    expect(result.current.canRetryRecognition).toBe(false);
  });

  it('does not publish stale recognition to the shared session after leaving the word', async () => {
    const pending = deferred<WordReadingResult>();
    let input!: WordReadingSpeechInput;
    vi.mocked(checkWordReading).mockImplementation((value) => { input = value; return pending.promise; });
    const onResult = vi.fn();
    const { result } = renderHook(() => useWordReadingPractice({ catalog, sessionId: 'session', authenticated: true, onResult, onComplete: vi.fn() }));
    await act(async () => { await result.current.start(); });
    act(() => { MockMediaRecorder.instances[0].emitData(); result.current.recording.stop(); });
    await waitFor(() => expect(result.current.processing).toBe(true));
    await act(async () => { await result.current.advance(true); });
    await act(async () => { pending.resolve(recognition(input)); await pending.promise; });
    expect(onResult).not.toHaveBeenCalled();
    expect(result.current.item.word).toBe('cò');
  });
});
