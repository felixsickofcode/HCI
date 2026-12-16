import { describe, expect, it } from 'vitest';
import { GazeObservation } from './gaze-observation';

describe('gaze dwell and revisits', () => {
  it('uses fresh timestamps, counts only confirmed intervals and does not backfill dwell', () => {
    const observer = new GazeObservation(600, 1000);
    expect(observer.update('a', 0)).toBeNull();
    expect(observer.update('a', 599)).toBeNull();
    expect(observer.update('a', 600)).toEqual({ regionId: 'a', observedMs: 0, revisitCount: 0 });
    expect(observer.update('a', 700)?.observedMs).toBe(100);
    expect(observer.update('a', 700)).toBeNull();
    expect(observer.update(null, 800)).toBeNull();
    expect(observer.activeRegionId).toBeNull();
    expect(observer.update('a', 900)).toBeNull();
    expect(observer.update('a', 1500)?.observedMs).toBe(0);
  });
  it('counts A → B → A only when all three visits are confirmed', () => {
    const observer = new GazeObservation(600, 1500);
    observer.update('a', 0); observer.update('a', 600);
    observer.update('b', 700); observer.update('b', 1300);
    observer.update('a', 1400);
    expect(observer.update('a', 2000)?.revisitCount).toBe(1);
    expect(observer.update('a', 2100)?.revisitCount).toBe(0);
  });
  it('does not count jitter to an unconfirmed neighbor as a revisit', () => {
    const observer = new GazeObservation(600, 1500);
    observer.update('a', 0); observer.update('a', 600);
    observer.update('b', 700); observer.update('a', 800);
    expect(observer.update('a', 1400)?.revisitCount).toBe(0);
  });
  it('breaks revisit history and time on long loss, app navigation, scroll or reflow reset', () => {
    const observer = new GazeObservation(600, 1000);
    observer.update('a', 0); observer.update('a', 600);
    observer.update('b', 700); observer.update('b', 1300);
    observer.update('a', 3000);
    expect(observer.update('a', 3600)?.revisitCount).toBe(0);
    observer.reset();
    expect(observer.activeRegionId).toBeNull();
    expect(observer.update('b', 4000)).toBeNull();
    expect(observer.update('b', 4600)?.revisitCount).toBe(0);
  });
  it('also resets history when fresh frames keep reporting no valid region for a long time', () => {
    const observer = new GazeObservation(600, 1000);
    observer.update('a', 0); observer.update('a', 600);
    observer.update('b', 700); observer.update('b', 1300);
    for (let timestamp = 1400; timestamp <= 3000; timestamp += 100) observer.update(null, timestamp);
    observer.update('a', 3100);
    expect(observer.update('a', 3700)?.revisitCount).toBe(0);
  });
});
