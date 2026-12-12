import type { GazeLayoutSession } from '../lib/gaze-session';

export const gazeLayoutFixture = (): GazeLayoutSession => ({
  qualitySessionId: 'quality', layoutVersion: 'layout', dwellMs: 600, eligibleMs: 1000,
  sampleCount: 20, usableCount: 20,
  config: { minWidthCssPx: 100, minHeightCssPx: 100, uncertaintyXCssPx: 10, uncertaintyYCssPx: 10, maxGapCssPx: 24 },
  quality: { trialCount: 5, determinedCount: 5, correctCount: 5, wrongCount: 0, sampleCount: 20, usableCount: 20,
    accuracy: 1, coverage: 1, usableSampleRatio: 1, meanLatencyMs: 600, meanProcessingMs: 10, jitterCssPx: 5, passed: true },
  regions: [{ regionId: 'region', segmentIds: ['p', 'q'], observedMs: 900, revisitCount: 1 }],
  segments: [{ segmentId: 'p', observedMs: 500, revisitCount: 1 }, { segmentId: 'q', observedMs: 300, revisitCount: 0 }],
  lastConfirmedSegmentId: 'p',
});
