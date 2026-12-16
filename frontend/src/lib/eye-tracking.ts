import type { CalibrationSample, FaceDetectionResult, WebcamETLight } from '@realeye-io/webcam-eyetracker-light-open';
import type { GazeSample } from './gaze-filter';

// Pilot budget: at most 34 RGBA images, each at most 480 × 360 (~22.4 MiB).
export const EYE_CAPTURE_WIDTH = 480;
export const EYE_CAPTURE_HEIGHT = 360;
export const CALIBRATION_SAMPLES_PER_POINT = 2;
export const MAX_CALIBRATION_SAMPLES = 34;
/** While waiting for the reader's click, face detection refreshes at this rate. */
export const CALIBRATION_FACE_POLL_MS = 500;
/** One clicked point must finish capturing within this budget, else it restarts. */
export const CALIBRATION_POINT_TIMEOUT_MS = 5000;

export interface EyeFrame {
  image: ImageData;
  timestamp: number;
}

/** Owns camera/model resources; no images or face data leave the browser. */
export class EyeTrackingEngine {
  stream: MediaStream | null = null;
  delegate: 'GPU' | 'CPU' = 'GPU';
  private tracker: WebcamETLight | null = null;
  private video: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private lastVideoTime = -1;
  private disposed = false;
  /** Set once a full 17-point calibration has been fitted into the tracker. */
  calibrated = false;

  /** True when the tracker is alive and calibrated, so the camera can restart without recalibrating. */
  get reusable(): boolean {
    return !this.disposed && this.tracker !== null && this.calibrated && this.tracker.isReady();
  }

  /** Free the camera but keep the calibrated tracker; the next start() skips calibration. */
  releaseCamera(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (this.video) {
      this.video.pause();
      this.video.srcObject = null;
    }
    this.video = null;
    this.canvas = null;
    this.lastVideoTime = -1;
  }

  async initialize(signal: AbortSignal): Promise<void> {
    const check = () => {
      if (signal.aborted || this.disposed) throw new DOMException('Aborted', 'AbortError');
    };
    try {
      check();
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera requires HTTPS or localhost');
      if (this.tracker && this.tracker.isReady()) {
        // Engine kept from the previous reminder session: only re-open the camera.
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        });
        if (signal.aborted || this.disposed) {
          stream.getTracks().forEach((track) => track.stop());
          check();
        }
        this.stream = stream;
        this.video = document.createElement('video');
        this.video.muted = true;
        this.video.playsInline = true;
        this.video.srcObject = stream;
        await this.video.play();
        check();
        this.canvas = document.createElement('canvas');
        this.lastVideoTime = -1;
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      });
      if (signal.aborted || this.disposed) {
        stream.getTracks().forEach((track) => track.stop());
        check();
      }
      this.stream = stream;
      this.video = document.createElement('video');
      this.video.muted = true;
      this.video.playsInline = true;
      this.video.srcObject = stream;
      await this.video.play();
      check();
      this.canvas = document.createElement('canvas');
      const { WebcamETLight } = await import('@realeye-io/webcam-eyetracker-light-open');
      check();
      for (const delegate of ['GPU', 'CPU'] as const) {
        const tracker = new WebcamETLight({ delegate, faceDetectorMode: 'landmarker', runningMode: 'VIDEO',
          ridgeLambda: 1e-5, minDetectionConfidence: 0.5, useLandmarks: true });
        this.tracker = tracker;
        try {
          await tracker.initialize();
          if (signal.aborted || this.disposed) {
            tracker.dispose();
            check();
          }
          if (!tracker.isReady()) throw new Error(`Tracker state: ${tracker.getState()}`);
          this.delegate = delegate;
          return;
        } catch (error) {
          tracker.dispose();
          this.tracker = null;
          check();
          if (delegate === 'CPU') throw error;
        }
      }
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  capture(): EyeFrame | null {
    const video = this.video;
    const canvas = this.canvas;
    if (!video || !canvas || video.readyState < 2 || video.currentTime === this.lastVideoTime ||
      !video.videoWidth || !video.videoHeight || this.disposed) return null;
    this.lastVideoTime = video.currentTime;
    const scale = Math.min(EYE_CAPTURE_WIDTH / video.videoWidth, EYE_CAPTURE_HEIGHT / video.videoHeight, 1);
    const width = Math.max(1, Math.floor(video.videoWidth * scale));
    const height = Math.max(1, Math.floor(video.videoHeight * scale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Canvas is unavailable');
    context.drawImage(video, 0, 0, width, height);
    return { image: context.getImageData(0, 0, width, height), timestamp: performance.now() };
  }

  /** Full detection (bounding box, keypoints, confidence) for the camera preview overlay. */
  detectFace(frame: EyeFrame): FaceDetectionResult | null { return this.tracker?.detectFace(frame.image) ?? null; }

  calibrationPoints(width: number, height: number): Promise<Array<{ x: number; y: number }>> {
    return import('@realeye-io/webcam-eyetracker-light-open').then((library) =>
      library.getCalibrationPointsInPixels(library.getRecommendedPattern(), width, height));
  }

  calibrate(samples: CalibrationSample[]): void {
    if (!this.tracker || this.disposed || samples.length !== MAX_CALIBRATION_SAMPLES)
      throw new Error('Incomplete calibration');
    this.tracker.calibrate(samples);
    if (!this.tracker.isCalibrated()) throw new Error('Calibration failed');
    this.calibrated = true;
  }

  predict(frame: EyeFrame): GazeSample | null {
    const point = this.tracker?.predict(frame.image);
    return point ? { ...point, timestamp: frame.timestamp } : null;
  }

  dispose(): void {
    this.disposed = true;
    this.calibrated = false;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (this.video) {
      this.video.pause();
      this.video.srcObject = null;
    }
    this.video = null;
    this.canvas = null;
    this.tracker?.dispose();
    this.tracker = null;
  }
}
