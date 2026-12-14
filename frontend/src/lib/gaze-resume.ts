import { GazeAssignmentFilter, GazeSegmentDecider } from './gaze-assignment';
import { GazeFixationDetector } from './gaze-fixation';
import type { GazeSample } from './gaze-filter';
import { observableGazeGeometry, type GazeSegmentGeometry } from './gaze-geometry';
import { GAZE_PILOT } from './gaze-quality';

/** A tentative reading checkpoint after calibration, never a validated quality report. */
export class GazeResumeTracker {
  private detector: GazeFixationDetector;
  private filter = new GazeAssignmentFilter();
  private decider = new GazeSegmentDecider();
  private segmentId: string | null = null;
  private lastSampleAt: number | null = null;
  private lineHeight: number;

  constructor(lineHeight: number) {
    this.lineHeight = lineHeight;
    this.detector = new GazeFixationDetector(lineHeight);
  }

  reset(): void {
    this.detector.reset();
    this.filter.reset();
    this.decider.reset();
    this.segmentId = null;
    this.lastSampleAt = null;
  }

  update(sample: GazeSample | null, geometries: GazeSegmentGeometry[]): string | null {
    if (!sample) { this.reset(); return null; }
    if (this.lastSampleAt !== null && sample.timestamp - this.lastSampleAt > GAZE_PILOT.maxGapMs) this.reset();
    this.lastSampleAt = sample.timestamp;
    const fixation = this.detector.update(sample);
    if (!fixation) return this.segmentId;
    const allowed = new Set(observableGazeGeometry(fixation, geometries, this.lineHeight)
      .map((geometry) => geometry.segmentId));
    const posterior = this.filter.update(fixation, geometries, undefined, allowed);
    const decision = posterior ? this.decider.update(posterior) : null;
    const id = decision?.segmentId;
    this.segmentId = id && posterior && posterior.margin >= 0.15 && (posterior.probabilities[id] ?? 0) >= 0.7 ? id : null;
    return this.segmentId;
  }
}
