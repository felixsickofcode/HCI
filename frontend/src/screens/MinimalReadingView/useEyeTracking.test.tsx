import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEyeTracking, type UseEyeTrackingParams } from './useEyeTracking';
import type { GazeTarget } from '../../lib/gaze-config';
import * as geometry from '../../lib/gaze-geometry';

const mocks = vi.hoisted(() => ({ initialize: vi.fn(), dispose: vi.fn(), capture: vi.fn(), predict: vi.fn(), calibrate: vi.fn(), releaseCamera: vi.fn() }));
vi.mock('../../lib/eye-tracking', () => ({
  CALIBRATION_SAMPLES_PER_POINT: 2, MAX_CALIBRATION_SAMPLES: 34,
  CALIBRATION_FACE_POLL_MS: 500, CALIBRATION_POINT_TIMEOUT_MS: 5000,
  EyeTrackingEngine: class {
    stream = { getVideoTracks: () => [{ addEventListener: vi.fn() }] };
    delegate = 'GPU';
    calibrated = false;
    get reusable() { return this.calibrated; }
    initialize = mocks.initialize;
    dispose = mocks.dispose;
    releaseCamera = mocks.releaseCamera;
    capture = mocks.capture;
    predict = mocks.predict;
    calibrate = (...args: unknown[]) => { mocks.calibrate(...args); this.calibrated = true; };
    detectFace = () => true;
    calibrationPoints = async () => Array.from({ length: 17 }, (_, index) => ({ x: 50 + index * 25, y: 50 }));
  },
}));

let timestamp: number;
let frameId: number;
let callbacks: Map<number, FrameRequestCallback>;
let predicted: GazeTarget | null;
let main: HTMLElement;

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  window.history.replaceState({}, '', '/?gazeResume=0');
  timestamp = 0; frameId = 0; callbacks = new Map(); predicted = null;
  vi.spyOn(performance, 'now').mockImplementation(() => timestamp);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => { callbacks.set(++frameId, callback); return frameId; });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => { callbacks.delete(id); });
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  mocks.initialize.mockResolvedValue(undefined);
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  mocks.capture.mockImplementation(() => ({ image: { data: new Uint8ClampedArray(4) }, timestamp }));
  mocks.predict.mockImplementation(() => predicted && ({ ...predicted, timestamp }));
  main = document.createElement('main');
  main.innerHTML = '<div class="reading-body" style="line-height:24px"><p data-segment-id="p">Đoạn một</p><p data-segment-id="q">Đoạn hai</p></div>';
  document.body.append(main);
  vi.spyOn(main, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 600, 600));
  [...main.querySelectorAll('p')].forEach((element, index) =>
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(50, 50 + index * 220, 400, 200)));
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [main.querySelector('p')!] });
});

afterEach(() => {
  window.history.replaceState({}, '', '/?gazeResume=0');
  main.remove();
  delete (document as unknown as Record<string, unknown>).elementsFromPoint;
  vi.useRealTimers();
});

function options(): UseEyeTrackingParams {
  return { mainRef: { current: main }, blocks: [
    { id: 'p', type: 'paragraph', text: 'Đoạn một' }, { id: 'q', type: 'paragraph', text: 'Đoạn hai' },
  ], sessionId: 'session', scopeKey: 'document:user', stopRequested: false, paused: false,
  layoutKey: 'layout', navigationKey: '{}' };
}

async function tick(target: GazeTarget | null, ms = 200) {
  predicted = target;
  await act(async () => {
    timestamp += ms;
    await vi.advanceTimersByTimeAsync(ms);
    const current = [...callbacks.values()];
    callbacks.clear();
    current.forEach((callback) => callback(timestamp));
  });
}

async function calibrateFully() {
  let pending!: Promise<void>;
  act(() => { pending = result.current.calibrate(); });
  await act(async () => { await vi.advanceTimersByTimeAsync(500); await pending; });
  for (let point = 1; point <= 17; point++) {
    act(() => result.current.confirmTarget());
    while (result.current.phase === 'calibrating' && result.current.targetIndex === point) await tick(null);
  }
}

let result: { current: ReturnType<typeof useEyeTracking> };

describe('eye tracking hook', () => {
  it('records a resume checkpoint after just 17 points at the normal URL, without inventing quality', async () => {
    window.history.replaceState({}, '', '/');
    vi.spyOn(geometry, 'segmentGeometryFromElement').mockImplementation((_element, segmentId, flowId) => ({
      segmentId, flowId, lines: [0, 1, 2, 3].map((index) => ({ left: 50, right: 450,
        top: (segmentId === 'p' ? 50 : 270) + index * 50,
        bottom: (segmentId === 'p' ? 90 : 310) + index * 50 })),
    }));
    const params = { ...options(), onResumeSegment: vi.fn() };
    const hook = renderHook(() => useEyeTracking(params));
    result = hook.result;
    await act(async () => { await result.current.start(); });
    await calibrateFully();
    expect(result.current.phase).toBe('gaze-preview');
    expect(result.current.calibrated).toBe(true);
    expect(result.current.targets).toEqual([]);
    for (let i = 0; i < 12; i++) await tick({ x: 200, y: 120 });
    expect(params.onResumeSegment).toHaveBeenCalledExactlyOnceWith('p', 'session', 'calibrated');
    expect(result.current.resumeEligible).toBe(true);
    expect(result.current.message).toContain('17 điểm');
    act(() => {
      vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
      document.dispatchEvent(new Event('visibilitychange'));
    });
    for (let i = 0; i < 4; i++) await tick(null);
    expect(result.current.resumeEligible).toBe(true);
    expect(params.onResumeSegment).toHaveBeenCalledTimes(1);
    act(() => {
      vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await tick({ x: 200, y: 120 });
    expect(result.current.resumeEligible).toBe(true);
    await tick(null);
    expect(result.current.resumeEligible).toBe(false);
    hook.unmount();
  });

  it('opens the camera only on request, supports cancelling initialization, and ignores late callbacks', async () => {
    let loaded!: () => void;
    mocks.initialize.mockImplementationOnce(() => new Promise<void>((resolve) => { loaded = resolve; }));
    const hook = renderHook(() => useEyeTracking(options()));
    result = hook.result;
    expect(mocks.initialize).not.toHaveBeenCalled();
    let pending!: Promise<void>;
    act(() => { pending = result.current.start(); });
    expect(result.current.phase).toBe('starting');
    act(() => result.current.stop());
    await act(async () => { loaded(); await pending; });
    expect(result.current.phase).toBe('idle');
    expect(callbacks.size).toBe(0);
    expect(mocks.dispose).toHaveBeenCalled();
    hook.unmount();
  });

  it('runs click-confirmed 17-point calibration, then previews gaze until stopped', async () => {
    const params = options();
    const hook = renderHook((p) => useEyeTracking(p), { initialProps: params });
    result = hook.result;
    await act(async () => { await result.current.start(); });
    await tick(null);
    expect(result.current.faceDetected).toBe(true);
    let calibration!: Promise<void>;
    act(() => { calibration = result.current.calibrate(); });
    await act(async () => { await vi.advanceTimersByTimeAsync(500); await calibration; });
    // The layer stays on the first dot until the reader looks at it and clicks.
    await tick(null);
    expect(result.current.phase).toBe('calibrating');
    expect(result.current.targetIndex).toBe(1);
    expect(result.current.capturingPoint).toBe(false);
    for (let point = 1; point <= 17; point++) {
      act(() => result.current.confirmTarget());
      expect(result.current.capturingPoint).toBe(true);
      for (let i = 0; i < 25 && result.current.targetIndex === point && result.current.phase === 'calibrating'; i++) {
        await tick(null);
      }
      expect(result.current.capturingPoint).toBe(false);
    }
    expect(result.current.phase).toBe('gaze-preview');
    expect(result.current.targets).toEqual([]);
    expect(mocks.calibrate).toHaveBeenCalledTimes(1);
    expect(mocks.calibrate.mock.calls[0][0]).toHaveLength(0); // Images released after synchronous fitting.
    await tick({ x: 50, y: 40 }); // Predict across the viewport, including outside the reading column.
    expect(result.current.gazeRef.current).toMatchObject({ x: 50, y: 40 });
    await tick(null);
    expect(result.current.gazeRef.current).toBeNull();
    await tick({ x: 120, y: 150 });
    act(() => {
      vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(result.current.gazeRef.current).toBeNull();
    await tick({ x: 120, y: 150 });
    expect(result.current.gazeRef.current).toBeNull();
    act(() => {
      vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await tick({ x: 120, y: 150 });
    expect(result.current.gazeRef.current).toMatchObject({ x: 120, y: 150 });
    await act(async () => { hook.rerender({ ...params, layoutKey: 'larger-font' }); });
    expect(result.current.phase).toBe('paused');
    expect(mocks.dispose).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(400); });
    expect(result.current.phase).toBe('paused');
    await act(async () => { hook.rerender({ ...params, stopRequested: true }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(result.current.phase).toBe('idle');
    // Calibrated engine is kept for reuse; only the camera is released.
    expect(mocks.releaseCamera).toHaveBeenCalled();
    expect(mocks.dispose).not.toHaveBeenCalled();
  });

  it('skips calibration when the reminder is turned back on after a successful one', async () => {
    const params = options();
    const hook = renderHook((p) => useEyeTracking(p), { initialProps: params });
    result = hook.result;
    await act(async () => { await result.current.start(); });
    await calibrateFully();
    expect(result.current.calibrated).toBe(true);
    act(() => result.current.stop());
    expect(result.current.phase).toBe('idle');
    expect(mocks.dispose).not.toHaveBeenCalled();
    expect(mocks.releaseCamera).toHaveBeenCalledTimes(1);
    await act(async () => { await result.current.start(); });
    // Same engine instance serves the new run: camera reopens, calibration is reused.
    expect(mocks.initialize).toHaveBeenCalledTimes(2);
    expect(mocks.calibrate).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toBe('gaze-preview');
    expect(result.current.calibrated).toBe(true);
    expect(result.current.stream).not.toBeNull();
    hook.unmount();
    expect(mocks.dispose).toHaveBeenCalled();
  });

  it('disposes on user/document scope changes and never auto-restarts', async () => {
    const params = options();
    const hook = renderHook((p) => useEyeTracking(p), { initialProps: params });
    result = hook.result;
    await act(async () => { await result.current.start(); });
    await act(async () => { hook.rerender({ ...params, scopeKey: 'another-document:user' }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(result.current.phase).toBe('idle');
    expect(mocks.initialize).toHaveBeenCalledTimes(1);
    expect(mocks.dispose).toHaveBeenCalled();
  });
});
