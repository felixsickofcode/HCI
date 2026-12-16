import { describe, expect, it } from 'vitest';
import { configFromGazeTrials, measureGazeTrial, regionValidationTargets, summarizeGazeTrials } from './gaze-quality';
import { groupGazeRegions } from './gaze-regions';
import { sanitizeGazeLayouts } from './gaze-session';
import { createSession, sanitizeSession } from './reading-session';

const trial = (id: string | null, expectedRegionId = 'a') => measureGazeTrial(
  { x: 100, y: 100, expectedRegionId }, [{ x: 110, y: 120, timestamp: 100 }], 1, id, id ? 600 : null);

describe('independent gaze quality and persistence', () => {
  it('counts trials rather than treating frames as independent attempts', () => {
    const manyFrames = measureGazeTrial({ x: 0, y: 0, expectedRegionId: 'a' },
      Array.from({ length: 100 }, (_, timestamp) => ({ x: 1, y: 1, timestamp })), 100, 'a', 600);
    expect(summarizeGazeTrials([manyFrames], 10)).toMatchObject({ trialCount: 1, passed: false });
  });
  it('cannot pass by discarding nearly all opportunities', () => {
    expect(summarizeGazeTrials([trial('a'), ...Array.from({ length: 9 }, () => trial(null))], 10))
      .toMatchObject({ accuracy: 1, coverage: 0.1, passed: false });
    expect(summarizeGazeTrials([trial('a'), trial('a'), trial('a'), trial('a'), trial(null)], 10))
      .toMatchObject({ accuracy: 1, coverage: 0.8, wrongCount: 0, passed: true });
    expect(summarizeGazeTrials([trial('a'), trial('a'), trial('a'), trial('b'), trial(null)], 10).passed).toBe(false);
  });
  it('uses conservative measured error on each axis and fails insufficient sample quality', () => {
    const trials = Array.from({ length: 5 }, () => trial('a'));
    expect(configFromGazeTrials(trials, 24)).toMatchObject({ uncertaintyXCssPx: 10,
      uncertaintyYCssPx: 20, minWidthCssPx: 21, minHeightCssPx: 41 });
    expect(configFromGazeTrials([{ ...trials[0], sampleCount: 10 }, ...trials.slice(1)], 24)).toBeNull();
  });
  it('tests both interior and boundary fixations in the visible text', () => {
    const config = configFromGazeTrials(Array.from({ length: 5 }, () => trial('a')), 24)!;
    const regions = groupGazeRegions([{ segmentId: 'p', flowId: 'main', rect: { left: 50, right: 450, top: 50, bottom: 450 } }], config, 'layout');
    const targets = regionValidationTargets(regions, { left: 0, right: 600, top: 0, bottom: 600 }, config);
    expect(targets).toHaveLength(5);
    expect(targets.filter((target) => target.boundary)).toHaveLength(1);
    expect(new Set(targets.map((target) => `${target.x}:${target.y}`)).size).toBe(5);
  });
  it('restores region totals separately, sanitizes unknown members and strips untrusted fields', () => {
    const quality = summarizeGazeTrials(Array.from({ length: 5 }, () => trial('a')), 10);
    const config = configFromGazeTrials(Array.from({ length: 5 }, () => trial('a')), 24)!;
    const layout = { qualitySessionId: 'quality', layoutVersion: 'layout', config, quality,
      dwellMs: 600, eligibleMs: 3000, sampleCount: 30, usableCount: 29,
      regions: [{ regionId: 'a', segmentIds: ['p', 'q'], observedMs: 1000, revisitCount: 1 }],
      video: 'must not survive', active: true };
    const restored = sanitizeSession({ ...createSession('d', 'v'), gazeLayouts: [layout],
      gazeQuality: { validatedPointCount: 5, accuracy: 1, usableSampleRatio: 0.9 } },
    { documentId: 'd', contentVersion: 'v', segmentIds: ['p', 'q'] })!;
    expect(restored.gazeLayouts?.[0].regions).toEqual(layout.regions);
    expect(restored.gazeQuality?.accuracy).toBe(1);
    expect(restored.segments).toEqual({});
    expect(JSON.stringify(restored)).not.toContain('must not survive');
    expect(sanitizeGazeLayouts([layout], new Set(['p']))).toEqual([]);
    expect(sanitizeGazeLayouts([{ ...layout, eligibleMs: Infinity }], new Set(['p', 'q']))).toEqual([]);
    expect(sanitizeGazeLayouts([{ ...layout, quality: { ...quality, correctCount: 0, wrongCount: 5, passed: true } }], new Set(['p', 'q']))).toEqual([]);
  });
});
