export interface GazeObservationDelta {
  regionId: string;
  observedMs: number;
  revisitCount: number;
}

/** Lives within one layout/quality epoch; reset on navigation, pause or reflow. */
export class GazeObservation {
  private candidate: { id: string; since: number; confirmed: boolean } | null = null;
  private lastTimestamp: number | null = null;
  private lastValidTimestamp: number | null = null;
  private lastConfirmed: string | null = null;
  private visited = new Set<string>();
  activeRegionId: string | null = null;
  private readonly dwellMs: number;
  private readonly maxGapMs: number;

  constructor(dwellMs: number, maxGapMs: number) {
    if (!(dwellMs > 0) || !Number.isFinite(dwellMs) || !(maxGapMs > 0) ||
      !Number.isFinite(maxGapMs)) throw new Error('Invalid gaze observation configuration');
    this.dwellMs = dwellMs;
    this.maxGapMs = maxGapMs;
  }

  reset(): void {
    this.candidate = null;
    this.lastTimestamp = null;
    this.lastValidTimestamp = null;
    this.lastConfirmed = null;
    this.visited.clear();
    this.activeRegionId = null;
  }

  update(regionId: string | null, timestamp: number): GazeObservationDelta | null {
    if (!Number.isFinite(timestamp) || (this.lastTimestamp !== null && timestamp <= this.lastTimestamp)) return null;
    if ((this.lastTimestamp !== null && timestamp - this.lastTimestamp > this.maxGapMs) ||
      (this.lastValidTimestamp !== null && timestamp - this.lastValidTimestamp > this.maxGapMs)) this.reset();
    const elapsed = this.lastTimestamp === null ? 0 : timestamp - this.lastTimestamp;
    this.lastTimestamp = timestamp;
    if (!regionId) {
      this.candidate = null;
      this.activeRegionId = null;
      return null;
    }
    this.lastValidTimestamp = timestamp;
    if (this.candidate?.id !== regionId) {
      this.candidate = { id: regionId, since: timestamp, confirmed: false };
      this.activeRegionId = null;
      return null;
    }
    if (!this.candidate.confirmed) {
      if (timestamp - this.candidate.since < this.dwellMs) return null;
      this.candidate.confirmed = true;
      this.activeRegionId = regionId;
      const revisitCount = this.lastConfirmed !== regionId && this.visited.has(regionId) ? 1 : 0;
      this.visited.add(regionId);
      this.lastConfirmed = regionId;
      // Confirmation time is not backfilled into observed time.
      return { regionId, observedMs: 0, revisitCount };
    }
    return { regionId, observedMs: elapsed, revisitCount: 0 };
  }
}
