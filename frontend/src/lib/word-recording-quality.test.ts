import { describe, expect, it } from 'vitest';

const modulePath = './word-recording-quality';
const loadQuality = () => import(/* @vite-ignore */ modulePath) as Promise<typeof import('./word-recording-quality')>;

function clip({ seconds = 2, start = 0.5, voicedSeconds = 0.4, amplitude = 0.12 } = {}) {
  const samples = new Float32Array(Math.round(seconds * 16000));
  for (let index = Math.round(start * 16000); index < Math.min(samples.length, (start + voicedSeconds) * 16000); index += 1) {
    samples[index] = amplitude * Math.sin(index * 2 * Math.PI * 400 / 16000);
  }
  return samples;
}

describe('word recording quality', () => {
  it.each([new Float32Array(32000), new Float32Array(32000).fill(0.2)])('rejects silence including a DC-only signal', async samples => {
    const { prepareWordRecordingSamples } = await loadQuality();
    expect(() => prepareWordRecordingSamples(samples)).toThrow(/chưa nghe rõ|quá nhỏ/);
  });

  it('rejects an accidental very short recording', async () => {
    const { prepareWordRecordingSamples } = await loadQuality();
    expect(() => prepareWordRecordingSamples(clip({ seconds: 0.3, start: 0, voicedSeconds: 0.3 }))).toThrow(/quá ngắn/);
  });

  it('rejects a weak recording rather than amplifying background noise', async () => {
    const { prepareWordRecordingSamples } = await loadQuality();
    expect(() => prepareWordRecordingSamples(clip({ amplitude: 0.002 }))).toThrow(/chưa nghe rõ|quá nhỏ/);
  });

  it('rejects a click with too little sustained audio', async () => {
    const { prepareWordRecordingSamples } = await loadQuality();
    expect(() => prepareWordRecordingSamples(clip({ voicedSeconds: 0.04 }))).toThrow(/quá ngắn/);
  });

  it('rejects a clipped signal', async () => {
    const { prepareWordRecordingSamples } = await loadQuality();
    const samples = new Float32Array(32000);
    for (let index = 8000; index < 14400; index += 1) samples[index] = index % 2 ? 1 : -1;
    expect(() => prepareWordRecordingSamples(samples)).toThrow(/vỡ|quá lớn/);
  });

  it('trims excess silence, preserves context around a short word, and limits gain', async () => {
    const { prepareWordRecordingSamples } = await loadQuality();
    const samples = clip({ seconds: 5, start: 2 });
    const original = samples.slice();
    const prepared = prepareWordRecordingSamples(samples);
    expect(prepared.length).toBe(16000);
    expect(Math.max(...prepared)).toBeCloseTo(0.36, 3);
    expect(prepared.slice(0, 3000).every(value => Math.abs(value) < 0.00001)).toBe(true);
    expect(prepared.slice(-3000).every(value => Math.abs(value) < 0.00001)).toBe(true);
    expect(samples).toEqual(original);
  });

  it('accepts a naturally short syllable without requiring prolonged speech', async () => {
    const { prepareWordRecordingSamples } = await loadQuality();
    const prepared = prepareWordRecordingSamples(clip({ seconds: 1, start: 0.4, voicedSeconds: 0.18 }));
    expect(prepared.length).toBe(16000);
    expect(prepared.some(value => Math.abs(value) > 0.1)).toBe(true);
  });

  it('reduces a strong clean signal to a safe peak without clipping', async () => {
    const { prepareWordRecordingSamples } = await loadQuality();
    const prepared = prepareWordRecordingSamples(clip({ amplitude: 0.95 }));
    expect(Math.max(...prepared)).toBeCloseTo(0.8, 3);
    expect(Math.min(...prepared)).toBeGreaterThanOrEqual(-0.801);
  });
});
