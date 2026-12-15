import { describe, expect, it } from 'vitest';
import {
  PHONICS_AUDIO_BASE_RATE,
  toAudioPlaybackRate,
  toStrokeGuideSpeed,
} from './phonics-speed';

describe('phonics-speed', () => {
  it('applies PHONICS_AUDIO_BASE_RATE = 0.8 to audio playback rate at every speed chip', () => {
    expect(PHONICS_AUDIO_BASE_RATE).toBe(0.8);
    expect(toAudioPlaybackRate(0.6)).toBe(0.48);
    expect(toAudioPlaybackRate(0.8)).toBe(0.64);
    expect(toAudioPlaybackRate(1.0)).toBe(0.8);
    expect(toAudioPlaybackRate(1.2)).toBe(0.96);
  });

  it('keeps stroke guide speed unchanged', () => {
    expect(toStrokeGuideSpeed(1.0)).toBe(0.85);
    expect(toStrokeGuideSpeed(0.8)).toBe(0.68);
  });
});
