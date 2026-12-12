import { describe, expect, it } from 'vitest';
import { KalmanGazeFilter, type GazeSample } from './gaze-filter';

// Deterministic noise so the assertions below are stable between runs.
function noiseSequence(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return (state / 4294967296 - 0.5) * 2;
  };
}

function standardDeviation(values: number[]): number {
  return Math.sqrt(values.reduce((sum, value) => sum + value ** 2, 0) / values.length);
}

/** Feeds samples every 33 ms, like a 30 fps camera. */
function feed(filter: KalmanGazeFilter, samples: Array<Partial<GazeSample>>): GazeSample[] {
  return samples.map((sample, index) =>
    filter.update({ x: sample.x ?? 0, y: sample.y ?? 0, timestamp: sample.timestamp ?? index * 33 })!)
    .filter((sample) => sample !== null);
}

describe('Kalman constant-velocity gaze filter', () => {
  it('smooths stationary noise to a fraction of the raw jitter', () => {
    const filter = new KalmanGazeFilter(25, 3000, 1500);
    const noise = noiseSequence(12345);
    const raw: number[] = [];
    const filtered: number[] = [];
    for (let index = 0; index < 150; index++) {
      const x = 400 + noise() * 25;
      const y = 300 + noise() * 25;
      const output = filter.update({ x, y, timestamp: index * 33 });
      if (index >= 20) { raw.push(x - 400); filtered.push(output!.x - 400); }
    }
    expect(standardDeviation(filtered)).toBeLessThan(standardDeviation(raw) / 1.8);
  });

  it('follows a constant-velocity target without the lag of a first-order smoother', () => {
    const filter = new KalmanGazeFilter(25, 3000, 1500);
    const velocity = 300; // CSS px per second, a slow line-by-line sweep.
    let last: GazeSample | null = null;
    for (let index = 0; index <= 120; index++) {
      const truth = velocity * (index * 33 / 1000);
      last = filter.update({ x: truth, y: 100, timestamp: index * 33 });
    }
    expect(last!.x).toBeGreaterThan(velocity * (120 * 33 / 1000) - 10);
  });

  it('settles at a genuine new target without outlier rejection', () => {
    const filter = new KalmanGazeFilter(25, 3000, 1500);
    feed(filter, Array.from({ length: 10 }, () => ({ x: 0, y: 0 })));
    for (let index = 10; index <= 45; index++) {
      const output = filter.update({ x: 400, y: 300, timestamp: index * 33 });
      if (index === 30) {
        expect(Math.abs(output!.x - 400)).toBeLessThan(5);
        expect(Math.abs(output!.y - 300)).toBeLessThan(5);
      }
      if (index === 45) {
        expect(output!.x).toBeCloseTo(400, 1);
        expect(output!.y).toBeCloseTo(300, 1);
      }
    }
  });

  it('ignores duplicate or stale frames and resets on invalid samples or long gaps', () => {
    const filter = new KalmanGazeFilter(25, 3000, 1500);
    filter.update({ x: 100, y: 100, timestamp: 100 });
    expect(filter.update({ x: 200, y: 200, timestamp: 100 })).toBeNull();
    expect(filter.update({ x: NaN, y: 0, timestamp: 200 })).toBeNull();
    expect(filter.update({ x: 500, y: 500, timestamp: 300 })?.x).toBe(500);
    expect(filter.update({ x: 100, y: 100, timestamp: 2000 })?.x).toBe(100);
  });

  it('rejects invalid configuration', () => {
    expect(() => new KalmanGazeFilter(0, 3000, 1500)).toThrow();
    expect(() => new KalmanGazeFilter(25, Number.NaN, 1500)).toThrow();
    expect(() => new KalmanGazeFilter(25, 3000, 0)).toThrow();
  });
});
