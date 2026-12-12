import { describe, expect, it } from 'vitest';
import { GazeAssignmentFilter, GazeSegmentDecider, normalCdf, segmentLogLikelihood,
  type GazeFixation, type GazePosterior } from './gaze-assignment';
import type { GazeSegmentGeometry } from './gaze-geometry';

const segment = (segmentId: string, top: number, lines = 1): GazeSegmentGeometry => ({
  segmentId,
  flowId: 'main',
  lines: Array.from({ length: lines }, (_, index) => ({
    left: 100,
    right: 400,
    top: top + index * 30,
    bottom: top + index * 30 + 20,
  })),
});

const fixation = (x: number, y: number, timestamp: number, sigma = 10): GazeFixation =>
  ({ x, y, sigmaX: sigma, sigmaY: sigma, timestamp, sampleCount: 3 });

const posterior = (segmentId: string | null, timestamp: number, confidence = 0.9,
  margin = 0.5): GazePosterior => ({
  timestamp,
  probabilities: segmentId ? { [segmentId]: confidence } : {},
  unknown: segmentId ? 1 - confidence : 1,
  confidence: segmentId ? confidence : 0,
  margin: segmentId ? margin : 0,
});

describe('gaze assignment', () => {
  it('approximates the normal distribution', () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
    expect(normalCdf(-1.96)).toBeCloseTo(0.025, 3);
  });

  it('scores the paragraph whose line box contains the fixation highest', () => {
    const a = segment('a', 100);
    const b = segment('b', 200);
    expect(segmentLogLikelihood(fixation(250, 110, 0), a)).toBeGreaterThan(
      segmentLogLikelihood(fixation(250, 110, 0), b));
    expect(segmentLogLikelihood(fixation(250, 210, 0), b)).toBeGreaterThan(
      segmentLogLikelihood(fixation(250, 210, 0), a));
  });

  it('accumulates evidence and falls back to unknown when no line is plausible', () => {
    const filter = new GazeAssignmentFilter();
    const first = filter.update(fixation(250, 110, 0), [segment('a', 100), segment('b', 200)]);
    expect(first?.probabilities.a).toBeGreaterThan(first?.probabilities.b ?? 0);
    expect(first?.confidence).toBeGreaterThan(0.5);
    const away = filter.update(fixation(250, 500, 200), [segment('a', 100), segment('b', 200)]);
    expect(away?.unknown).toBeGreaterThan(away?.confidence ?? 0);
  });

  it('finds the matching line inside a multi-line paragraph', () => {
    const multi = segment('a', 100, 4);
    const far = segment('b', 300);
    const evidence = fixation(250, 190, 0);
    expect(segmentLogLikelihood(evidence, multi)).toBeGreaterThan(-1);
    expect(segmentLogLikelihood(evidence, multi)).toBeGreaterThan(segmentLogLikelihood(evidence, far));
  });

  it('confirms a candidate only after the hold time', () => {
    const decider = new GazeSegmentDecider();
    expect(decider.update(posterior('a', 0))).toMatchObject({ segmentId: null, state: 'candidate' });
    expect(decider.update(posterior('a', 200))).toMatchObject({ segmentId: null, state: 'candidate' });
    expect(decider.update(posterior('a', 300))).toMatchObject({ segmentId: null, state: 'candidate' });
    expect(decider.update(posterior('a', 600))).toMatchObject({ segmentId: 'a', state: 'confirmed' });
  });

  it('keeps the current paragraph until a switch has been held', () => {
    const decider = new GazeSegmentDecider();
    decider.update(posterior('a', 0));
    decider.update(posterior('a', 600));
    expect(decider.update(posterior('b', 800))).toMatchObject({ segmentId: 'a', state: 'confirmed' });
    expect(decider.update(posterior('b', 1100))).toMatchObject({ segmentId: 'a', state: 'confirmed' });
    expect(decider.update(posterior('b', 1400))).toMatchObject({ segmentId: 'b', state: 'confirmed' });
  });

  it('releases a stale paragraph only after the release hold', () => {
    const decider = new GazeSegmentDecider();
    decider.update(posterior('a', 0));
    decider.update(posterior('a', 600));
    expect(decider.update(posterior(null, 800))).toMatchObject({ segmentId: 'a', state: 'confirmed' });
    expect(decider.update(posterior(null, 1400))).toMatchObject({ segmentId: 'a', state: 'confirmed' });
    expect(decider.update(posterior(null, 1600))).toMatchObject({ segmentId: null, state: 'unknown' });
  });

  it('drops stale state after a long sample gap', () => {
    const decider = new GazeSegmentDecider();
    decider.update(posterior('a', 0));
    decider.update(posterior('a', 600));
    expect(decider.update(posterior('b', 2200))).toMatchObject({ segmentId: null, state: 'candidate' });
  });
});
