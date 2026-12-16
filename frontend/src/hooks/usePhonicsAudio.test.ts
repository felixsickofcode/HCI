import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as phonicsVoice from '../lib/phonics-voice';
import { usePhonicsAudio } from './usePhonicsAudio';

class MockAudio {
  static latest: MockAudio | null = null;
  src = '';
  defaultPlaybackRate = 1;
  playbackRate = 1;
  volume = 1;
  currentTime = 0;
  paused = true;
  duration = 0.4;
  onloadedmetadata: (() => void) | null = null;
  ontimeupdate: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  playedSrcs: string[] = [];

  constructor() {
    MockAudio.latest = this;
  }

  play() {
    this.paused = false;
    this.playedSrcs.push(this.src);
    return Promise.resolve();
  }

  pause() {
    this.paused = true;
  }

  finish() {
    this.paused = true;
    this.onended?.();
  }
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe('usePhonicsAudio.playSequence', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    if (MockAudio.latest) {
      MockAudio.latest.playedSrcs = [];
    }
    vi.stubGlobal('Audio', MockAudio);
    vi.spyOn(phonicsVoice, 'resolvePhonicsAudioUrl').mockImplementation(
      async (text) => `/assets/audio/phonics/hoaimy/${encodeURIComponent(text)}.mp3`,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('plays each segment in order with gapMs between segments and finishes cleanly', async () => {
    const onEnded = vi.fn();
    const { result } = renderHook(() => usePhonicsAudio());
    const segments = ['hờ', 'ô', 'hô', 'huyền', 'hồ'];

    act(() => {
      result.current.playSequence(segments, { gapMs: 250, activeKey: 'hồ', onEnded });
    });

    await act(async () => {
      await flushMicrotasks();
    });

    const audio = MockAudio.latest!;
    expect(audio).toBeDefined();
    expect(result.current.isPlaying).toBe(true);
    expect(result.current.activeUrl).toBe('hồ');
    expect(audio.playbackRate).toBe(0.8);
    expect(audio.playedSrcs).toEqual([`/assets/audio/phonics/hoaimy/${encodeURIComponent('hờ')}.mp3`]);

    for (let i = 1; i < segments.length; i += 1) {
      act(() => {
        audio.finish();
      });
      // Ở mức 1.0×, playbackRate = 0.8 nên khoảng nghỉ là round(250 / 0.8) = 313 ms.
      await act(async () => {
        vi.advanceTimersByTime(300);
        await flushMicrotasks();
      });
      expect(audio.playedSrcs).toHaveLength(i);

      await act(async () => {
        vi.advanceTimersByTime(13);
        await flushMicrotasks();
      });
      expect(audio.playedSrcs).toHaveLength(i + 1);
      expect(audio.playedSrcs[i]).toBe(
        `/assets/audio/phonics/hoaimy/${encodeURIComponent(segments[i])}.mp3`,
      );
    }

    act(() => {
      audio.finish();
    });
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.activeUrl).toBeNull();
    expect(onEnded).toHaveBeenCalledTimes(1);
  });

  it('stops the entire sequence when stop() is called', async () => {
    const onEnded = vi.fn();
    const { result } = renderHook(() => usePhonicsAudio());

    act(() => {
      result.current.playSequence(['hờ', 'ô', 'hô', 'huyền', 'hồ'], { gapMs: 250, onEnded });
    });

    await act(async () => {
      await flushMicrotasks();
    });

    const audio = MockAudio.latest!;
    expect(audio.playedSrcs).toHaveLength(1);

    // Kết thúc đoạn 1 để bắt đầu khoảng nghỉ, rồi gọi stop() trước khi đoạn 2 chạy
    act(() => {
      audio.finish();
    });
    act(() => {
      result.current.stop();
    });

    await act(async () => {
      vi.advanceTimersByTime(1000);
      await flushMicrotasks();
    });

    expect(audio.playedSrcs).toHaveLength(1);
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.activeUrl).toBeNull();
    expect(onEnded).not.toHaveBeenCalled();
  });
});
