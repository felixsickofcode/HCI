import { describe, expect, it } from 'vitest';
import { GazeResumeTracker } from './gaze-resume';
import type { GazeSegmentGeometry } from './gaze-geometry';

const geometries: GazeSegmentGeometry[] = ['p', 'q'].map((segmentId, index) => ({
  segmentId, flowId: 'main', lines: [0, 1, 2].map((line) => ({
    left: 50, right: 450, top: 50 + index * 200 + line * 30, bottom: 70 + index * 200 + line * 30,
  })),
}));

describe('calibrated gaze resume checkpoint', () => {
  it('requires multiple fixations and dwell, then identifies a paragraph without a quality report', () => {
    const tracker = new GazeResumeTracker(30);
    for (let timestamp = 0; timestamp < 700; timestamp += 160) {
      expect(tracker.update({ x: 200, y: 90, timestamp }, geometries)).toBeNull();
    }
    expect(tracker.update({ x: 200, y: 90, timestamp: 800 }, geometries)).toBe('p');
  });
  it('drops stale confirmations on missing samples, long gaps and explicit resets', () => {
    const tracker = new GazeResumeTracker(30);
    for (let timestamp = 0; timestamp <= 1000; timestamp += 200) tracker.update({ x: 200, y: 90, timestamp }, geometries);
    expect(tracker.update(null, geometries)).toBeNull();
    expect(tracker.update({ x: 200, y: 90, timestamp: 1200 }, geometries)).toBeNull();
    for (let timestamp = 1400; timestamp <= 2400; timestamp += 200) tracker.update({ x: 200, y: 90, timestamp }, geometries);
    expect(tracker.update({ x: 200, y: 90, timestamp: 5000 }, geometries)).toBeNull();
    tracker.reset();
    expect(tracker.update({ x: 200, y: 90, timestamp: 5200 }, geometries)).toBeNull();
  });
  it('never chooses the nearest paragraph in large gaps or unresolved short blocks', () => {
    const tracker = new GazeResumeTracker(30);
    for (let timestamp = 0; timestamp < 2000; timestamp += 160) {
      expect(tracker.update({ x: 200, y: 190, timestamp }, geometries)).toBeNull();
    }
    tracker.reset();
    for (let timestamp = 0; timestamp < 2000; timestamp += 160) {
      expect(tracker.update({ x: 200, y: 60, timestamp }, [{ ...geometries[0], lines: [geometries[0].lines[0]] }])).toBeNull();
    }
  });
});
