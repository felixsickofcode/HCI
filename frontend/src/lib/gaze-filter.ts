export interface GazeSample { x: number; y: number; timestamp: number }

/** Initial velocity std is a quarter of the acceleration std: keeps step overshoot small. */
const INITIAL_VELOCITY_SCALE = 4;

/** One-axis constant-velocity Kalman filter over (position, velocity). */
class AxisKalman {
  position = 0;
  velocity = 0;
  private positionPositionVariance = 0;
  private positionVelocityVariance = 0;
  private velocityVariance = 0;
  private readonly measurementVariance: number;
  private readonly accelerationVariance: number;
  private readonly initialVelocityVariance: number;

  constructor(measurementVariance: number, accelerationVariance: number, initialVelocityVariance: number) {
    this.measurementVariance = measurementVariance;
    this.accelerationVariance = accelerationVariance;
    this.initialVelocityVariance = initialVelocityVariance;
  }

  start(position: number): void {
    this.position = position;
    this.velocity = 0;
    this.positionPositionVariance = this.measurementVariance;
    this.positionVelocityVariance = 0;
    this.velocityVariance = this.initialVelocityVariance;
  }

  predict(dt: number): void {
    this.position += this.velocity * dt;
    const dt2 = dt * dt;
    const q = this.accelerationVariance;
    this.positionPositionVariance += 2 * dt * this.positionVelocityVariance + dt2 * this.velocityVariance +
      q * dt2 * dt2 / 4;
    this.positionVelocityVariance += dt * this.velocityVariance + q * dt2 * dt / 2;
    this.velocityVariance += q * dt2;
  }

  correct(measurement: number): void {
    const innovation = measurement - this.position;
    const innovationVariance = this.positionPositionVariance + this.measurementVariance;
    const positionGain = this.positionPositionVariance / innovationVariance;
    const velocityGain = this.positionVelocityVariance / innovationVariance;
    const oldPositionVelocityVariance = this.positionVelocityVariance;
    this.position += positionGain * innovation;
    this.velocity += velocityGain * innovation;
    this.positionPositionVariance = (1 - positionGain) * this.positionPositionVariance;
    this.positionVelocityVariance = (1 - positionGain) * oldPositionVelocityVariance;
    this.velocityVariance -= velocityGain * oldPositionVelocityVariance;
  }
}

/**
 * Kalman constant-velocity smoother for webcam gaze (position + velocity per axis).
 * A lost or long-gap sample reinitializes the state instead of gating outliers,
 * so a genuine new target always settles.
 */
export class KalmanGazeFilter {
  private x: AxisKalman | null = null;
  private y: AxisKalman | null = null;
  private last: GazeSample | null = null;
  private readonly measurementVariance: number;
  private readonly accelerationVariance: number;
  private readonly maxGapMs: number;

  constructor(measurementNoiseCssPx: number, accelerationNoiseCssPx: number, maxGapMs: number) {
    if (!(measurementNoiseCssPx > 0) || !Number.isFinite(measurementNoiseCssPx) ||
      !(accelerationNoiseCssPx > 0) || !Number.isFinite(accelerationNoiseCssPx) ||
      !(maxGapMs > 0) || !Number.isFinite(maxGapMs)) throw new Error('Invalid gaze filter configuration');
    this.measurementVariance = measurementNoiseCssPx ** 2;
    this.accelerationVariance = accelerationNoiseCssPx ** 2;
    this.maxGapMs = maxGapMs;
  }

  reset(): void {
    this.x = null;
    this.y = null;
    this.last = null;
  }

  update(sample: GazeSample | null): GazeSample | null {
    if (!sample || ![sample.x, sample.y, sample.timestamp].every(Number.isFinite)) {
      this.reset();
      return null;
    }
    if (this.last && sample.timestamp <= this.last.timestamp) return null;
    if (!this.x || !this.y || !this.last || sample.timestamp - this.last.timestamp > this.maxGapMs) {
      const initialVelocityVariance = (this.accelerationVariance ** 0.5 / INITIAL_VELOCITY_SCALE) ** 2;
      this.x = new AxisKalman(this.measurementVariance, this.accelerationVariance, initialVelocityVariance);
      this.x.start(sample.x);
      this.y = new AxisKalman(this.measurementVariance, this.accelerationVariance, initialVelocityVariance);
      this.y.start(sample.y);
    } else {
      const dt = (sample.timestamp - this.last.timestamp) / 1000;
      this.x.predict(dt);
      this.x.correct(sample.x);
      this.y.predict(dt);
      this.y.correct(sample.y);
    }
    this.last = { ...sample };
    return { x: this.x.position, y: this.y.position, timestamp: sample.timestamp };
  }
}
