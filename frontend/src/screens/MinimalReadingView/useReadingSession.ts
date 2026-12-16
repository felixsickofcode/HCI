import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { contentVersion } from '../../lib/assist';
import type { ReadingBlock, ReadingDocument } from '../../lib/document';
import {
  OBSERVABLE_BLOCK_TYPES,
  SEGMENT_CONFIRM_MS,
  addVisibleMs,
  clearSessionStorage,
  createSession,
  emptyRevisitTracker,
  loadSessionEnvelope,
  markSegment as markSegmentSignal,
  observableSegmentIds,
  persistSession,
  recordLookup as recordLookupSignal,
  recordRevisit,
  recordVisit,
  recordSelectionListen as recordSelectionListenSignal,
  resetRevisitTracker,
  sanitizeSession,
  trackUserSegment,
  type ReadingSession,
  type RevisitTracker,
  type SegmentMarkKind,
  type SessionStorageLike,
  type NavigationCause,
} from '../../lib/reading-session';
import { RULER_ANCHOR_RATIO } from './FixedReadingRuler';
import { sanitizeGazeLayouts, type GazeLayoutSession } from '../../lib/gaze-session';
import { logReadingEvent } from '../../lib/reading-events';

export interface UseReadingSessionParams {
  doc: ReadingDocument | null;
  blocks: ReadingBlock[];
  mainRef: RefObject<HTMLElement | null>;
  /** Vùng đọc nguồn đang hiển thị (đang ở chế độ Trang đọc). */
  active: boolean;
  /** Tạm dừng đo: hộp thoại che vùng đọc, đang trong lượt ôn, xem bản gốc. */
  paused: boolean;
  userId: string | number | null;
  /** /auth/me chưa trả về: chờ xác định người dùng, tránh tạo phiên mới ghi đè bản đã lưu. */
  authPending?: boolean;
  /** Tiêm storage cho test; mặc định sessionStorage của tab. */
  storage?: SessionStorageLike;
  /** Ngưỡng ổn định để xác nhận chuyển đoạn (ms). */
  confirmMs?: number;
  /** Đồng hồ đơn điệu, tiêm cho test. */
  now?: () => number;
}

export interface ReadingSessionApi {
  session: ReadingSession | null;
  contentVersion: string | null;
  currentSegmentId: string | null;
  /** Danh sách segmentId quan sát được, theo thứ tự nguồn. */
  segmentIds: string[];
  markSegment: (segmentId: string, kind: SegmentMarkKind, value: boolean) => void;
  /** Ghi một lần bấm Giải nghĩa ở đoạn, kể cả khi API trả lỗi. */
  recordLookup: (selection: { segmentId: string; start: number; end: number }) => void;
  finishLookup: (selection: { segmentId: string; start: number; end: number }, received: boolean, sessionId: string) => void;
  recordFullListen: () => void;
  /** Ghi một lần phát vùng chọn khi lệnh phát được chấp nhận. */
  recordSelectionListen: (segmentId: string) => void;
  /** Báo hiệu lần cuộn sắp tới do app tạo ra (tóm tắt, mục lục, câu ôn về nguồn). */
  suppressTransition: (cause?: NavigationCause) => void;
  /** Tính lại đoạn tại đường neo sau khi đổi phông/độ rộng, không tính là chuyển đoạn. */
  reanchor: () => void;
  recordGazeLayout: (layout: GazeLayoutSession, sessionId: string) => void;
  recordGazeSegment: (segmentId: string, sessionId: string, source?: 'calibrated' | 'validated') => void;
  recordResume: (counter: 'resume_shown' | 'resume_accepted' | 'resume_dismissed') => void;
}

const fallbackStorage = (): SessionStorageLike => {
  const memory = new Map<string, string>();
  return {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => {
      memory.set(key, value);
    },
    removeItem: (key) => {
      memory.delete(key);
    },
  };
};

const defaultStorage = (): SessionStorageLike => {
  try {
    // Truy cập sessionStorage có thể bị chặn; khi đó phiên tiếp tục trong bộ nhớ.
    if (typeof sessionStorage !== 'undefined') return sessionStorage;
  } catch {
    /* storage bị chặn */
  }
  return fallbackStorage();
};

const observableElements = (main: HTMLElement): HTMLElement[] =>
  [...main.querySelectorAll<HTMLElement>('[data-segment-id]')].filter((element) =>
    OBSERVABLE_BLOCK_TYPES.includes(
      element.dataset.blockType as (typeof OBSERVABLE_BLOCK_TYPES)[number],
    ),
  );

/**
 * Tìm đoạn chứa đường neo đọc (40% chiều cao vùng cuộn). Đường neo rơi vào
 * khoảng trống giữa hai đoạn thì lấy đoạn phía dưới, không có thì lấy đoạn
 * phía trên gần nhất.
 */
function anchorSegmentId(
  main: HTMLElement,
  candidates: Iterable<HTMLElement>,
): string | null {
  const viewport = main.getBoundingClientRect();
  const anchorY = viewport.top + viewport.height * RULER_ANCHOR_RATIO;
  let containing: string | null = null;
  let below: { id: string; top: number } | null = null;
  let above: { id: string; top: number } | null = null;
  for (const element of candidates) {
    const rect = element.getBoundingClientRect();
    if (rect.bottom <= viewport.top || rect.top >= viewport.bottom) continue;
    const id = element.dataset.segmentId;
    if (!id) continue;
    if (rect.top <= anchorY && rect.bottom >= anchorY) {
      if (containing === null) containing = id;
      continue;
    }
    if (rect.top > anchorY) {
      if (!below || rect.top < below.top) below = { id, top: rect.top };
    } else if (!above || rect.top > above.top) {
      above = { id, top: rect.top };
    }
  }
  return containing ?? below?.id ?? above?.id ?? null;
}

// Phiên đọc theo đoạn: nối tín hiệu với DOM của trang đọc. Đoạn hiện tại là
// đoạn nằm tại đường neo đọc; chuyển đoạn phải ổn định `confirmMs` mới xác
// nhận để lần cuộn nhanh qua ranh giới không bị đếm.
export function useReadingSession({
  doc,
  blocks,
  mainRef,
  active,
  paused,
  userId,
  authPending = false,
  storage,
  confirmMs = SEGMENT_CONFIRM_MS,
  now,
}: UseReadingSessionParams): ReadingSessionApi {
  const [session, setSession] = useState<ReadingSession | null>(null);
  const [version, setVersion] = useState<string | null>(null);
  const [currentSegmentId, setCurrentSegmentId] = useState<string | null>(null);
  // Mặc định giữ nguyên identity giữa các render để effect không khởi lại.
  const [fallbackStorage] = useState(defaultStorage);
  const [fallbackNow] = useState(() => () => performance.now());
  const resolvedStorage = storage ?? fallbackStorage;
  const resolvedNow = now ?? fallbackNow;
  const segmentIds = useMemo(() => observableSegmentIds(blocks), [blocks]);

  const sessionRef = useRef<ReadingSession | null>(null);
  const currentRef = useRef<string | null>(null);
  const trackerRef = useRef<RevisitTracker>(emptyRevisitTracker());
  const tickRef = useRef<{ segmentId: string; startedAt: number } | null>(null);
  const pendingRef = useRef<{ candidate: string; timer: number } | null>(null);
  const suppressRef = useRef<{ pending: boolean; timer: number | null }>({ pending: false, timer: null });
  const candidatesRef = useRef<Set<HTMLElement>>(new Set());
  const ioAvailableRef = useRef(false);
  const activeRef = useRef(active);
  const pausedRef = useRef(paused);
  const visibleRef = useRef(true);

  useEffect(() => {
    activeRef.current = active;
    pausedRef.current = paused;
  }, [active, paused]);

  const applySession = useCallback((next: ReadingSession | null) => {
    sessionRef.current = next;
    setSession(next);
  }, []);

  const persist = useCallback(() => {
    const current = sessionRef.current;
    if (!current) return;
    persistSession(resolvedStorage, current, { documentId: current.documentId, userId });
  }, [resolvedStorage, userId]);

  const clearPending = useCallback(() => {
    if (pendingRef.current) {
      window.clearTimeout(pendingRef.current.timer);
      pendingRef.current = null;
    }
  }, []);

  const clearSuppress = useCallback(() => {
    if (suppressRef.current.timer) window.clearTimeout(suppressRef.current.timer);
    suppressRef.current = { pending: false, timer: null };
  }, []);

  // --- Vòng đời phiên: mở/đổi/xoá tài liệu, đổi người dùng -------------------

  useEffect(() => {
    const candidates = candidatesRef.current;
    const documentId = doc?.id;
    if (!documentId) {
      clearSessionStorage(resolvedStorage);
      return;
    }
    // Chưa biết người dùng (đang chờ /auth/me): chưa tạo phiên để không
    // ghi đè bản đã lưu của người dùng trước đó.
    if (authPending) return;
    let cancelled = false;
    void (async () => {
      // contentVersion lấy từ thứ tự, mã và nội dung các block nguồn, tính
      // lại khi nguồn thay đổi (ngoài đường xử lý cuộn).
      const computed = await contentVersion(blocks);
      if (cancelled) return;
      let next = createSession(documentId, computed);
      // Mở lại trang trong cùng tab: khôi phục phiên khi khóa tài liệu khớp.
      const envelope = loadSessionEnvelope(resolvedStorage);
      if (envelope && envelope.userId === userId) {
        const restored = sanitizeSession(envelope.session, {
          documentId,
          contentVersion: computed,
          segmentIds: observableSegmentIds(blocks),
        });
        if (restored) next = restored;
      }
      setVersion(computed);
      applySession(next);
      persistSession(resolvedStorage, next, { documentId, userId });
    })();
    return () => {
      // Rời tài liệu này (đổi tài liệu, đổi người dùng, unmount): đặt lại phiên.
      cancelled = true;
      const tick = tickRef.current;
      const current = sessionRef.current;
      if (tick && current) {
        const updated = addVisibleMs(current, tick.segmentId, resolvedNow() - tick.startedAt);
        persistSession(resolvedStorage, updated, { documentId, userId });
      }
      setVersion(null);
      currentRef.current = null;
      setCurrentSegmentId(null);
      trackerRef.current = emptyRevisitTracker();
      tickRef.current = null;
      clearPending();
      clearSuppress();
      candidates.clear();
      applySession(null);
    };
  }, [doc?.id, blocks, userId, authPending, resolvedStorage, resolvedNow, applySession, clearPending, clearSuppress]);

  // --- Thời gian nhìn và xác nhận chuyển đoạn -------------------------------

  const flushTick = useCallback(() => {
    const tick = tickRef.current;
    tickRef.current = null;
    if (!tick || !sessionRef.current) return;
    applySession(addVisibleMs(sessionRef.current, tick.segmentId, resolvedNow() - tick.startedAt));
  }, [applySession, resolvedNow]);

  const startTick = useCallback(() => {
    if (!activeRef.current || pausedRef.current || !visibleRef.current || !currentRef.current) {
      tickRef.current = null;
      return;
    }
    tickRef.current = { segmentId: currentRef.current, startedAt: resolvedNow() };
  }, [resolvedNow]);

  const settleCurrent = useCallback(
    (segmentId: string, options: { userInitiated: boolean }) => {
      flushTick();
      if (!activeRef.current || pausedRef.current || !visibleRef.current) return;
      if (sessionRef.current) applySession(recordVisit(sessionRef.current, segmentId));
      if (options.userInitiated) {
        const result = trackUserSegment(trackerRef.current, segmentId);
        trackerRef.current = result.tracker;
        if (result.revisit && sessionRef.current) {
          applySession(
            recordRevisit(
              sessionRef.current,
              result.revisit.segmentId,
              result.revisit.fromSegmentId,
            ),
          );
        }
      } else {
        trackerRef.current = resetRevisitTracker(segmentId);
      }
      currentRef.current = segmentId;
      setCurrentSegmentId(segmentId);
      startTick();
      persist();
    },
    [applySession, flushTick, persist, startTick],
  );

  const computeAnchor = useCallback((): string | null => {
    const main = mainRef.current;
    if (!main || !sessionRef.current) return null;
    const candidates = ioAvailableRef.current
      ? candidatesRef.current
      : observableElements(main);
    return anchorSegmentId(main, candidates);
  }, [mainRef]);

  const scheduleConfirmRef = useRef<(candidate: string) => void>(() => undefined);

  const recomputeAnchor = useCallback(() => {
    if (!sessionRef.current || !activeRef.current || pausedRef.current || !visibleRef.current) return;
    const segmentId = computeAnchor();
    if (segmentId === currentRef.current) {
      clearPending();
      if (!tickRef.current) startTick();
      return;
    }
    if (pendingRef.current?.candidate === segmentId) return;
    if (!segmentId) {
      clearPending();
      flushTick();
      return;
    }
    // Đường neo đã rời đoạn hiện tại: chốt thời gian nhìn, chờ xác nhận.
    flushTick();
    tickRef.current = null;
    scheduleConfirmRef.current(segmentId);
  }, [clearPending, computeAnchor, flushTick, startTick]);

  const scheduleConfirm = useCallback(
    (candidate: string) => {
      clearPending();
      const timer = window.setTimeout(() => {
        pendingRef.current = null;
        if (!activeRef.current || pausedRef.current || !visibleRef.current) return;
        const settled = computeAnchor();
        if (!settled) return;
        if (settled === currentRef.current) {
          // Cuộn về đoạn cũ trước ngưỡng: tiếp tục đo như chưa rời.
          startTick();
          return;
        }
        if (settled === candidate) {
          settleCurrent(settled, { userInitiated: currentRef.current !== null && !suppressRef.current.pending });
          return;
        }
        // Đoạn khác đã tới đường neo trước khi ứng viên này ổn định:
        // đếm lại ngưỡng cho ứng viên mới.
        scheduleConfirmRef.current(settled);
      }, confirmMs);
      pendingRef.current = { candidate, timer };
    },
    [clearPending, computeAnchor, confirmMs, settleCurrent, startTick],
  );

  useEffect(() => {
    scheduleConfirmRef.current = scheduleConfirm;
  }, [scheduleConfirm]);

  // Tạm dừng/khôi phục đo theo trạng thái hiển thị và pha.
  useEffect(() => {
    if (!sessionRef.current) return;
    let timer = 0;
    if (active && !paused) {
      currentRef.current = null;
      trackerRef.current = emptyRevisitTracker();
      // Tính lại đoạn tại đường neo sau khi bật lại đo, trì qua tác vụ định
      // thời để không cập nhật trạng thái đồng bộ trong effect.
      timer = window.setTimeout(() => recomputeAnchor(), 0);
    } else {
      // Chốt bộ đếm thời gian nhìn tại thời điểm tạm dừng.
      flushTick();
      persist();
      clearPending();
    }
    return () => window.clearTimeout(timer);
  }, [active, paused, session?.sessionId, flushTick, persist, startTick, recomputeAnchor, clearPending]);

  // Ẩn tab chốt bộ đếm, hiện lại thì đo tiếp.
  useEffect(() => {
    const onVisibility = () => {
      visibleRef.current = document.visibilityState !== 'hidden';
      if (document.visibilityState === 'hidden') {
        flushTick();
        clearPending();
        persist();
      } else if (activeRef.current && !pausedRef.current) {
        currentRef.current = null;
        trackerRef.current = emptyRevisitTracker();
        recomputeAnchor();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    visibleRef.current = document.visibilityState !== 'hidden';
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [clearPending, flushTick, persist, recomputeAnchor]);

  // --- Quan sát cuộn và đoạn tại đường neo ----------------------------------

  useEffect(() => {
    const main = mainRef.current;
    if (!main || !sessionRef.current || !active) return;
    const candidates = candidatesRef.current;
    let frame = 0;
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(() => { frame = 0; recomputeAnchor(); });
    };
    main.addEventListener('scroll', onScroll);
    const onUserInput = () => clearSuppress();
    main.addEventListener('wheel', onUserInput, { passive: true });
    main.addEventListener('touchstart', onUserInput, { passive: true });
    main.addEventListener('pointerdown', onUserInput);
    main.addEventListener('keydown', onUserInput);
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) candidates.add(entry.target as HTMLElement);
            else candidates.delete(entry.target as HTMLElement);
          }
          recomputeAnchor();
        },
        { root: main, rootMargin: '120px 0px 120px 0px' },
      );
      for (const element of observableElements(main)) observer.observe(element);
      ioAvailableRef.current = true;
    }
    recomputeAnchor();
    return () => {
      window.cancelAnimationFrame(frame);
      main.removeEventListener('scroll', onScroll);
      main.removeEventListener('wheel', onUserInput);
      main.removeEventListener('touchstart', onUserInput);
      main.removeEventListener('pointerdown', onUserInput);
      main.removeEventListener('keydown', onUserInput);
      observer?.disconnect();
      ioAvailableRef.current = false;
      candidates.clear();
    };
    // session?.sessionId/doc?.id trong deps: khởi lại khi đổi phiên hoặc tài
    // liệu, không khởi lại khi tín hiệu của phiên đổi.
  }, [active, session?.sessionId, doc?.id, recomputeAnchor, mainRef, clearSuppress]);

  // --- Ghi tín hiệu ------------------------------------------------------------

  const recordGazeLayout = useCallback((layout: GazeLayoutSession, sessionId: string) => {
    const current = sessionRef.current;
    if (!current || current.sessionId !== sessionId) return;
    const [validated] = sanitizeGazeLayouts([layout], new Set(segmentIds));
    if (!validated) return;
    const history = current.gazeLayouts ?? [];
    applySession({ ...current,
      ...(validated.segments ? { gazeQuality: { validatedPointCount: validated.quality.trialCount,
        accuracy: validated.quality.accuracy, usableSampleRatio: validated.quality.usableSampleRatio } } : {}),
      ...(validated.lastConfirmedSegmentId ? { lastConfirmedSegmentId: validated.lastConfirmedSegmentId,
        gazeResumeSource: 'validated' as const } : {}),
      gazeLayouts: [...history.filter((item) =>
      item.layoutVersion !== validated.layoutVersion || item.qualitySessionId !== validated.qualitySessionId), validated] });
    persist();
  }, [applySession, persist, segmentIds]);

  const recordGazeSegment = useCallback((segmentId: string, sessionId: string, source: 'calibrated' | 'validated' = 'validated') => {
    const current = sessionRef.current;
    if (!current || current.sessionId !== sessionId || !activeRef.current || pausedRef.current ||
      !segmentIds.includes(segmentId)) return;
    // Calibrated checkpoints carry no claim of independently validated quality.
    // Aggregate statistics still require a passing layout epoch.
    if (source === 'validated' && !current.gazeLayouts?.some((layout) => layout.quality.passed &&
      layout.lastConfirmedSegmentId === segmentId)) return;
    if (current.lastConfirmedSegmentId === segmentId && current.gazeResumeSource === source) return;
    applySession({ ...current, lastConfirmedSegmentId: segmentId, gazeResumeSource: source });
    persist();
    void logReadingEvent({ event: 'gaze_checkpoint', sessionId: current.sessionId,
      documentId: current.documentId, segmentId, source });
  }, [applySession, persist, segmentIds]);

  const recordResume = useCallback((counter: 'resume_shown' | 'resume_accepted' | 'resume_dismissed') => {
    const current = sessionRef.current;
    if (!current) return;
    applySession({ ...current, resumeCounters: { ...current.resumeCounters,
      [counter]: (current.resumeCounters?.[counter] ?? 0) + 1 } });
    persist();
  }, [applySession, persist]);

  const markSegment = useCallback(
    (segmentId: string, kind: SegmentMarkKind, value: boolean) => {
      if (!sessionRef.current || !segmentIds.includes(segmentId)) return;
      applySession(markSegmentSignal(sessionRef.current, segmentId, kind, value));
      persist();
    },
    [applySession, persist, segmentIds],
  );

  const recordLookup = useCallback(
    (selection: { segmentId: string; start: number; end: number }) => {
      if (!sessionRef.current || !segmentIds.includes(selection.segmentId)) return;
      if (pausedRef.current || !activeRef.current) return;
      const block = blocks.find((item) => item.id === selection.segmentId);
      if (!block || !Number.isInteger(selection.start) || !Number.isInteger(selection.end) ||
        selection.start < 0 || selection.end > block.text.length || selection.end <= selection.start) return;
      applySession(
        recordLookupSignal(sessionRef.current, selection.segmentId, selection.start, selection.end),
      );
      persist();
    },
    [applySession, persist, segmentIds, blocks],
  );

  const finishLookup = useCallback((selection: { segmentId: string; start: number; end: number }, received: boolean, sessionId: string) => {
    const current = sessionRef.current;
    if (!current || current.sessionId !== sessionId) return;
    applySession(recordLookupSignal(current, selection.segmentId, selection.start, selection.end, received ? 'received' : 'failed'));
    persist();
  }, [applySession, persist]);

  const recordFullListen = useCallback(() => {
    const current = sessionRef.current;
    if (!current || pausedRef.current) return;
    applySession({ ...current, fullListenCount: (current.fullListenCount ?? 0) + 1 });
    persist();
  }, [applySession, persist]);

  const recordSelectionListen = useCallback(
    (segmentId: string) => {
      if (!sessionRef.current || !segmentIds.includes(segmentId)) return;
      if (pausedRef.current || !activeRef.current) return;
      applySession(recordSelectionListenSignal(sessionRef.current, segmentId));
      persist();
    },
    [applySession, persist, segmentIds],
  );

  const suppressTransition = useCallback((cause: NavigationCause = 'summary') => {
    const current = sessionRef.current;
    if (current) {
      applySession({ ...current, navigationCounts: { ...current.navigationCounts,
        [cause]: (current.navigationCounts?.[cause] ?? 0) + 1 } });
      persist();
    }
    trackerRef.current = resetRevisitTracker(currentRef.current);
    suppressRef.current.pending = true;
    if (suppressRef.current.timer) window.clearTimeout(suppressRef.current.timer);
    // An toàn: cờ tự tắt sau 3 giây nếu không có chuyển đoạn nào diễn ra.
    suppressRef.current.timer = window.setTimeout(() => {
      suppressRef.current.pending = false;
      suppressRef.current.timer = null;
    }, 3000);
  }, [applySession, persist]);

  const reanchor = useCallback(() => {
    clearPending();
    const main = mainRef.current;
    if (!main || !sessionRef.current) return;
    const candidates = ioAvailableRef.current
      ? candidatesRef.current
      : observableElements(main);
    const segmentId = anchorSegmentId(main, candidates);
    flushTick();
    currentRef.current = null;
    trackerRef.current = emptyRevisitTracker();
    if (segmentId && activeRef.current && !pausedRef.current && visibleRef.current) scheduleConfirmRef.current(segmentId);
    persist();
  }, [clearPending, flushTick, mainRef, persist]);

  useEffect(() => {
    const main = mainRef.current;
    if (!main || typeof ResizeObserver === 'undefined' || !active) return;
    const observer = new ResizeObserver(() => reanchor());
    observer.observe(main);
    const body = main.querySelector('.reading-body');
    if (body) observer.observe(body);
    return () => observer.disconnect();
  }, [active, session?.sessionId, mainRef, reanchor]);

  return {
    session,
    contentVersion: version,
    currentSegmentId,
    segmentIds,
    markSegment,
    recordLookup,
    finishLookup,
    recordFullListen,
    recordSelectionListen,
    suppressTransition,
    reanchor,
    recordGazeLayout,
    recordGazeSegment,
    recordResume,
  };
}
