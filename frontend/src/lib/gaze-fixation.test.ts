import { describe, expect, it } from 'vitest';
import { GazeFixationDetector } from './gaze-fixation';

const sample = (timestamp: number, x = 100, y = 100) => ({ timestamp, x, y });

describe('I-DT fixation detector', () => {
  it('emits bounded stable windows with sample deviations and a measurement-noise floor', () => {
    const detector = new GazeFixationDetector(40);
    expect(detector.update(sample(0))).toBeNull();
    expect(detector.update(sample(80, 102))).toBeNull();
    expect(detector.update(sample(160, 101))).toMatchObject({ x: 101, y: 100,
      sigmaX: 25, sigmaY: 25, sampleCount: 3, timestamp: 160 });
  });
  it('closes a stable cluster on a saccade', () => {
    const detector = new GazeFixationDetector();
    detector.update(sample(0));
    detector.update(sample(120));
    expect(detector.update(sample(140, 300))).toMatchObject({ x: 100, timestamp: 120, sampleCount: 2 });
  });
  it('does not join a long gap or emit short/invalid clusters', () => {
    const detector = new GazeFixationDetector();
    detector.update(sample(0));
    detector.update(sample(100));
    expect(detector.update(sample(2000))).toBeNull();
    expect(detector.flush(2100)).toBeNull();
    detector.update(sample(3000));
    detector.update(sample(3120));
    expect(detector.flush(5000)).toBeNull();
    detector.update(sample(6000));
    expect(detector.update(sample(6100, NaN))).toBeNull();
    expect(detector.flush(6200)).toBeNull();
  });
  it('flushes the last cluster without counting time after its last sample', () => {
    const detector = new GazeFixationDetector();
    detector.update(sample(0));
    detector.update(sample(120));
    expect(detector.flush(200)).toMatchObject({ timestamp: 120, sampleCount: 2 });
    expect(detector.flush(300)).toBeNull();
  });
});
