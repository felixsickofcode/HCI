import type { GazeFixation } from './gaze-assignment';
import type { GazeSample } from './gaze-filter';
import { GAZE_PILOT } from './gaze-quality';

/** Bounded I-DT clusters in content coordinates. Nothing leaves this detector's memory. */
export class GazeFixationDetector {
  private samples: GazeSample[] = [];
  private lineHeight: number;
  constructor(lineHeight = 24) { this.lineHeight = lineHeight; }

  reset(): void { this.samples = []; }

  private fixation(): GazeFixation | null {
    const samples = this.samples;
    if (samples.length < 2 || samples.at(-1)!.timestamp - samples[0].timestamp < 120) return null;
    const x = samples.reduce((sum, sample) => sum + sample.x, 0) / samples.length;
    const y = samples.reduce((sum, sample) => sum + sample.y, 0) / samples.length;
    const sigma = (axis: 'x' | 'y', mean: number) => Math.max(GAZE_PILOT.filterMeasurementNoiseCssPx,
      Math.sqrt(samples.reduce((sum, sample) => sum + (sample[axis] - mean) ** 2, 0) / (samples.length - 1)));
    return { x, y, sigmaX: sigma('x', x), sigmaY: sigma('y', y),
      timestamp: samples.at(-1)!.timestamp, sampleCount: samples.length };
  }

  update(sample: GazeSample): GazeFixation | null {
    if (![sample.x, sample.y, sample.timestamp].every(Number.isFinite)) { this.reset(); return null; }
    const previous = this.samples.at(-1);
    if (previous && sample.timestamp <= previous.timestamp) return null;
    if (previous && sample.timestamp - previous.timestamp > GAZE_PILOT.maxGapMs) this.reset();
    const cluster = [...this.samples, sample];
    const sigmaY = this.fixation()?.sigmaY ?? GAZE_PILOT.filterMeasurementNoiseCssPx;
    const dispersion = Math.max(...cluster.map((s) => s.x)) - Math.min(...cluster.map((s) => s.x)) +
      Math.max(...cluster.map((s) => s.y)) - Math.min(...cluster.map((s) => s.y));
    const threshold = Math.max(0.5 * this.lineHeight, 1.5 * sigmaY);
    if (dispersion > threshold) {
      const result = this.fixation();
      this.samples = [sample];
      return result;
    }
    this.samples.push(sample);
    if (sample.timestamp - this.samples[0].timestamp >= 160) {
      const result = this.fixation();
      // A boundary sample starts the next window; time is never backfilled.
      this.samples = [sample];
      return result;
    }
    return null;
  }

  flush(timestamp: number): GazeFixation | null {
    const last = this.samples.at(-1);
    const result = last && timestamp >= last.timestamp && timestamp - last.timestamp <= GAZE_PILOT.maxGapMs
      ? this.fixation() : null;
    this.reset();
    return result;
  }
}
