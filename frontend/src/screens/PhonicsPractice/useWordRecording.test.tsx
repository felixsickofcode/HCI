import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deferred, installWordRecordingMock, MockMediaRecorder } from '../../test/word-recording-mock';
import { useWordRecording, WORD_RECORDING_LIMIT_MS } from './useWordRecording';

describe('useWordRecording', () => {
  let media: ReturnType<typeof installWordRecordingMock>;
  beforeEach(() => { media = installWordRecordingMock(); });
  afterEach(() => { media.restore(); vi.useRealTimers(); vi.restoreAllMocks(); });

  it('starts only after permission, emits the real clip on stop, and releases its resources', async () => {
    const onRecorded = vi.fn();
    const { result, unmount } = renderHook(() => useWordRecording({ onRecorded }));
    expect(media.getUserMedia).not.toHaveBeenCalled();
    await act(async () => { await result.current.start(); });
    expect(result.current.status).toBe('recording');
    act(() => { MockMediaRecorder.instances[0].emitData(); result.current.stop(); });
    await waitFor(() => expect(result.current.status).toBe('recorded'));
    expect(onRecorded).toHaveBeenCalledWith(expect.any(Blob));
    expect(media.trackStop).toHaveBeenCalled();
    expect(result.current.audioUrl).toBe('blob:word-recording');
    unmount();
    expect(media.revokeObjectURL).toHaveBeenCalledWith('blob:word-recording');
  });

  it('releases a permission response that arrives after unmount without starting a recorder', async () => {
    const permission = deferred<MediaStream>();
    media.getUserMedia.mockReturnValue(permission.promise);
    const onRecorded = vi.fn();
    const { result, unmount } = renderHook(() => useWordRecording({ onRecorded }));
    act(() => { void result.current.start(); });
    expect(result.current.status).toBe('requesting');
    unmount();
    await act(async () => { permission.resolve(media.stream); await permission.promise; });
    expect(media.trackStop).toHaveBeenCalled();
    expect(MockMediaRecorder.instances).toHaveLength(0);
    expect(onRecorded).not.toHaveBeenCalled();
  });

  it('cancels and discards a clip rather than submitting it', async () => {
    const onRecorded = vi.fn();
    const { result } = renderHook(() => useWordRecording({ onRecorded }));
    await act(async () => { await result.current.start(); });
    await act(async () => { MockMediaRecorder.instances[0].emitData(); result.current.cancel(); });
    expect(result.current.status).toBe('idle');
    expect(result.current.audioUrl).toBeNull();
    expect(media.trackStop).toHaveBeenCalled();
    expect(onRecorded).not.toHaveBeenCalled();
  });

  it('automatically stops and releases the microphone after the recording limit', async () => {
    vi.useFakeTimers();
    const onRecorded = vi.fn();
    const { result } = renderHook(() => useWordRecording({ onRecorded }));
    await act(async () => { await result.current.start(); });
    MockMediaRecorder.instances[0].emitData();
    await act(async () => { await vi.advanceTimersByTimeAsync(WORD_RECORDING_LIMIT_MS); });
    expect(result.current.status).toBe('recorded');
    expect(media.trackStop).toHaveBeenCalled();
    expect(onRecorded).toHaveBeenCalledTimes(1);
  });

  it('shows a permission error separately from any reading outcome', async () => {
    media.getUserMedia.mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
    const { result } = renderHook(() => useWordRecording());
    await act(async () => { await result.current.start(); });
    expect(result.current.status).toBe('error');
    expect(result.current.error).toMatch(/cho phép dùng micro/);
    expect(result.current.audioUrl).toBeNull();
  });

  it('prepares the word microphone before recording and requests speech-oriented capture', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useWordRecording({ prepareForWord: true }));
    await act(async () => { await result.current.start(); });
    expect(result.current.status).toBe('preparing');
    expect(MockMediaRecorder.instances[0].state).toBe('inactive');
    expect(media.getUserMedia).toHaveBeenCalledWith({ audio: {
      channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true,
    } });
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(result.current.status).toBe('recording');
    expect(MockMediaRecorder.instances[0].state).toBe('recording');
  });

  it('cancels microphone preparation without a delayed recording or upload', async () => {
    vi.useFakeTimers();
    const onRecorded = vi.fn();
    const { result } = renderHook(() => useWordRecording({ prepareForWord: true, onRecorded }));
    await act(async () => { await result.current.start(); });
    expect(result.current.status).toBe('preparing');
    act(() => result.current.cancel());
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(result.current.status).toBe('idle');
    expect(media.trackStop).toHaveBeenCalled();
    expect(MockMediaRecorder.instances[0].state).toBe('inactive');
    expect(onRecorded).not.toHaveBeenCalled();
  });

  it('releases a preparing microphone when the component unmounts', async () => {
    vi.useFakeTimers();
    const onRecorded = vi.fn();
    const { result, unmount } = renderHook(() => useWordRecording({ prepareForWord: true, onRecorded }));
    await act(async () => { await result.current.start(); });
    expect(result.current.status).toBe('preparing');
    unmount();
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(media.trackStop).toHaveBeenCalled();
    expect(MockMediaRecorder.instances[0].state).toBe('inactive');
    expect(onRecorded).not.toHaveBeenCalled();
  });

  it('cancels pending permission if the page becomes hidden', async () => {
    const permission = deferred<MediaStream>();
    media.getUserMedia.mockReturnValue(permission.promise);
    const { result } = renderHook(() => useWordRecording());
    act(() => { void result.current.start(); });
    const visibility = Object.getOwnPropertyDescriptor(document, 'visibilityState');
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    await act(async () => { permission.resolve(media.stream); await permission.promise; });
    if (visibility) Object.defineProperty(document, 'visibilityState', visibility);
    else Reflect.deleteProperty(document, 'visibilityState');
    expect(MockMediaRecorder.instances).toHaveLength(0);
    expect(media.trackStop).toHaveBeenCalled();
    expect(result.current.error).toMatch(/Đã dừng thu/);
  });
});
