import { validGazeConfig, type GazeRegionConfig } from './gaze-regions';
import { GAZE_PILOT, type GazeQualityReport } from './gaze-quality';

export interface GazeLayoutSession {
  qualitySessionId: string;
  layoutVersion: string;
  config: GazeRegionConfig;
  quality: GazeQualityReport;
  dwellMs: number;
  eligibleMs: number;
  sampleCount: number;
  usableCount: number;
  regions: Array<{ regionId: string; segmentIds: string[]; observedMs: number; revisitCount: number }>;
  segments?: Array<{ segmentId: string; observedMs: number; revisitCount: number }>;
  lastConfirmedSegmentId?: string;
}

const nonNegative = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
const count = (value: unknown): value is number => nonNegative(value) && Number.isInteger(value);
const ratio = (value: unknown): value is number => nonNegative(value) && value <= 1;

export function sanitizeGazeQuality(raw: unknown): GazeQualityReport | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!['trialCount', 'determinedCount', 'correctCount', 'wrongCount', 'sampleCount', 'usableCount']
    .every((key) => count(r[key])) || !['accuracy', 'coverage', 'usableSampleRatio'].every((key) => ratio(r[key])) ||
    !nonNegative(r.meanProcessingMs) || !nonNegative(r.jitterCssPx) ||
    !(r.meanLatencyMs === null || nonNegative(r.meanLatencyMs))) return null;
  const trialCount = r.trialCount as number;
  const determinedCount = r.determinedCount as number;
  const correctCount = r.correctCount as number;
  const wrongCount = r.wrongCount as number;
  const sampleCount = r.sampleCount as number;
  const usableCount = r.usableCount as number;
  if (determinedCount > trialCount || correctCount + wrongCount !== determinedCount || usableCount > sampleCount) return null;
  const accuracy = determinedCount ? correctCount / determinedCount : 0;
  const coverage = trialCount ? determinedCount / trialCount : 0;
  const usableSampleRatio = sampleCount ? usableCount / sampleCount : 0;
  return { trialCount, determinedCount, correctCount, wrongCount, sampleCount, usableCount,
    accuracy, coverage, usableSampleRatio, meanLatencyMs: r.meanLatencyMs as number | null,
    meanProcessingMs: r.meanProcessingMs, jitterCssPx: r.jitterCssPx,
    passed: trialCount >= 5 && accuracy >= GAZE_PILOT.accuracy && coverage >= GAZE_PILOT.coverage &&
      usableSampleRatio >= GAZE_PILOT.usableSampleRatio };
}

/** Restores history only. A saved quality report never authorizes a new camera run. */
export function sanitizeGazeLayouts(raw: unknown, segmentIds: Set<string>): GazeLayoutSession[] {
  if (!Array.isArray(raw)) return [];
  const result: GazeLayoutSession[] = [];
  const epochIds = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const quality = sanitizeGazeQuality(r.quality);
    const configRaw = r.config;
    if (!configRaw || typeof configRaw !== 'object') continue;
    const c = configRaw as Record<string, unknown>;
    const config = { minWidthCssPx: c.minWidthCssPx, minHeightCssPx: c.minHeightCssPx,
      uncertaintyXCssPx: c.uncertaintyXCssPx, uncertaintyYCssPx: c.uncertaintyYCssPx,
      maxGapCssPx: c.maxGapCssPx } as GazeRegionConfig;
    if (!quality?.passed || !validGazeConfig(config) || typeof r.qualitySessionId !== 'string' || !r.qualitySessionId ||
      typeof r.layoutVersion !== 'string' || !r.layoutVersion || !nonNegative(r.eligibleMs) ||
      !nonNegative(r.dwellMs) || r.dwellMs === 0 || !count(r.sampleCount) || !count(r.usableCount) ||
      r.usableCount > r.sampleCount || !Array.isArray(r.regions)) continue;
    const key = `${r.qualitySessionId}:${r.layoutVersion}`;
    if (epochIds.has(key)) continue;
    const members = new Set<string>();
    const regionIds = new Set<string>();
    const regions: GazeLayoutSession['regions'] = [];
    for (const region of r.regions) {
      if (!region || typeof region !== 'object' || typeof region.regionId !== 'string' || !region.regionId ||
        regionIds.has(region.regionId) || !Array.isArray(region.segmentIds) || !region.segmentIds.length ||
        !nonNegative(region.observedMs) || !count(region.revisitCount)) continue;
      const ids: unknown[] = region.segmentIds;
      if (ids.some((id) => typeof id !== 'string' || !segmentIds.has(id) || members.has(id)) ||
        new Set(ids).size !== ids.length) continue;
      ids.forEach((id) => members.add(id as string));
      regionIds.add(region.regionId);
      regions.push({ regionId: region.regionId, segmentIds: [...ids] as string[],
        observedMs: region.observedMs, revisitCount: region.revisitCount });
    }
    if (!regions.length || regions.reduce((sum, region) => sum + region.observedMs, 0) > r.eligibleMs ||
      regions.some((region) => region.revisitCount > (r.sampleCount as number))) continue;
    epochIds.add(key);
    const seenSegments = new Set<string>();
    const segments: NonNullable<GazeLayoutSession['segments']> = [];
    if (Array.isArray(r.segments)) for (const segment of r.segments) {
      if (!segment || typeof segment.segmentId !== 'string' || !segmentIds.has(segment.segmentId) ||
        !members.has(segment.segmentId) || seenSegments.has(segment.segmentId) ||
        !nonNegative(segment.observedMs) || !count(segment.revisitCount) || segment.revisitCount > r.sampleCount) continue;
      seenSegments.add(segment.segmentId);
      segments.push({ segmentId: segment.segmentId, observedMs: segment.observedMs, revisitCount: segment.revisitCount });
    }
    // Reject the segment aggregate as a whole if its time budget is impossible.
    const validSegments = segments.reduce((sum, segment) => sum + segment.observedMs, 0) <= r.eligibleMs;
    const lastConfirmedSegmentId = validSegments && typeof r.lastConfirmedSegmentId === 'string' &&
      seenSegments.has(r.lastConfirmedSegmentId) ? r.lastConfirmedSegmentId : undefined;
    result.push({ qualitySessionId: r.qualitySessionId, layoutVersion: r.layoutVersion,
      config, quality, dwellMs: r.dwellMs, eligibleMs: r.eligibleMs,
      sampleCount: r.sampleCount, usableCount: r.usableCount, regions,
      ...(Array.isArray(r.segments) ? { segments: validSegments ? segments : [] } : {}),
      ...(lastConfirmedSegmentId ? { lastConfirmedSegmentId } : {}) });
  }
  return result;
}
