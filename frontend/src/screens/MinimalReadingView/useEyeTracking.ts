import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { CalibrationSample } from '@realeye-io/webcam-eyetracker-light-open';
import type { FaceDetectionResult } from '@realeye-io/webcam-eyetracker-light-open';
import type { ReadingBlock } from '../../lib/document';
import { createSessionId, isObservableBlock } from '../../lib/reading-session';
import { EyeTrackingEngine, CALIBRATION_SAMPLES_PER_POINT, MAX_CALIBRATION_SAMPLES,
  CALIBRATION_FACE_POLL_MS, CALIBRATION_POINT_TIMEOUT_MS } from '../../lib/eye-tracking';
import { KalmanGazeFilter, type GazeSample } from '../../lib/gaze-filter';
import { GazeObservation } from '../../lib/gaze-observation';
import { GAZE_PILOT, configFromGazeTrials, measureGazeTrial, regionValidationTargets, summarizeGazeTrials,
  type GazeQualityReport, type GazeTarget, type GazeTrial } from '../../lib/gaze-quality';
import { groupGazeRegions, hitTestGazeRegions, type GazeRect, type GazeRegion, type GazeRegionConfig,
  type GazeSegmentRect } from '../../lib/gaze-regions';
import type { GazeLayoutSession } from '../../lib/gaze-session';
import { gazeFlags } from '../../lib/gaze-flags';
import { GazeFixationDetector } from '../../lib/gaze-fixation';
import { GazeAssignmentFilter, GazeSegmentDecider, type GazeDecision } from '../../lib/gaze-assignment';
import { observableGazeGeometry, segmentGeometryFromElement, type GazeSegmentGeometry } from '../../lib/gaze-geometry';
import { GazeResumeTracker } from '../../lib/gaze-resume';

export type EyeTrackingPhase = 'idle' | 'starting' | 'calibrating' | 'validating' | 'gaze-preview' | 'tracking' | 'paused' | 'error';
type Mode = 'preview' | 'calibration' | 'measurement' | 'validation' | 'gaze-preview' | 'tracking';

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
  quality: GazeQualityReport | null;
  activeRegionId: string | null;
  activeSegmentId: string | null;
  activeSegmentNumber: number | null;
  pointSegmentNumber: number | null;
  pointRegionNumber: number | null;
  regions: GazeRegion[];
  overlay: boolean;
  config: GazeRegionConfig | null;
  delegate: 'GPU' | 'CPU';
  calibrationBytes: number;
  trainingMs: number;
  calibrated: boolean;
  showGaze: boolean;
  resumeEligible?: boolean;
}

const initialUi = (): EyeTrackingUi => ({ phase: 'idle', stream: null, faceDetected: false,
  message: 'Camera đang tắt.', target: null, targets: [], targetIndex: 0, targetCount: 0,
  capturingPoint: false, quality: null, activeRegionId: null, activeSegmentId: null, activeSegmentNumber: null, pointSegmentNumber: null, pointRegionNumber: null,
  regions: [], overlay: false, config: null,
  delegate: 'GPU', calibrationBytes: 0, trainingMs: 0, calibrated: false, showGaze: true });

interface Runtime {
  engine: EyeTrackingEngine;
  abort: AbortController;
  frame: number;
  mode: Mode;
  preparing: boolean;
  generation: number;
  targets: GazeTarget[];
  excludedTargets: GazeTarget[];
  index: number;
  startedAt: number | null;
  confirmAt: number | null;
  pointSamples: number;
  pointDeadline: number;
  samples: CalibrationSample[];
  trialSamples: GazeSample[];
  sampleCount: number;
  trials: GazeTrial[];
  firstConfirmed: { id: string; latency: number } | null;
  lastCaptureAt: number;
  lastFrameAt: number;
  lastUiAt: number;
  lastLogAt: number;
  calibrated: boolean;
  filter: KalmanGazeFilter;
  observation: GazeObservation;
  segmentObservation: GazeObservation;
  lastLookSegment: string | null;
  lastLookLogAt: number;
  geometries: GazeSegmentGeometry[];
  lineHeight: number;
  fixationDetector: GazeFixationDetector;
  assignmentFilter: GazeAssignmentFilter;
  assignmentDecider: GazeSegmentDecider;
  lastAssignment: GazeDecision | null;
  assignmentSupported: boolean;
  lastAssignmentLogAt: number;
  flags: ReturnType<typeof gazeFlags>;
  windowBlurred: boolean;
  resumeTracker: GazeResumeTracker;
  lastResumeSegment: string | null;
  config: GazeRegionConfig | null;
  segments: GazeSegmentRect[];
  regions: GazeRegion[];
  viewport: GazeRect;
  layoutVersion: string;
  qualityId: string;
  quality: GazeQualityReport | null;
  epoch: GazeLayoutSession | null;
  lastEligibleAt: number | null;
  lastPersistAt: number;
  processingMs: number;
  processingCount: number;
  scrollTimer: number;
  layoutTimer: number;
  scrolling: boolean;
  layoutDirty: boolean;
  sessionId: string;
  onLayout: (layout: GazeLayoutSession, sessionId: string) => void;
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
  onLayout: (layout: GazeLayoutSession, sessionId: string) => void;
  onResumeSegment?: (segmentId: string, sessionId: string, source: 'calibrated') => void;
}

const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const newObservation = () => new GazeObservation(GAZE_PILOT.dwellMs, GAZE_PILOT.maxGapMs);
const newFilter = () => new KalmanGazeFilter(GAZE_PILOT.filterMeasurementNoiseCssPx,
  GAZE_PILOT.filterAccelerationNoiseCssPx, GAZE_PILOT.maxGapMs);

function flush(run: Runtime) {
  if (run.epoch) run.onLayout(run.epoch, run.sessionId);
}

function breakAssignment(run: Runtime) {
  run.fixationDetector.reset();
  run.assignmentFilter.reset();
  run.assignmentDecider.reset();
  run.lastAssignment = null;
  run.assignmentSupported = false;
}

function breakObservation(run: Runtime) {
  run.observation.reset();
  run.segmentObservation.reset();
  run.lastLookSegment = null;
  run.filter.reset();
  breakAssignment(run);
  run.resumeTracker.reset();
  run.lastEligibleAt = null;
}

function dispose(run: Runtime) {
  console.info('[EyeTracking] camera.stop');
  flush(run);
  run.abort.abort();
  window.cancelAnimationFrame(run.frame);
  window.clearTimeout(run.scrollTimer);
  window.clearTimeout(run.layoutTimer);
  run.samples.length = 0;
  run.trialSamples.length = 0;
  run.engine.dispose();
}

function viewportOf(main: HTMLElement): GazeRect {
  const rect = main.getBoundingClientRect();
  const visual = window.visualViewport;
  return { left: Math.max(rect.left, visual?.offsetLeft ?? 0), top: Math.max(rect.top, visual?.offsetTop ?? 0),
    right: Math.min(rect.right, (visual?.offsetLeft ?? 0) + (visual?.width ?? window.innerWidth)),
    bottom: Math.min(rect.bottom, (visual?.offsetTop ?? 0) + (visual?.height ?? window.innerHeight)) };
}

function viewportRegions(run: Runtime, main: HTMLElement): GazeRegion[] {
  const rect = main.getBoundingClientRect();
  const dx = rect.left - main.scrollLeft;
  const dy = rect.top - main.scrollTop;
  return run.regions.map((region) => ({ ...region, parts: region.parts.map((part) => ({
    left: part.left + dx, right: part.right + dx, top: part.top + dy, bottom: part.bottom + dy,
  })) }));
}

/** Same hit test as regions, but each segment is tested on its own rect so the log can name the paragraph. */
function segmentRegionsFor(region: GazeRegion | undefined, run: Runtime, main: HTMLElement): GazeRegion[] {
  if (!region) return [];
  const rect = main.getBoundingClientRect();
  const dx = rect.left - main.scrollLeft;
  const dy = rect.top - main.scrollTop;
  const ids = new Set(region.segmentIds);
  return run.segments.filter((segment) => ids.has(segment.segmentId)).map((segment) => ({
    regionId: segment.segmentId,
    layoutVersion: run.layoutVersion,
    segmentIds: [segment.segmentId],
    parts: [{ left: segment.rect.left + dx, right: segment.rect.right + dx,
      top: segment.rect.top + dy, bottom: segment.rect.bottom + dy }],
  }));
}

/** Debug-only geometric lookup: which paragraph is under the gaze point, ignoring the error box. */
function pointLookup(run: Runtime, main: HTMLElement, point: GazeSample):
  { segmentNumber: number | null; regionNumber: number | null } {
  const rect = main.getBoundingClientRect();
  const dx = rect.left - main.scrollLeft;
  const dy = rect.top - main.scrollTop;
  const contains = (part: GazeRect) => point.x > part.left + dx && point.x < part.right + dx &&
    point.y > part.top + dy && point.y < part.bottom + dy;
  const segmentIndex = run.segments.findIndex((segment) => contains(segment.rect));
  if (segmentIndex >= 0) {
    const regionIndex = run.regions.findIndex((region) =>
      region.segmentIds.includes(run.segments[segmentIndex].segmentId));
    return { segmentNumber: segmentIndex + 1, regionNumber: regionIndex >= 0 ? regionIndex + 1 : null };
  }
  const regionIndex = run.regions.findIndex((region) => region.parts.some(contains));
  return { segmentNumber: null, regionNumber: regionIndex >= 0 ? regionIndex + 1 : null };
}

function readLayout(run: Runtime, main: HTMLElement, blocks: ReadingBlock[]) {
  const mainRect = main.getBoundingClientRect();
  const elements = new Map([...main.querySelectorAll<HTMLElement>('[data-segment-id]')]
    .map((element) => [element.dataset.segmentId, element]));
  const segments: GazeSegmentRect[] = [];
  const geometries: GazeSegmentGeometry[] = [];
  const body = main.querySelector('.reading-body') ?? main;
  const lineHeight = Number.parseFloat(getComputedStyle(body).lineHeight);
  run.lineHeight = Number.isFinite(lineHeight) ? lineHeight : 24;
  run.fixationDetector = new GazeFixationDetector(run.lineHeight);
  run.resumeTracker = new GazeResumeTracker(run.lineHeight);
  let flow = 0;
  for (const block of blocks) {
    if (!isObservableBlock(block)) {
      flow++;
      continue;
    }
    const element = elements.get(block.id);
    if (!element) { flow++; continue; }
    const rect = element.getBoundingClientRect();
    if (run.flags.assignment || run.flags.segments || run.flags.resume) geometries.push(segmentGeometryFromElement(
      element, block.id, String(flow), main, Math.max(8, run.lineHeight / 2)));
    segments.push({ segmentId: block.id, flowId: String(flow), rect: {
      left: rect.left - mainRect.left + main.scrollLeft, right: rect.right - mainRect.left + main.scrollLeft,
      top: rect.top - mainRect.top + main.scrollTop, bottom: rect.bottom - mainRect.top + main.scrollTop,
    } });
  }
  run.segments = segments;
  run.geometries = geometries;
  run.layoutVersion = createSessionId();
  run.viewport = viewportOf(main);
  if (run.config && Number.isFinite(lineHeight)) run.config = { ...run.config, maxGapCssPx: lineHeight };
  run.regions = run.config ? groupGazeRegions(segments, run.config, run.layoutVersion) : [];
  run.layoutDirty = false;
  breakObservation(run);
}

function isCovered(main: HTMLElement, point: GazeSample, config: GazeRegionConfig): boolean {
  if (!document.elementsFromPoint) return true;
  return [[point.x, point.y], ...[-1, 1].flatMap((dx) => [-1, 1].map((dy) =>
    [point.x + dx * config.uncertaintyXCssPx, point.y + dy * config.uncertaintyYCssPx]))]
    .some(([x, y]) => {
      const top = document.elementsFromPoint(x, y).find((element) =>
        !element.closest('[data-eye-overlay]'));
      return !top || !main.contains(top) || !top.closest('.reading-body') || !!top.closest('button, [role="dialog"]');
    });
}

export function useEyeTracking(params: UseEyeTrackingParams) {
  const [ui, setUi] = useState<EyeTrackingUi>(initialUi);
  const gazeRef = useRef<GazeSample | null>(null);
  const filteredGazeRef = useRef<GazeSample | null>(null);
  const faceRef = useRef<FacePreviewData | null>(null);
  const runRef = useRef<Runtime | null>(null);
  const paramsRef = useRef(params);
  useLayoutEffect(() => { paramsRef.current = params; });

  const clearGaze = useCallback(() => {
    gazeRef.current = null;
    filteredGazeRef.current = null;
    faceRef.current = null;
  }, []);

  const stop = useCallback(() => {
    clearGaze();
    const run = runRef.current;
    runRef.current = null;
    if (run) dispose(run);
    setUi((value) => ({ ...initialUi(), resumeEligible: value.resumeEligible }));
  }, [clearGaze]);

  const fail = useCallback((message: string) => {
    console.warn('[EyeTracking] error', { message });
    clearGaze();
    const run = runRef.current;
    runRef.current = null;
    if (run) dispose(run);
    setUi((value) => ({ ...value, resumeEligible: false, phase: 'error', stream: null, target: null, targets: [],
      calibrated: false, capturingPoint: false, activeRegionId: null, activeSegmentId: null, activeSegmentNumber: null, pointSegmentNumber: null, pointRegionNumber: null, regions: [], message }));
  }, [clearGaze]);

  const beginTargets = useCallback((run: Runtime, mode: Mode, targets: GazeTarget[]) => {
    if (!targets.length) throw new Error('Không có đủ phần văn bản nhìn thấy để kiểm tra vùng. Thử khổ đọc rộng hơn hoặc hiệu chuẩn lại.');
    console.info('[EyeTracking] stage.start', { stage: mode, targets: targets.length });
    clearGaze();
    run.mode = mode;
    run.targets = targets;
    run.index = 0;
    run.startedAt = null;
    run.confirmAt = null;
    run.pointSamples = 0;
    run.pointDeadline = 0;
    run.trials = [];
    run.trialSamples = [];
    run.sampleCount = 0;
    run.firstConfirmed = null;
    breakObservation(run);
    setUi((value) => ({ ...value, resumeEligible: false, phase: mode === 'calibration' ? 'calibrating' : 'validating',
      target: targets[0], targets, targetIndex: 1, targetCount: targets.length,
      capturingPoint: false, activeRegionId: null, activeSegmentId: null, activeSegmentNumber: null, pointSegmentNumber: null, pointRegionNumber: null,
      message: mode === 'calibration' ? 'Nhìn vào chấm đang sáng rồi bấm vào chấm để lấy mẫu.' :
        mode === 'measurement' ? 'Đang đo sai số bằng các mục tiêu riêng.' : 'Đang kiểm tra khả năng phân biệt vùng đọc.' }));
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
    run.epoch = null;
    breakObservation(run);
    console.info('[EyeTracking] gaze.preview', { message });
    setUi((value) => ({ ...value, resumeEligible: false, phase: 'gaze-preview', target: null, targets: [],
      capturingPoint: false, activeRegionId: null, activeSegmentId: null, activeSegmentNumber: null, pointSegmentNumber: null, pointRegionNumber: null, calibrated: true, showGaze: true, message }));
  }, []);

  const measureError = useCallback((run: Runtime, main: HTMLElement) => {
    const viewport = viewportOf(main);
    const targets = [0.18, 0.53, 0.82].flatMap((y) => [0.18, 0.53, 0.82].map((x) => ({
      x: viewport.left + (viewport.right - viewport.left) * x,
      y: viewport.top + (viewport.bottom - viewport.top) * y,
    }))).filter((target) => run.excludedTargets.every((excluded) =>
      Math.hypot(excluded.x - target.x, excluded.y - target.y) > 1));
    run.excludedTargets.push(...targets);
    beginTargets(run, 'measurement', targets);
  }, [beginTargets]);

  const finishStage = useCallback((run: Runtime) => {
    const { mainRef, blocks } = paramsRef.current;
    const main = mainRef.current;
    if (!main) throw new Error('Không tìm thấy vùng đọc.');
    if (run.mode === 'calibration') {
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
    } else if (run.mode === 'measurement') {
      const body = main.querySelector('.reading-body') ?? main;
      const lineHeight = Number.parseFloat(getComputedStyle(body).lineHeight);
      if (!Number.isFinite(lineHeight)) throw new Error('Chưa đo được giãn dòng của bố cục.');
      run.config = configFromGazeTrials(run.trials, lineHeight);
      if (!run.config) {
        previewGaze(run, 'Chưa đủ chất lượng để đo vùng đọc. Hãy hiệu chuẩn lại hoặc thay đổi ánh sáng.');
        return;
      }
      run.qualityId = createSessionId();
      readLayout(run, main, blocks);
      const regions = viewportRegions(run, main);
      setUi((value) => ({ ...value, config: run.config, regions }));
      const targets = regionValidationTargets(regions, run.viewport, run.config, run.excludedTargets);
      if (!targets.length) {
        previewGaze(run, 'Chưa có vùng đủ lớn để kiểm tra. Hãy thử khổ đọc rộng hơn.');
        return;
      }
      beginTargets(run, 'validation', targets);
    } else {
      const quality = summarizeGazeTrials(run.trials, run.processingCount ? run.processingMs / run.processingCount : 0);
      run.quality = quality;
      console.info('[EyeTracking] validation.complete', { ...quality });
      run.mode = quality.passed ? 'tracking' : 'gaze-preview';
      breakObservation(run);
      if (quality.passed && run.config) {
        run.epoch = { layoutVersion: run.layoutVersion, qualitySessionId: run.qualityId,
          config: { ...run.config }, quality, dwellMs: GAZE_PILOT.dwellMs, eligibleMs: 0, sampleCount: 0, usableCount: 0,
          ...(run.flags.segments ? { segments: [] } : {}),
          regions: run.regions.map((region) => ({ regionId: region.regionId, segmentIds: [...region.segmentIds], observedMs: 0, revisitCount: 0 })) };
        flush(run);
      }
      setUi((value) => ({ ...value, phase: quality.passed ? 'tracking' : 'gaze-preview', target: null,
        targets: [], capturingPoint: false, quality,
        message: quality.passed ? 'Đang theo dõi vùng đọc.' :
          'Kiểm tra vùng đọc chưa đạt. Hãy thử hiệu chuẩn lại; chưa ghi thời gian nhìn.' }));
    }
  }, [beginTargets, previewGaze]);

  const start = useCallback(async () => {
    if (runRef.current || paramsRef.current.stopRequested || !paramsRef.current.sessionId) return;
    console.info('[EyeTracking] camera.start');
    const flags = gazeFlags();
    const run: Runtime = {
      engine: new EyeTrackingEngine(), abort: new AbortController(), frame: 0, mode: 'preview', preparing: false,
      generation: 0, targets: [], excludedTargets: [], index: 0, startedAt: null,
      confirmAt: null, pointSamples: 0, pointDeadline: 0,
      samples: [], trialSamples: [], sampleCount: 0,
      trials: [], firstConfirmed: null, lastCaptureAt: 0, lastFrameAt: performance.now(), lastUiAt: 0,
      lastLogAt: -Infinity, calibrated: false,
      filter: newFilter(), observation: newObservation(),
      segmentObservation: flags.segments ? new GazeObservation(1, GAZE_PILOT.maxGapMs) : newObservation(),
      flags, windowBlurred: false, geometries: [], lineHeight: 24, fixationDetector: new GazeFixationDetector(),
      resumeTracker: new GazeResumeTracker(24), lastResumeSegment: null,
      assignmentFilter: new GazeAssignmentFilter(), assignmentDecider: new GazeSegmentDecider(),
      lastAssignment: null, assignmentSupported: false, lastAssignmentLogAt: -Infinity,
      lastLookSegment: null, lastLookLogAt: -Infinity, config: null, segments: [], regions: [],
      viewport: { left: 0, top: 0, right: 0, bottom: 0 }, layoutVersion: '', qualityId: '', quality: null,
      epoch: null, lastEligibleAt: null, lastPersistAt: 0, processingMs: 0, processingCount: 0,
      scrollTimer: 0, layoutTimer: 0, scrolling: false, layoutDirty: false,
      sessionId: paramsRef.current.sessionId, onLayout: paramsRef.current.onLayout,
    };
    runRef.current = run;
    setUi({ ...initialUi(), phase: 'starting', message: 'Đang mở camera và tải mô hình…' });
    try {
      await run.engine.initialize(run.abort.signal);
      if (runRef.current !== run) return;
      run.lastFrameAt = performance.now();
      console.info('[EyeTracking] camera.ready', { delegate: run.engine.delegate });
      setUi((value) => ({ ...value, stream: run.engine.stream, delegate: run.engine.delegate,
        message: 'Nhìn vào camera để kiểm tra khuôn mặt trước khi hiệu chuẩn.' }));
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
        const blocked = document.hidden || ((run.flags.segments || run.flags.resume) && run.windowBlurred) || current.paused || current.suspendedForResume || !!foreignModal;
        if (!main || run.preparing) return;
        if (blocked && run.mode !== 'preview') {
          clearGaze();
          breakObservation(run);
          if (run.mode !== 'tracking' && run.mode !== 'gaze-preview') {
            run.mode = run.calibrated ? 'gaze-preview' : 'preview';
            run.generation++;
            run.samples.length = 0;
            run.confirmAt = null;
            run.pointSamples = 0;
          }
          setUi((value) => value.phase === 'paused' && !value.target ? value : { ...value, phase: 'paused',
            target: null, targets: [], capturingPoint: false, activeRegionId: null, activeSegmentId: null, activeSegmentNumber: null, pointSegmentNumber: null, pointRegionNumber: null,
            message: 'Đã tạm dừng đo vùng nhìn.' });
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
              if (run.flags.segments || run.flags.resume) {
                breakObservation(run);
                setUi((value) => ({ ...value, resumeEligible: false, activeRegionId: null, activeSegmentId: null, activeSegmentNumber: null }));
              } else breakAssignment(run);
            }
            if (run.calibrated && performance.now() - run.lastFrameAt > GAZE_PILOT.maxGapMs &&
              performance.now() - run.lastLogAt >= 1000) {
              run.lastLogAt = performance.now();
              console.warn('[EyeTracking] frame.missing', { gapMs: performance.now() - run.lastFrameAt });
            }
            if (performance.now() - run.lastFrameAt > 3000 && run.mode !== 'preview' && run.mode !== 'gaze-preview') {
              flush(run);
              run.epoch = null;
              run.mode = run.calibrated ? 'gaze-preview' : 'preview';
              breakObservation(run);
              setUi((value) => ({ ...value, phase: 'paused', activeRegionId: null, activeSegmentId: null, activeSegmentNumber: null, pointSegmentNumber: null, pointRegionNumber: null,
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
          } else {
            const start = performance.now();
            const raw = run.engine.predict(frame);
            const processingMs = performance.now() - start;
            gazeRef.current = raw && Number.isFinite(raw.x) && Number.isFinite(raw.y) ? raw : null;
            run.processingMs += processingMs;
            run.processingCount++;
            if (run.flags.debug && frame.timestamp - run.lastLogAt >= 1000) {
              run.lastLogAt = frame.timestamp;
              console.info('[EyeTracking] gaze.sample', { mode: run.mode,
                x: gazeRef.current?.x ?? null, y: gazeRef.current?.y ?? null,
                timestamp: frame.timestamp, processingMs, predictionCount: run.processingCount });
            }
            // The Kalman smoother follows predictions across the whole screen; leaving the reading
            // column only breaks region confirmation, and an off-screen point is never clamped.
            const viewport = viewportOf(main);
            const inMainViewport = raw && raw.x > viewport.left && raw.x < viewport.right && raw.y > viewport.top && raw.y < viewport.bottom;
            const visual = window.visualViewport;
            const visualLeft = visual?.offsetLeft ?? 0;
            const visualTop = visual?.offsetTop ?? 0;
            const onScreen = raw && raw.x >= visualLeft && raw.x < visualLeft + (visual?.width ?? window.innerWidth) &&
              raw.y >= visualTop && raw.y < visualTop + (visual?.height ?? window.innerHeight);
            const filtered = run.filter.update(onScreen ? raw : null);
            filteredGazeRef.current = filtered;
            if (run.mode === 'gaze-preview') {
              if (run.flags.resume) {
                const top = filtered && document.elementsFromPoint?.(filtered.x, filtered.y)
                  .find((element) => !element.closest('[data-eye-overlay]'));
                const visibleText = top && main.contains(top) && top.closest('.reading-body') &&
                  !top.closest('button, [role="dialog"]');
                const rect = main.getBoundingClientRect();
                const sample = filtered && inMainViewport && visibleText && !run.scrolling && !run.layoutDirty
                  ? { ...filtered, x: filtered.x - rect.left + main.scrollLeft,
                    y: filtered.y - rect.top + main.scrollTop } : null;
                const segmentId = run.resumeTracker.update(sample, run.geometries);
                if (segmentId && segmentId !== run.lastResumeSegment) {
                  run.lastResumeSegment = segmentId;
                  current.onResumeSegment?.(segmentId, run.sessionId, 'calibrated');
                }
                // A valid frame needs fresh dwell after returning. Keep the saved
                // checkpoint eligible during that warm-up; actual sample loss clears it.
                if (segmentId || !sample) {
                  setUi((value) => value.resumeEligible === !!segmentId ? value : { ...value, resumeEligible: !!segmentId });
                }
              }
              if (frame.timestamp - run.lastUiAt > 250) {
                run.lastUiAt = frame.timestamp;
                const point = filtered ? pointLookup(run, main, filtered) : null;
                setUi((value) => ({ ...value,
                  phase: value.phase === 'paused' ? 'gaze-preview' : value.phase,
                  pointSegmentNumber: point?.segmentNumber ?? null,
                  pointRegionNumber: point?.regionNumber ?? null,
                  message: 'Đã hiệu chuẩn 17 điểm. Bạn có thể tiếp tục đọc.' }));
              }
              return;
            }
            if (run.mode === 'tracking') {
              const regions = viewportRegions(run, main);
              const occlusions = [...document.querySelectorAll<HTMLElement>('[role="dialog"], [data-eye-status]')]
                .filter((element) => !element.closest('[data-eye-dialog]') && element.getClientRects().length > 0 &&
                  getComputedStyle(element).visibility !== 'hidden')
                .map((element) => element.getBoundingClientRect());
              const id = filtered && run.config && !isCovered(main, filtered, run.config)
                ? hitTestGazeRegions(filtered, regions, viewport, run.config, occlusions) : null;
              const delta = run.observation.update(id, frame.timestamp);
              if (run.flags.assignment || run.flags.segments) {
                if (!filtered || run.windowBlurred || (run.flags.segments && !id)) {
                  run.fixationDetector.reset();
                  run.assignmentFilter.reset();
                  run.assignmentDecider.reset();
                  run.lastAssignment = null;
                  run.assignmentSupported = false;
                } else {
                  const rect = main.getBoundingClientRect();
                  const fixation = run.fixationDetector.update({ ...filtered,
                    x: filtered.x - rect.left + main.scrollLeft, y: filtered.y - rect.top + main.scrollTop });
                  if (fixation) {
                    const allowed = run.flags.segments ? new Set(observableGazeGeometry(fixation, run.geometries,
                      run.lineHeight).filter((segment) => run.observation.activeRegionId &&
                        run.regions.find((region) => region.regionId === run.observation.activeRegionId)
                          ?.segmentIds.includes(segment.segmentId)).map((segment) => segment.segmentId)) : undefined;
                    const posterior = run.assignmentFilter.update(fixation, run.geometries, undefined, allowed);
                    run.lastAssignment = posterior ? run.assignmentDecider.update(posterior) : null;
                    const assigned = run.lastAssignment?.segmentId;
                    run.assignmentSupported = !!assigned && !!posterior && posterior.margin >= 0.15 &&
                      (posterior.probabilities[assigned] ?? 0) >= 0.7;
                    if (run.flags.assignment && frame.timestamp - run.lastAssignmentLogAt >= 1000) {
                      run.lastAssignmentLogAt = frame.timestamp;
                      console.info('[EyeTracking] assignment', run.lastAssignment);
                    }
                  }
                }
              }
              let segmentId: string | null = null;
              if (run.flags.segments) {
                const assigned = run.lastAssignment?.segmentId;
                const region = run.regions.find((region) => region.regionId === run.observation.activeRegionId);
                if (assigned && run.assignmentSupported && region?.segmentIds.includes(assigned)) segmentId = assigned;
              } else if (id && filtered && run.config) {
                segmentId = hitTestGazeRegions(filtered,
                  segmentRegionsFor(run.regions.find((region) => region.regionId === id), run, main),
                  viewport, run.config, occlusions);
              }
              const segmentDelta = run.segmentObservation.update(segmentId, frame.timestamp);
              const confirmedSegmentId = run.segmentObservation.activeRegionId;
              const regionSegmentIds = id
                ? run.regions.find((region) => region.regionId === id)?.segmentIds ?? [] : [];
              const segmentNumber = segmentId
                ? run.segments.findIndex((segment) => segment.segmentId === segmentId) + 1 : null;
              const confirmedSegmentNumber = confirmedSegmentId
                ? run.segments.findIndex((segment) => segment.segmentId === confirmedSegmentId) + 1 : null;
              const pointAt = filtered ? pointLookup(run, main, filtered) : null;
              if (run.flags.debug && confirmedSegmentId !== run.lastLookSegment) {
                run.lastLookSegment = confirmedSegmentId;
                console.info(`[EyeTracking] look.change segment=#${confirmedSegmentNumber ?? '-'} (${confirmedSegmentId ?? '-'}) region=${run.observation.activeRegionId ?? '-'}`);
              }
              if (run.flags.debug && frame.timestamp - run.lastLookLogAt >= 1000) {
                run.lastLookLogAt = frame.timestamp;
                const level = segmentId ? 'segment' : id ? 'region' : 'none';
                console.info(`[EyeTracking] look level=${level} x=${Math.round(filtered?.x ?? 0)} y=${Math.round(filtered?.y ?? 0)} region=${id ?? '-'} segment=#${segmentNumber ?? '-'} (${segmentId ?? '-'}) confirmed=${confirmedSegmentId ?? '-'} pointSegment=#${pointAt?.segmentNumber ?? '-'} pointRegion=${pointAt?.regionNumber ?? '-'} regionSegments=${regionSegmentIds.join('|') || '-'}`);
              }
              if (run.epoch) {
                const elapsed = run.lastEligibleAt === null ? 0 : frame.timestamp - run.lastEligibleAt;
                if (elapsed > 0 && elapsed <= GAZE_PILOT.maxGapMs) run.epoch.eligibleMs += elapsed;
                run.lastEligibleAt = frame.timestamp;
                run.epoch.sampleCount++;
                if (inMainViewport) run.epoch.usableCount++;
                const region = delta && run.epoch.regions.find((item) => item.regionId === delta.regionId);
                if (region && delta) { region.observedMs += delta.observedMs; region.revisitCount += delta.revisitCount; }
                if (run.flags.segments && segmentDelta && confirmedSegmentId && run.quality?.passed) {
                  const segments = run.epoch.segments!;
                  let segment = segments.find((item) => item.segmentId === confirmedSegmentId);
                  if (!segment) { segment = { segmentId: confirmedSegmentId, observedMs: 0, revisitCount: 0 }; segments.push(segment); }
                  segment.observedMs += segmentDelta.observedMs;
                  segment.revisitCount += segmentDelta.revisitCount;
                  if (run.epoch.lastConfirmedSegmentId !== confirmedSegmentId) {
                    run.epoch.lastConfirmedSegmentId = confirmedSegmentId;
                    flush(run);
                  }
                }
                if (frame.timestamp - run.lastPersistAt >= 1000) { flush(run); run.lastPersistAt = frame.timestamp; }
              }
              if (frame.timestamp - run.lastUiAt > 250) {
                run.lastUiAt = frame.timestamp;
                setUi((value) => ({ ...value, phase: 'tracking', regions,
                  activeRegionId: run.observation.activeRegionId,
                  activeSegmentId: confirmedSegmentId, activeSegmentNumber: confirmedSegmentNumber,
                  ...(run.flags.segments ? { resumeEligible: !!filtered &&
                    (confirmedSegmentId ? true : value.resumeEligible !== false) } : {}),
                  pointSegmentNumber: pointAt?.segmentNumber ?? null,
                  pointRegionNumber: pointAt?.regionNumber ?? null,
                  message: run.observation.activeRegionId ?
                    'Đang theo dõi vùng đọc.' : 'Chưa xác định vùng nhìn.' }));
              }
              if (!inMainViewport) {
                run.lastCaptureAt ||= frame.timestamp;
                if (frame.timestamp - run.lastCaptureAt > 5000) {
                  flush(run);
                  run.epoch = null;
                  run.mode = 'gaze-preview';
                  breakObservation(run);
                  setUi((value) => ({ ...value, phase: 'paused', activeRegionId: null, activeSegmentId: null, activeSegmentNumber: null, pointSegmentNumber: null, pointRegionNumber: null,
                    message: 'Không nhận được điểm nhìn ổn định. Bạn có thể hiệu chuẩn lại trong Hỗ trợ đọc.' }));
                }
              } else run.lastCaptureAt = frame.timestamp;
              return;
            }
            run.startedAt ??= frame.timestamp;
            const elapsed = frame.timestamp - run.startedAt;
            if (elapsed < GAZE_PILOT.settleMs) { breakObservation(run); return; }
            run.sampleCount++;
            if (filtered) run.trialSamples.push(filtered);
            if (run.mode === 'validation' && run.config) {
              const id = filtered ? hitTestGazeRegions(filtered, viewportRegions(run, main), viewport, run.config) : null;
              const delta = run.observation.update(id, frame.timestamp);
              if (delta && !run.firstConfirmed) run.firstConfirmed = { id: delta.regionId, latency: elapsed - GAZE_PILOT.settleMs };
            }
            if (elapsed < GAZE_PILOT.settleMs + GAZE_PILOT.trialMs) return;
            run.trials.push(measureGazeTrial(run.targets[run.index], run.trialSamples, run.sampleCount,
              run.firstConfirmed?.id ?? null, run.firstConfirmed?.latency ?? null));
          }
          run.index++;
          run.startedAt = null;
          run.confirmAt = null;
          run.pointSamples = 0;
          run.trialSamples = [];
          run.sampleCount = 0;
          run.firstConfirmed = null;
          breakObservation(run);
          if (run.index === run.targets.length) finishStage(run);
          else setUi((value) => ({ ...value, target: run.targets[run.index], targetIndex: run.index + 1,
            capturingPoint: false }));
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
  }, [clearGaze, fail, finishStage, stop]);

  const validate = useCallback(async (recalibrate: boolean) => {
    const run = runRef.current;
    if (!run || run.preparing) return;
    flush(run);
    run.epoch = null;
    run.preparing = true;
    const generation = ++run.generation;
    run.samples.length = 0;
    clearGaze();
    breakObservation(run);
    setUi((value) => ({ ...value, resumeEligible: false, phase: recalibrate ? 'calibrating' : 'validating',
      quality: null, target: null, activeRegionId: null, activeSegmentId: null, activeSegmentNumber: null, pointSegmentNumber: null, pointRegionNumber: null, message: 'Đang chờ bố cục ổn định…' }));
    try {
      await document.fonts?.ready;
      // Reader panel animates for 300 ms; measure only after it closes.
      await pause(450);
      if (runRef.current !== run || run.generation !== generation) return;
      const main = paramsRef.current.mainRef.current;
      if (!main) throw new Error('Không tìm thấy vùng đọc.');
      readLayout(run, main, paramsRef.current.blocks);
      run.preparing = false;
      if (recalibrate) {
        run.calibrated = false;
        setUi((value) => ({ ...value, calibrated: false }));
        run.config = null;
        run.quality = null;
        const viewport = window.visualViewport;
        const points = await run.engine.calibrationPoints(viewport?.width ?? window.innerWidth, viewport?.height ?? window.innerHeight);
        const targets = points.map((point) => ({ x: point.x + (viewport?.offsetLeft ?? 0), y: point.y + (viewport?.offsetTop ?? 0) }));
        if (runRef.current !== run || run.generation !== generation) return;
        run.excludedTargets = [...targets];
        beginTargets(run, 'calibration', targets);
      } else if (!run.calibrated) throw new Error('Hãy hiệu chuẩn camera trước.');
      else if (run.config) {
        run.qualityId = createSessionId();
        const targets = regionValidationTargets(viewportRegions(run, main), run.viewport, run.config, run.excludedTargets);
        if (targets.length) beginTargets(run, 'validation', targets);
        else previewGaze(run, 'Chưa có vùng đủ lớn để kiểm tra. Hãy thử khổ đọc rộng hơn.');
      } else measureError(run, main);
    } catch (error) {
      if (runRef.current === run) fail(error instanceof Error ? error.message : 'Không thể kiểm tra camera.');
    }
  }, [beginTargets, clearGaze, fail, measureError, previewGaze]);

  useLayoutEffect(() => () => {
    clearGaze();
    const run = runRef.current;
    runRef.current = null;
    if (run) dispose(run);
  }, [params.sessionId, params.scopeKey, clearGaze]);

  useEffect(() => {
    const timer = window.setTimeout(() => { if (!runRef.current) setUi(initialUi()); }, 0);
    return () => window.clearTimeout(timer);
  }, [params.sessionId, params.scopeKey]);

  useEffect(() => {
    if (params.stopRequested || !params.sessionId) {
      clearGaze();
      const run = runRef.current;
      runRef.current = null;
      if (run) dispose(run);
      const timer = window.setTimeout(() => setUi((value) => ({ ...initialUi(), resumeEligible: value.resumeEligible })), 0);
      return () => window.clearTimeout(timer);
    }
  }, [params.stopRequested, params.sessionId, clearGaze]);

  useEffect(() => {
    const run = runRef.current;
    if (!run) return;
    clearGaze();
    breakObservation(run);
  }, [params.navigationKey, params.paused, params.suspendedForResume, clearGaze]);

  useEffect(() => {
    const main = params.mainRef.current;
    if (!main) return;
    const invalidateLayout = () => {
      const run = runRef.current;
      if (!run) return;
      breakObservation(run);
      run.layoutDirty = true;
      // The banner occupies its own space above the reader. Keep the quality snapshot
      // for that prompt, suspend sampling, and revalidate the restored layout on close.
      if (paramsRef.current.suspendedForResume) { flush(run); return; }
      if (run.preparing) return;
      flush(run);
      run.epoch = null;
      if (run.mode !== 'preview') {
        run.mode = run.calibrated ? 'gaze-preview' : 'preview';
        clearGaze();
        run.generation++;
        run.samples.length = 0;
        run.confirmAt = null;
        run.pointSamples = 0;
        setUi((value) => ({ ...value, phase: 'paused', target: null, targets: [], capturingPoint: false,
          activeRegionId: null, activeSegmentId: null, activeSegmentNumber: null, pointSegmentNumber: null, pointRegionNumber: null, regions: [], quality: null,
          message: 'Bố cục đã đổi. Bạn có thể hiệu chuẩn lại trong Hỗ trợ đọc.' }));
      }
      setUi((value) => value.regions.length ? { ...value, regions: [], quality: null } : value);
      window.clearTimeout(run.layoutTimer);
      run.layoutTimer = window.setTimeout(() => {
        if (runRef.current !== run) return;
        readLayout(run, main, paramsRef.current.blocks);
        setUi((value) => ({ ...value, regions: viewportRegions(run, main), config: run.config }));
      }, 350);
    };
    const onScroll = () => {
      const run = runRef.current;
      if (!run) return;
      clearGaze();
      run.scrolling = true;
      breakObservation(run);
      if (run.mode !== 'tracking' && run.mode !== 'preview' && run.mode !== 'gaze-preview' && !run.preparing) invalidateLayout();
      setUi((value) => ({ ...value, activeRegionId: null, activeSegmentId: null, activeSegmentNumber: null, pointSegmentNumber: null, pointRegionNumber: null }));
      window.clearTimeout(run.scrollTimer);
      run.scrollTimer = window.setTimeout(() => {
        if (runRef.current !== run) return;
        run.scrolling = false;
        setUi((value) => ({ ...value, regions: viewportRegions(run, main) }));
      }, 180);
    };
    const onVisibility = () => {
      const run = runRef.current;
      if (!run) return;
      clearGaze();
      breakObservation(run);
      flush(run);
      if (document.hidden) setUi((value) => ({ ...value, phase: 'paused', activeRegionId: null, activeSegmentId: null, activeSegmentNumber: null, pointSegmentNumber: null, pointRegionNumber: null }));
    };
    const onBlur = () => {
      const run = runRef.current;
      if (!run || (!run.flags.assignment && !run.flags.segments && !run.flags.resume)) return;
      run.windowBlurred = true;
      if (run.flags.segments || run.flags.resume) {
        clearGaze();
        breakObservation(run);
        flush(run);
        setUi((value) => ({ ...value, phase: 'paused', activeRegionId: null, activeSegmentId: null, activeSegmentNumber: null }));
      } else breakAssignment(run);
    };
    const onFocus = () => {
      const run = runRef.current;
      if (!run?.windowBlurred) return;
      run.windowBlurred = false;
      if (run.flags.segments || run.flags.resume) breakObservation(run);
      else breakAssignment(run);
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

  const toggleOverlay = useCallback(() => setUi((value) => ({ ...value, overlay: !value.overlay })), []);
  const toggleGaze = useCallback(() => setUi((value) => ({ ...value, showGaze: !value.showGaze })), []);
  return { ...ui, gazeRef, filteredGazeRef, faceRef, start, stop, calibrate: () => validate(true),
    validate: () => validate(false), confirmTarget, toggleOverlay, toggleGaze };
}

export type EyeTrackingApi = ReturnType<typeof useEyeTracking>;
