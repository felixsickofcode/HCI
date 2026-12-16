// Shared pilot parameters for the camera + 17-point calibration resume hint.
// Filter parameters: measurement noise 25 CSS px, acceleration noise 3000 CSS px/s²
// for the Kalman constant-velocity smoother in gaze-filter.ts.
export const GAZE_PILOT = {
  dwellMs: 600,
  maxGapMs: 1500,
  filterMeasurementNoiseCssPx: 25,
  filterAccelerationNoiseCssPx: 3000,
  sampleSpacingMs: 150,
  /** DOM hit-testing (elementsFromPoint) runs at 10 Hz, not once per camera frame. */
  hitTestIntervalMs: 100,
} as const;

export interface GazeTarget {
  x: number;
  y: number;
}
