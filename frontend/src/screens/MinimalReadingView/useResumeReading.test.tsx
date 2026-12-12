import { StrictMode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RESUME_DEPARTURE_STORAGE_KEY, RESUME_PROMPT_MS, useResumeReading, type UseResumeReadingParams } from './useResumeReading';

let main: HTMLElement;
let hidden: boolean;
let scopeIndex = 0;
let params: UseResumeReadingParams;
beforeEach(() => {
  vi.useFakeTimers();
  hidden = false;
  sessionStorage.removeItem(RESUME_DEPARTURE_STORAGE_KEY);
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  main = document.createElement('main');
  main.innerHTML = '<p data-segment-id="p">Reading source</p><p data-segment-id="q">Another source</p>';
  document.body.append(main);
  params = { enabled: true, scopeKey: `session-${++scopeIndex}`, segmentId: 'p', source: 'calibrated',
    mainRef: { current: main }, onCounter: vi.fn(), onAccept: vi.fn(), onEvent: vi.fn() };
});
afterEach(() => { main.remove(); vi.useRealTimers(); });

function visibility(value: boolean) {
  act(() => { hidden = value; document.dispatchEvent(new Event('visibilitychange')); });
}
function away() { visibility(true); visibility(false); }

describe('a prompt on every reader return', () => {
  it('shows immediately even if the paragraph is still visible and never auto-scrolls', () => {
    const { result } = renderHook(() => useResumeReading(params));
    expect(result.current.visible).toBe(false);
    away();
    expect(result.current.visible).toBe(true);
    expect(result.current.segmentId).toBe('p');
    expect(params.onAccept).not.toHaveBeenCalled();
    expect(params.onEvent).toHaveBeenCalledWith('resume_departed', 'p', 'calibrated', undefined);
    expect(params.onEvent).toHaveBeenCalledWith('resume_returned', 'p', 'calibrated', undefined);
    expect(params.onEvent).toHaveBeenCalledWith('resume_shown', 'p', 'calibrated', undefined);
  });
  it('shows again for the same paragraph after dismissal or acceptance on an earlier return', () => {
    const { result } = renderHook(() => useResumeReading(params));
    away();
    act(() => result.current.dismiss());
    expect(result.current.visible).toBe(false);
    away();
    expect(result.current.visible).toBe(true);
    act(() => result.current.accept());
    expect(params.onAccept).toHaveBeenCalledWith('p');
    away();
    expect(result.current.visible).toBe(true);
    expect(vi.mocked(params.onCounter).mock.calls.map(([event]) => event)).toEqual([
      'resume_shown', 'resume_dismissed', 'resume_shown', 'resume_accepted', 'resume_shown',
    ]);
  });
  it('deduplicates blur/visibility/page lifecycle events for one physical return', () => {
    const { result } = renderHook(() => useResumeReading(params));
    act(() => window.dispatchEvent(new Event('blur')));
    visibility(true);
    act(() => window.dispatchEvent(new Event('pagehide')));
    act(() => window.dispatchEvent(new Event('beforeunload')));
    visibility(false);
    expect(result.current.visible).toBe(false);
    act(() => window.dispatchEvent(new Event('focus')));
    act(() => window.dispatchEvent(new Event('pageshow')));
    expect(result.current.visible).toBe(true);
    expect(params.onCounter).toHaveBeenCalledExactlyOnceWith('resume_shown');
    expect(vi.mocked(params.onEvent!).mock.calls.map(([event]) => event)).toEqual([
      'resume_departed', 'resume_returned', 'resume_shown',
    ]);
  });
  it('does not hide because a scroll/reflow says the paragraph is visible', () => {
    const { result } = renderHook(() => useResumeReading(params));
    away();
    act(() => vi.advanceTimersByTime(RESUME_PROMPT_MS - 1));
    act(() => main.dispatchEvent(new Event('scroll')));
    expect(result.current.visible).toBe(true);
    act(() => main.dispatchEvent(new Event('wheel')));
    expect(result.current.visible).toBe(false);
  });
  it('auto-hides after the countdown without counting a dismissal', () => {
    const { result } = renderHook(() => useResumeReading(params));
    away();
    act(() => vi.advanceTimersByTime(RESUME_PROMPT_MS));
    expect(result.current.visible).toBe(false);
    expect(vi.mocked(params.onCounter).mock.calls.map(([event]) => event)).toEqual(['resume_shown']);
    expect(params.onEvent).not.toHaveBeenCalledWith('resume_dismissed', 'p', 'calibrated', undefined);
    away();
    expect(result.current.visible).toBe(true);
  });
  it('offers a generic prompt when there is no gaze/paragraph ID', () => {
    const { result } = renderHook(() => useResumeReading({ ...params, segmentId: null, source: 'none' }));
    away();
    expect(result.current.visible).toBe(true);
    expect(result.current.segmentId).toBeNull();
    act(() => result.current.accept());
    expect(params.onAccept).toHaveBeenCalledWith(null);
  });
  it('freezes the departure checkpoint while live gaze or reader position changes', () => {
    const { result, rerender } = renderHook((p) => useResumeReading(p), { initialProps: params });
    visibility(true);
    rerender({ ...params, segmentId: 'q', source: 'reader_position' });
    visibility(false);
    expect(result.current.segmentId).toBe('p');
    rerender({ ...params, segmentId: null, source: 'none' });
    expect(result.current.visible).toBe(true);
    expect(result.current.segmentId).toBe('p');
  });
  it('uses the current reading fallback and its real source if a saved paragraph disappeared', () => {
    const { result, rerender } = renderHook((p) => useResumeReading(p), { initialProps: { ...params, segmentId: 'gone' } });
    visibility(true);
    rerender({ ...params, segmentId: 'q', source: 'reader_position' });
    visibility(false);
    expect(result.current.segmentId).toBe('q');
    expect(params.onEvent).toHaveBeenCalledWith('resume_shown', 'q', 'reader_position', undefined);
  });
  it('honors an explicit feature opt-out and logs its reason', () => {
    const { result } = renderHook(() => useResumeReading({ ...params, enabled: false }));
    away();
    expect(result.current.visible).toBe(false);
    expect(params.onEvent).toHaveBeenCalledWith('resume_unavailable', 'p', 'calibrated', 'disabled');
    expect(params.onCounter).not.toHaveBeenCalled();
  });
  it('returns from another screen immediately with an ID-only departure marker', async () => {
    const first = renderHook(() => useResumeReading(params));
    first.unmount();
    await act(async () => { await Promise.resolve(); });
    const marker = JSON.parse(sessionStorage.getItem(RESUME_DEPARTURE_STORAGE_KEY)!);
    expect(marker).toEqual({ scope: params.scopeKey, id: 'p', source: 'calibrated' });
    const returned = renderHook(() => useResumeReading(params));
    act(() => vi.advanceTimersByTime(1));
    expect(returned.result.current.visible).toBe(true);
    expect(sessionStorage.getItem(RESUME_DEPARTURE_STORAGE_KEY)).toBeNull();
  });
  it('keeps the reload marker through incidental focus until the next pageshow', () => {
    const { result } = renderHook(() => useResumeReading(params));
    act(() => window.dispatchEvent(new Event('beforeunload')));
    act(() => window.dispatchEvent(new Event('focus')));
    expect(result.current.visible).toBe(false);
    expect(sessionStorage.getItem(RESUME_DEPARTURE_STORAGE_KEY)).not.toBeNull();
    act(() => window.dispatchEvent(new Event('pageshow')));
    expect(result.current.visible).toBe(true);
    expect(sessionStorage.getItem(RESUME_DEPARTURE_STORAGE_KEY)).toBeNull();
  });
  it('does not mistake StrictMode replay or session initialization for a user return', async () => {
    const { result, rerender } = renderHook((p) => useResumeReading(p), { initialProps: params,
      wrapper: ({ children }) => <StrictMode>{children}</StrictMode> });
    await act(async () => { await Promise.resolve(); });
    act(() => vi.advanceTimersByTime(10));
    expect(result.current.visible).toBe(false);
    expect(params.onEvent).not.toHaveBeenCalled();
    rerender({ ...params, scopeKey: 'another-session' });
    await act(async () => { await Promise.resolve(); });
    act(() => vi.advanceTimersByTime(10));
    expect(result.current.visible).toBe(false);
    expect(params.onEvent).not.toHaveBeenCalled();
  });
  it('does not carry another document/session prompt into the current session', async () => {
    const first = renderHook(() => useResumeReading(params));
    first.unmount();
    await act(async () => { await Promise.resolve(); });
    const returned = renderHook(() => useResumeReading({ ...params, scopeKey: 'new-document' }));
    act(() => vi.advanceTimersByTime(10));
    expect(returned.result.current.visible).toBe(false);
  });
});
