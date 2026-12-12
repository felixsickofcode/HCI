import type { GazeSample } from './gaze-filter';
import { hitTestGazeRegions, type GazeRect, type GazeRegion, type GazeRegionConfig } from './gaze-regions';

// Agreed pilot gates, not accuracy guarantees from the engine.
// Filter parameters: measurement noise 25 CSS px, acceleration noise 3000 CSS px/s²
// for the Kalman constant-velocity smoother in gaze-filter.ts.
export const GAZE_PILOT = { accuracy: 0.9, coverage: 0.7, usableSampleRatio: 0.7,
  dwellMs: 600, maxGapMs: 1500, filterMeasurementNoiseCssPx: 25, filterAccelerationNoiseCssPx: 3000,
  settleMs: 700, trialMs: 1200, sampleSpacingMs: 150 } as const;

export interface GazeTarget { x: number; y: number; expectedRegionId?: string; boundary?: boolean }
export interface GazeTrial {
  target: GazeTarget;
  sampleCount: number;
  usableCount: number;
  meanX: number;
  meanY: number;
  maxErrorX: number;
  maxErrorY: number;
  jitterCssPx: number;
  predictedRegionId: string | null;
  transitionLatencyMs: number | null;
}

export interface GazeQualityReport {
  trialCount: number;
  determinedCount: number;
  correctCount: number;
  wrongCount: number;
  sampleCount: number;
  usableCount: number;
  accuracy: number;
  coverage: number;
  usableSampleRatio: number;
  meanLatencyMs: number | null;
  meanProcessingMs: number;
  jitterCssPx: number;
  passed: boolean;
}

/** One fixation is one trial, regardless of the number of frames collected. */
export function summarizeGazeTrials(trials: GazeTrial[], meanProcessingMs: number): GazeQualityReport {
  const determined = trials.filter((trial) => trial.predictedRegionId !== null);
  const correctCount = determined.filter((trial) => trial.predictedRegionId === trial.target.expectedRegionId).length;
  const sampleCount = trials.reduce((sum, trial) => sum + trial.sampleCount, 0);
  const usableCount = trials.reduce((sum, trial) => sum + trial.usableCount, 0);
  const latencies = determined.flatMap((trial) => trial.transitionLatencyMs === null ? [] : [trial.transitionLatencyMs]);
  const accuracy = determined.length ? correctCount / determined.length : 0;
  const coverage = trials.length ? determined.length / trials.length : 0;
  const usableSampleRatio = sampleCount ? usableCount / sampleCount : 0;
  return { trialCount: trials.length, determinedCount: determined.length, correctCount,
    wrongCount: determined.length - correctCount, sampleCount, usableCount, accuracy, coverage, usableSampleRatio,
    meanLatencyMs: latencies.length ? latencies.reduce((sum, value) => sum + value, 0) / latencies.length : null,
    meanProcessingMs, jitterCssPx: trials.length ? Math.max(...trials.map((trial) => trial.jitterCssPx)) : 0,
    passed: trials.length >= 5 && accuracy >= GAZE_PILOT.accuracy && coverage >= GAZE_PILOT.coverage &&
      usableSampleRatio >= GAZE_PILOT.usableSampleRatio };
}

export function measureGazeTrial(target: GazeTarget, samples: GazeSample[], sampleCount: number,
  predictedRegionId: string | null = null, transitionLatencyMs: number | null = null): GazeTrial {
  const meanX = samples.length ? samples.reduce((sum, sample) => sum + sample.x, 0) / samples.length : 0;
  const meanY = samples.length ? samples.reduce((sum, sample) => sum + sample.y, 0) / samples.length : 0;
  return { target, sampleCount, usableCount: samples.length, meanX, meanY,
    maxErrorX: samples.length ? Math.max(...samples.map((sample) => Math.abs(sample.x - target.x))) : 0,
    maxErrorY: samples.length ? Math.max(...samples.map((sample) => Math.abs(sample.y - target.y))) : 0,
    jitterCssPx: samples.length ? Math.sqrt(samples.reduce((sum, sample) =>
      sum + (sample.x - meanX) ** 2 + (sample.y - meanY) ** 2, 0) / samples.length) : 0,
    predictedRegionId, transitionLatencyMs };
}

export function configFromGazeTrials(trials: GazeTrial[], maxGapCssPx: number): GazeRegionConfig | null {
  if (trials.length < 5 || trials.some((trial) => trial.sampleCount === 0 ||
    trial.usableCount / trial.sampleCount < GAZE_PILOT.usableSampleRatio)) return null;
  // Conservative empirical bounds, kept fixed through the subsequent held-out region test.
  const uncertaintyXCssPx = Math.ceil(Math.max(...trials.map((trial) => trial.maxErrorX)));
  const uncertaintyYCssPx = Math.ceil(Math.max(...trials.map((trial) => trial.maxErrorY)));
  return { uncertaintyXCssPx, uncertaintyYCssPx, minWidthCssPx: 2 * uncertaintyXCssPx + 1,
    minHeightCssPx: 2 * uncertaintyYCssPx + 1, maxGapCssPx };
}

/** Held-out targets are within actual visible text parts; include a boundary opportunity. */
export function regionValidationTargets(regions: GazeRegion[], viewport: GazeRect,
  config: GazeRegionConfig, excludedTargets: GazeTarget[] = []): GazeTarget[] {
  const independent = (target: GazeTarget) => excludedTargets.every((excluded) =>
    Math.hypot(excluded.x - target.x, excluded.y - target.y) > 1);
  return regions.flatMap((region) => {
    const candidates: GazeTarget[] = [];
    for (const part of region.parts) {
      const left = Math.max(part.left, viewport.left) + config.uncertaintyXCssPx + 2;
      const right = Math.min(part.right, viewport.right) - config.uncertaintyXCssPx - 2;
      const top = Math.max(part.top, viewport.top) + 2;
      const bottom = Math.min(part.bottom, viewport.bottom) - 2;
      if (right <= left || bottom <= top) continue;
      for (const [fx, fy] of [[0.25, 0.25], [0.75, 0.75], [0.25, 0.75], [0.75, 0.25], [0.4, 0.6], [0.6, 0.4]]) {
        const target = { x: left + fx * (right - left), y: top + fy * (bottom - top), expectedRegionId: region.regionId };
        if (independent(target) && hitTestGazeRegions(target, regions, viewport, config) === region.regionId) candidates.push(target);
      }
      if (candidates.length >= 4) {
        const last = region.parts.filter((rect) => rect.top < viewport.bottom && rect.bottom > viewport.top).at(-1)!;
        const boundary = { x: candidates[0].x, y: Math.min(last.bottom, viewport.bottom) - 1,
          expectedRegionId: region.regionId, boundary: true };
        return [...candidates.slice(0, 4), ...(independent(boundary) ? [boundary] : [])];
      }
    }
    return [];
  });
}
