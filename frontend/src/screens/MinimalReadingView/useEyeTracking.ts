import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { CalibrationSample } from '@realeye-io/webcam-eyetracker-light-open';
import type { FaceDetectionResult } from '@realeye-io/webcam-eyetracker-light-open';
import type { ReadingBlock } from '../../lib/document';
import { isObservableBlock } from '../../lib/reading-session';
import { EyeTrackingEngine, CALIBRATION_SAMPLES_PER_POINT, MAX_CALIBRATION_SAMPLES,
  CALIBRATION_FACE_POLL_MS, CALIBRATION_POINT_TIMEOUT_MS } from '../../lib/eye-tracking';
import { KalmanGazeFilter, type GazeSample } from '../../lib/gaze-filter';
import { GAZE_PILOT, type GazeTarget } from '../../lib/gaze-config';
import { gazeFlags } from '../../lib/gaze-flags';
import { segmentGeometryFromElement, type GazeSegmentGeometry } from '../../lib/gaze-geometry';
import { GazeResumeTracker } from '../../lib/gaze-resume';

export type EyeTrackingPhase = 'idle' | 'starting' | 'calibrating' | 'gaze-preview' | 'paused' | 'error';
type Mode = 'preview' | 'calibration' | 'gaze-preview';

/** Latest face detection in capture-image pixels, drawn by the camera preview card. */
export interface FacePreviewData {
  detection: FaceDetectionResult;
  width: number;
  height: number;
}

export interface EyeTrackingUi {
  phase: EyeTrackingPhase;
  stream: MediaStream | null;
  faceDetected: boolean;
  message: string;
  target: GazeTarget | null;
  targets: GazeTarget[];
  targetIndex: number;
  targetCount: number;
  capturingPoint: boolean;
  delegate: 'GPU' | 'CPU';
  calibrationBytes: number;
  trainingMs: number;
  calibrated: boolean;
  showGaze: boolean;
  resumeEligible?: boolean;
}

const initialUi = (): EyeTrackingUi => ({ phase: 'idle', stream: null, faceDetected: false,
  message: 'Camera đang tắt.', target: null, targets: [], targetIndex: 0, targetCount: 0,
  capturingPoint: false,
  delegate: 'GPU', calibrationBytes: 0, trainingMs: 0, calibrated: false, showGaze: true });

interface Runtime {
  engine: EyeTrackingEngine;
  abort: AbortController;
  frame: number;
  mode: Mode;
  preparing: boolean;
  generation: number;
  targets: GazeTarget[];
  index: number;
  confirmAt: number | null;
  pointSamples: number;
  pointDeadline: number;
  samples: CalibrationSample[];
  lastCaptureAt: number;
  lastFrameAt: number;
  lastUiAt: number;
  lastLogAt: number;
  calibrated: boolean;
  filter: KalmanGazeFilter;
  flags: ReturnType<typeof gazeFlags>;
  windowBlurred: boolean;
  geometries: GazeSegmentGeometry[];
  lineHeight: number;
  resumeTracker: GazeResumeTracker;
  lastResumeSegment: string | null;
  scrollTimer: number;
  layoutTimer: number;
  scrolling: boolean;
  layoutDirty: boolean;
  sessionId: string;
  lastHitTestAt: number;
  lastHitTop: Element | null | undefined;
}

export interface UseEyeTrackingParams {
  mainRef: RefObject<HTMLElement | null>;
  blocks: ReadingBlock[];
  sessionId: string | null;
  scopeKey: string;
  /** Original view, questions, document/user changes shut the camera down. */
  stopRequested: boolean;
  paused: boolean;
  /** A resume banner temporarily changes the viewport; sample again only after it closes. */
  suspendedForResume?: boolean;
  layoutKey: string;
  navigationKey: string;
  onResumeSegment?: (segmentId: string, sessionId: string, source: 'calibrated') => void;
}

const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const newFilter = () => new KalmanGazeFilter(GAZE_PILOT.filterMeasurementNoiseCssPx,
  GAZE_PILOT.filterAccelerationNoiseCssPx, GAZE_PILOT.maxGapMs);

function breakGaze(run: Runtime) {
  run.filter.reset();
  run.resumeTracker.reset();
}

function dispose(run: Runtime) {
  console.info('[EyeTracking] camera.stop');
  run.abort.abort();
  window.cancelAnimationFrame(run.frame);
  window.clearTimeout(run.scrollTimer);
  window.clearTimeout(run.layoutTimer);
  run.samples.length = 0;
}

function readLayout(run: Runtime, main: HTMLElement, blocks: ReadingBlock[]) {
  const elements = new Map([...main.querySelectorAll<HTMLElement>('[data-segment-id]')]
    .map((element) => [element.dataset.segmentId, element]));
  const geometries: GazeSegmentGeometry[] = [];
  const body = main.querySelector('.reading-body') ?? main;
  const lineHeight = Number.parseFloat(getComputedStyle(body).lineHeight);
  run.lineHeight = Number.isFinite(lineHeight) ? lineHeight : 24;
  run.resumeTracker = new GazeResumeTracker(run.lineHeight);
  let flow = 0;
  for (const block of blocks) {
    if (!isObservableBlock(block)) { flow++; continue; }
    const element = elements.get(block.id);
    if (!element) { flow++; continue; }
    if (run.flags.resume) geometries.push(segmentGeometryFromElement(
      element, block.id, String(flow), main, Math.max(8, run.lineHeight / 2)));
  }
  run.geometries = geometries;
  run.layoutDirty = false;
  breakGaze(run);
}

export function useEyeTracking(params: UseEyeTrackingParams) {
  const [ui, setUi] = useState<EyeTrackingUi>(initialUi);
  const gazeRef = useRef<GazeSample | null>(null);
  const filteredGazeRef = useRef<GazeSample | null>(null);
  const faceRef = useRef<FacePreviewData | null>(null);
  const runRef = useRef<Runtime | null>(null);
  /** Calibrated engine kept while the camera is off; re-enabling the reminder skips calibration. */
  const engineCacheRef = useRef<EyeTrackingEngine | null>(null);
  const paramsRef = useRef(params);
  useLayoutEffect(() => { paramsRef.current = params; });

  const clearGaze = useCallback(() => {
    gazeRef.current = null;
    filteredGazeRef.current = null;
    faceRef.current = null;
  }, []);

  /** Keep a calibrated engine for reuse, or throw it away when there is nothing to reuse. */
  const stashEngine = useCallback((run: Runtime) => {
    if (run.calibrated && run.engine.reusable) {
      run.engine.releaseCamera();
      engineCacheRef.current = run.engine;
    } else {
      run.engine.dispose();
    }
  }, []);

  const stop = useCallback(() => {
    clearGaze();
    const run = runRef.current;
    runRef.current = null;
    if (run) { stashEngine(run); dispose(run); }
    setUi((value) => ({ ...initialUi(), resumeEligible: value.resumeEligible }));
  }, [clearGaze, stashEngine]);

  const fail = useCallback((message: string) => {
    console.warn('[EyeTracking] error', { message });
    clearGaze();
    const run = runRef.current;
    runRef.current = null;
    if (run) { stashEngine(run); dispose(run); }
    setUi((value) => ({ ...value, resumeEligible: false, phase: 'error', stream: null, target: null, targets: [],
      calibrated: false, capturingPoint: false, message }));
  }, [clearGaze, stashEngine]);

  const beginCalibration = useCallback((run: Runtime, targets: GazeTarget[]) => {
    if (!targets.length) throw new Error('Không có đủ điểm hiệu chuẩn. Hãy thử lại.');
    console.info('[EyeTracking] stage.start', { stage: 'calibration', targets: targets.length });
    clearGaze();
    run.mode = 'calibration';
    run.targets = targets;
    run.index = 0;
    run.confirmAt = null;
    run.pointSamples = 0;
    run.pointDeadline = 0;
    breakGaze(run);
    setUi((value) => ({ ...value, resumeEligible: false, phase: 'calibrating',
      target: targets[0], targets, targetIndex: 1, targetCount: targets.length,
      capturingPoint: false, message: 'Nhìn vào chấm đang sáng rồi bấm vào chấm để lấy mẫu.' }));
  }, [clearGaze]);

  /** The reader looked at the lit calibration dot and clicked it; capture that point. */
  const confirmTarget = useCallback(() => {
    const run = runRef.current;
    if (!run || run.mode !== 'calibration' || run.preparing || run.confirmAt !== null) return;
    run.confirmAt = performance.now();
    run.pointDeadline = run.confirmAt + CALIBRATION_POINT_TIMEOUT_MS;
    setUi((value) => ({ ...value, capturingPoint: true, message: 'Giữ ánh mắt tại chấm, đang lấy mẫu.' }));
  }, []);

  const previewGaze = useCallback((run: Runtime, message: string) => {
    run.mode = 'gaze-preview';
    breakGaze(run);
    console.info('[EyeTracking] gaze.preview', { message });
    setUi((value) => ({ ...value, resumeEligible: false, phase: 'gaze-preview', target: null, targets: [],
      capturingPoint: false, calibrated: true, showGaze: true, message }));
  }, []);

  const finishCalibration = useCallback((run: Runtime, main: HTMLElement) => {
    const { blocks } = paramsRef.current;
    const start = performance.now();
    const sampleCount = run.samples.length;
    try { run.engine.calibrate(run.samples); }
    finally { run.samples.length = 0; }
    const trainingMs = performance.now() - start;
    run.calibrated = true;
    console.info('[EyeTracking] calibration.complete', { sampleCount, trainingMs, delegate: run.engine.delegate });
    setUi((value) => ({ ...value, trainingMs, calibrated: true }));
    previewGaze(run, 'Đã hiệu chuẩn 17 điểm. Bạn có thể tiếp tục đọc.');
    if (run.flags.resume) readLayout(run, main, blocks);
  }, [previewGaze]);

  const start = useCallback(async () => {
    if (runRef.current || paramsRef.current.stopRequested || !paramsRef.current.sessionId) return;
    console.info('[EyeTracking] camera.start');
    const flags = gazeFlags();
    const cachedEngine = engineCacheRef.current;
    engineCacheRef.current = null;
    const run: Runtime = {
      engine: cachedEngine ?? new EyeTrackingEngine(), abort: new AbortController(), frame: 0, mode: 'preview', preparing: false,
      generation: 0, targets: [], index: 0, confirmAt: null, pointSamples: 0, pointDeadline: 0,
      samples: [], lastCaptureAt: 0, lastFrameAt: performance.now(), lastUiAt: 0, lastLogAt: -Infinity,
      calibrated: false, filter: newFilter(), flags, windowBlurred: false, geometries: [], lineHeight: 24,
      resumeTracker: new GazeResumeTracker(24), lastResumeSegment: null,
      scrollTimer: 0, layoutTimer: 0, scrolling: false, layoutDirty: false,
      sessionId: paramsRef.current.sessionId, lastHitTestAt: -Infinity, lastHitTop: undefined,
    };
    runRef.current = run;
    setUi({ ...initialUi(), phase: 'starting',
      message: cachedEngine ? 'Đang mở lại camera…' : 'Đang mở camera và tải mô hình…' });
    try {
      await run.engine.initialize(run.abort.signal);
      if (runRef.current !== run) return;
      run.lastFrameAt = performance.now();
      console.info('[EyeTracking] camera.ready', { delegate: run.engine.delegate });
      run.calibrated = run.engine.calibrated;
      const main = paramsRef.current.mainRef.current;
      if (run.calibrated && main) {
        // Reused calibration: skip the face check and the 17 points, track right away.
        setUi((value) => ({ ...value, stream: run.engine.stream, delegate: run.engine.delegate }));
        readLayout(run, main, paramsRef.current.blocks);
        previewGaze(run, 'Dùng lại hiệu chuẩn đã lưu. Bạn có thể tiếp tục đọc.');
      } else {
        run.calibrated = false;
        setUi((value) => ({ ...value, stream: run.engine.stream, delegate: run.engine.delegate,
          message: 'Nhìn vào camera để kiểm tra khuôn mặt trước khi hiệu chuẩn.' }));
      }
      run.engine.stream?.getVideoTracks().forEach((track) => track.addEventListener('ended', () => {
        if (runRef.current === run) fail('Camera đã ngắt kết nối. Hãy bật lại camera.');
      }, { once: true }));
      const tick = () => {
        if (runRef.current !== run) return;
        run.frame = window.requestAnimationFrame(tick);
        const current = paramsRef.current;
        if (current.stopRequested || current.sessionId !== run.sessionId) { stop(); return; }
        const main = current.mainRef.current;
        const foreignModal = document.querySelector('[aria-modal="true"]:not([data-eye-dialog]):not([aria-hidden="true"])');
        const blocked = document.hidden || (run.flags.resume && run.windowBlurred) ||
          current.paused || current.suspendedForResume || !!foreignModal;
        if (!main || run.preparing) return;
        if (blocked && run.mode !== 'preview') {
          clearGaze();
          breakGaze(run);
          if (run.mode !== 'gaze-preview') {
            run.mode = run.calibrated ? 'gaze-preview' : 'preview';
            run.generation++;
            run.samples.length = 0;
            run.confirmAt = null;
            run.pointSamples = 0;
          }
          setUi((value) => value.phase === 'paused' && !value.target ? value : { ...value, phase: 'paused',
            target: null, targets: [], capturingPoint: false, message: 'Đã tạm dừng đo vùng nhìn.' });
          return;
        }
        if (document.hidden) { clearGaze(); return; }
        if ((run.scrolling || run.layoutDirty) && run.mode !== 'preview' && run.mode !== 'gaze-preview') {
          clearGaze();
          return;
        }
        try {
          const frame = run.engine.capture();
          if (!frame) {
            if (performance.now() - run.lastFrameAt > GAZE_PILOT.maxGapMs) {
              clearGaze();
              breakGaze(run);
              setUi((value) => ({ ...value, resumeEligible: false }));
            }
            if (run.calibrated && performance.now() - run.lastFrameAt > GAZE_PILOT.maxGapMs &&
              performance.now() - run.lastLogAt >= 1000) {
              run.lastLogAt = performance.now();
              console.warn('[EyeTracking] frame.missing', { gapMs: performance.now() - run.lastFrameAt });
            }
            if (performance.now() - run.lastFrameAt > 3000 && run.mode !== 'preview' && run.mode !== 'gaze-preview') {
              run.mode = run.calibrated ? 'gaze-preview' : 'preview';
              breakGaze(run);
              setUi((value) => ({ ...value, phase: 'paused',
                message: 'Mất mẫu camera kéo dài. Bạn có thể hiệu chuẩn lại trong Hỗ trợ đọc.' }));
            }
            return;
          }
          run.lastFrameAt = frame.timestamp;
          if (run.mode === 'preview') {
            if (frame.timestamp - run.lastCaptureAt < 200) return;
            run.lastCaptureAt = frame.timestamp;
            const face = run.engine.detectFace(frame);
            faceRef.current = face ? { detection: face, width: frame.image.width, height: frame.image.height } : null;
            setUi((value) => value.faceDetected === !!face ? value : { ...value, faceDetected: !!face });
            return;
          }
          if (run.mode === 'calibration') {
            if (run.confirmAt === null) {
              // Waiting for the reader's click; keep the face indicator fresh at a low rate.
              if (frame.timestamp - run.lastCaptureAt >= CALIBRATION_FACE_POLL_MS) {
                run.lastCaptureAt = frame.timestamp;
                const faceDetected = !!run.engine.detectFace(frame);
                setUi((value) => value.faceDetected === faceDetected ? value : { ...value, faceDetected });
              }
              return;
            }
            if (frame.timestamp > run.pointDeadline) {
              run.samples.splice(run.samples.length - run.pointSamples, run.pointSamples);
              run.confirmAt = null;
              run.pointSamples = 0;
              setUi((value) => ({ ...value, capturingPoint: false,
                message: 'Chưa thấy khuôn mặt kịp lúc lấy mẫu. Hãy nhìn vào camera rồi bấm lại chấm.' }));
              return;
            }
            if (run.pointSamples > 0 && frame.timestamp - run.lastCaptureAt < GAZE_PILOT.sampleSpacingMs) return;
            const faceDetected = !!run.engine.detectFace(frame);
            setUi((value) => value.faceDetected === faceDetected ? value : { ...value, faceDetected });
            if (!faceDetected) return;
            run.lastCaptureAt = frame.timestamp;
            const target = run.targets[run.index];
            run.samples.push({ image: frame.image, gazeX: target.x, gazeY: target.y });
            if (run.samples.length > MAX_CALIBRATION_SAMPLES) throw new Error('Vượt giới hạn mẫu hiệu chuẩn.');
            run.pointSamples++;
            const bytes = run.samples.reduce((sum, sample) => sum + sample.image.data.byteLength, 0);
            setUi((value) => ({ ...value, calibrationBytes: Math.max(value.calibrationBytes, bytes) }));
            if (run.pointSamples < CALIBRATION_SAMPLES_PER_POINT) return;
            console.info('[EyeTracking] calibration.point', { point: run.index + 1,
              total: run.targets.length, samples: run.samples.length });
            run.confirmAt = null;
            run.pointSamples = 0;
            run.index++;
            breakGaze(run);
            if (run.index === run.targets.length) { finishCalibration(run, main); return; }
            setUi((value) => ({ ...value, target: run.targets[run.index], targetIndex: run.index + 1,
              capturingPoint: false }));
            return;
          }
          // gaze-preview: predict continuously so the cursor and resume hint can follow.
          const start = performance.now();
          const raw = run.engine.predict(frame);
          const processingMs = performance.now() - start;
          gazeRef.current = raw && Number.isFinite(raw.x) && Number.isFinite(raw.y) ? raw : null;
          if (run.flags.debug && frame.timestamp - run.lastLogAt >= 1000) {
            run.lastLogAt = frame.timestamp;
            console.info('[EyeTracking] gaze.sample', { mode: run.mode,
              x: gazeRef.current?.x ?? null, y: gazeRef.current?.y ?? null,
              timestamp: frame.timestamp, processingMs });
          }
          // The Kalman smoother follows predictions across the whole screen; an off-screen
          // point is never clamped, so the cursor can disappear at the edge.
          const visual = window.visualViewport;
          const visualLeft = visual?.offsetLeft ?? 0;
          const visualTop = visual?.offsetTop ?? 0;
          const visualRight = visualLeft + (visual?.width ?? window.innerWidth);
          const visualBottom = visualTop + (visual?.height ?? window.innerHeight);
          const onScreen = raw && raw.x >= visualLeft && raw.x < visualRight &&
            raw.y >= visualTop && raw.y < visualBottom;
          const filtered = run.filter.update(onScreen ? raw : null);
          filteredGazeRef.current = filtered;
          if (run.flags.resume) {
            // Hit-testing the DOM every frame janks the page; reuse the last hit between samples.
            if (frame.timestamp - run.lastHitTestAt >= GAZE_PILOT.hitTestIntervalMs) {
              run.lastHitTestAt = frame.timestamp;
              run.lastHitTop = filtered && document.elementsFromPoint?.(filtered.x, filtered.y)
                .find((element) => !element.closest('[data-eye-overlay]'));
            }
            const top = run.lastHitTop;
            const visibleText = top && main.contains(top) && top.closest('.reading-body') &&
              !top.closest('button, [role="dialog"]');
            const rect = main.getBoundingClientRect();
            const left = Math.max(rect.left, visualLeft);
            const topEdge = Math.max(rect.top, visualTop);
            const right = Math.min(rect.right, visualRight);
            const bottom = Math.min(rect.bottom, visualBottom);
            const inMainViewport = filtered && filtered.x > left && filtered.x < right &&
              filtered.y > topEdge && filtered.y < bottom;
            const sample = filtered && inMainViewport && visibleText && !run.scrolling && !run.layoutDirty
              ? { ...filtered, x: filtered.x - rect.left + main.scrollLeft,
                y: filtered.y - rect.top + main.scrollTop } : null;
            const segmentId = run.resumeTracker.update(sample, run.geometries);
            if (segmentId && segmentId !== run.lastResumeSegment) {
              run.lastResumeSegment = segmentId;
              current.onResumeSegment?.(segmentId, run.sessionId, 'calibrated');
            }
            // Keep the saved checkpoint eligible during the warm-up; actual sample loss clears it.
            if (segmentId || !sample) {
              setUi((value) => value.resumeEligible === !!segmentId ? value :
                { ...value, resumeEligible: !!segmentId });
            }
          }
          if (frame.timestamp - run.lastUiAt > 250) {
            run.lastUiAt = frame.timestamp;
            // Re-render only when recovering from a pause; a fresh object here re-renders
            // the whole reading screen 4x/second and janks scrolling.
            setUi((value) => value.phase === 'paused' ? { ...value,
              phase: 'gaze-preview', message: 'Đã hiệu chuẩn 17 điểm. Bạn có thể tiếp tục đọc.' } : value);
          }
          return;
        } catch (error) {
          fail(error instanceof Error ? error.message : 'Camera hoặc mô hình gặp lỗi. Hãy thử bật lại camera.');
        }
      };
      run.frame = window.requestAnimationFrame(tick);
    } catch (error) {
      if (runRef.current !== run) return;
      const denied = error instanceof DOMException && error.name === 'NotAllowedError';
      fail(denied ? 'Chưa được cấp quyền camera. Hãy cho phép camera trong trình duyệt rồi thử lại.' :
        'Không mở được camera hoặc tải mô hình. Hãy kiểm tra kết nối và thử lại.');
    }
  }, [clearGaze, fail, finishCalibration, previewGaze, stop]);

  const calibrate = useCallback(async () => {
    const run = runRef.current;
    if (!run || run.preparing) return;
    run.preparing = true;
    const generation = ++run.generation;
    run.samples.length = 0;
    clearGaze();
    breakGaze(run);
    setUi((value) => ({ ...value, resumeEligible: false, phase: 'calibrating',
      target: null, targets: [], capturingPoint: false, calibrated: false,
      message: 'Đang chờ bố cục ổn định…' }));
    try {
      await document.fonts?.ready;
      // Reader panel animates for 300 ms; measure only after it closes.
      await pause(450);
      if (runRef.current !== run || run.generation !== generation) return;
      const main = paramsRef.current.mainRef.current;
      if (!main) throw new Error('Không tìm thấy vùng đọc.');
      readLayout(run, main, paramsRef.current.blocks);
      run.preparing = false;
      run.calibrated = false;
      setUi((value) => ({ ...value, calibrated: false }));
      const viewport = window.visualViewport;
      const points = await run.engine.calibrationPoints(viewport?.width ?? window.innerWidth, viewport?.height ?? window.innerHeight);
      const targets = points.map((point) => ({ x: point.x + (viewport?.offsetLeft ?? 0), y: point.y + (viewport?.offsetTop ?? 0) }));
      if (runRef.current !== run || run.generation !== generation) return;
      beginCalibration(run, targets);
    } catch (error) {
      if (runRef.current === run) fail(error instanceof Error ? error.message : 'Không thể kiểm tra camera.');
    }
  }, [beginCalibration, clearGaze, fail]);

  useLayoutEffect(() => () => {
    clearGaze();
    const run = runRef.current;
    runRef.current = null;
    if (run) { run.engine.dispose(); dispose(run); }
  }, [params.sessionId, params.scopeKey, clearGaze, stashEngine]);

  useEffect(() => {
    const timer = window.setTimeout(() => { if (!runRef.current) setUi(initialUi()); }, 0);
    return () => window.clearTimeout(timer);
  }, [params.sessionId, params.scopeKey]);

  useEffect(() => {
    if (params.stopRequested || !params.sessionId) {
      clearGaze();
      const run = runRef.current;
      runRef.current = null;
      if (run) { stashEngine(run); dispose(run); }
      const timer = window.setTimeout(() => setUi((value) => ({ ...initialUi(), resumeEligible: value.resumeEligible })), 0);
      return () => window.clearTimeout(timer);
    }
  }, [params.stopRequested, params.sessionId, clearGaze, stashEngine]);

  useEffect(() => {
    const run = runRef.current;
    if (!run) return;
    clearGaze();
    breakGaze(run);
  }, [params.navigationKey, params.paused, params.suspendedForResume, clearGaze]);

  useEffect(() => {
    const main = params.mainRef.current;
    if (!main) return;
    const invalidateLayout = () => {
      const run = runRef.current;
      if (!run) return;
      breakGaze(run);
      run.layoutDirty = true;
      // A resume banner occupies its own space; re-read the restored layout after it closes.
      if (paramsRef.current.suspendedForResume) return;
      if (run.preparing) return;
      if (run.mode !== 'preview') {
        run.mode = run.calibrated ? 'gaze-preview' : 'preview';
        clearGaze();
        run.generation++;
        run.samples.length = 0;
        run.confirmAt = null;
        run.pointSamples = 0;
        setUi((value) => ({ ...value, phase: 'paused', target: null, targets: [], capturingPoint: false,
          message: 'Bố cục đã đổi. Bạn có thể hiệu chuẩn lại trong Hỗ trợ đọc.' }));
      }
      window.clearTimeout(run.layoutTimer);
      run.layoutTimer = window.setTimeout(() => {
        if (runRef.current !== run) return;
        readLayout(run, main, paramsRef.current.blocks);
      }, 350);
    };
    const onScroll = () => {
      const run = runRef.current;
      if (!run) return;
      clearGaze();
      run.scrolling = true;
      breakGaze(run);
      if (run.mode !== 'preview' && run.mode !== 'gaze-preview' && !run.preparing) invalidateLayout();
      window.clearTimeout(run.scrollTimer);
      run.scrollTimer = window.setTimeout(() => {
        if (runRef.current !== run) return;
        run.scrolling = false;
      }, 180);
    };
    const onVisibility = () => {
      const run = runRef.current;
      if (!run) return;
      clearGaze();
      breakGaze(run);
      if (document.hidden) setUi((value) => ({ ...value, phase: 'paused' }));
    };
    const onBlur = () => {
      const run = runRef.current;
      if (!run || !run.flags.resume) return;
      run.windowBlurred = true;
      clearGaze();
      breakGaze(run);
      setUi((value) => ({ ...value, phase: 'paused' }));
    };
    const onFocus = () => {
      const run = runRef.current;
      if (!run?.windowBlurred) return;
      run.windowBlurred = false;
      breakGaze(run);
    };
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(invalidateLayout) : null;
    observer?.observe(main);
    const body = main.querySelector('.reading-body');
    if (body) observer?.observe(body);
    main.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', invalidateLayout);
    window.visualViewport?.addEventListener('resize', invalidateLayout);
    window.visualViewport?.addEventListener('scroll', invalidateLayout);
    document.fonts?.addEventListener('loadingdone', invalidateLayout);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    invalidateLayout();
    return () => {
      observer?.disconnect();
      main.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', invalidateLayout);
      window.visualViewport?.removeEventListener('resize', invalidateLayout);
      window.visualViewport?.removeEventListener('scroll', invalidateLayout);
      document.fonts?.removeEventListener('loadingdone', invalidateLayout);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [params.mainRef, params.layoutKey, params.sessionId, clearGaze]);

  const toggleGaze = useCallback(() => setUi((value) => ({ ...value, showGaze: !value.showGaze })), []);
  return { ...ui, gazeRef, filteredGazeRef, faceRef, start, stop, calibrate, confirmTarget, toggleGaze };
}

export type EyeTrackingApi = ReturnType<typeof useEyeTracking>;
