import type { ReadingBlock } from './document';
import { sanitizeGazeLayouts, type GazeLayoutSession } from './gaze-session';

/**
 * Quy tắc phiên đọc theo đoạn (mốc 1): kiểu dữ liệu, tín hiệu, máy trạng thái
 * quay lại và lưu/khôi phục bản tổng hợp. Thuần logic, không JSX, không DOM.
 */

export const READING_SESSION_STORAGE_KEY = 'lexiease:reading-review:session:v1';

/** Ngưỡng thử nghiệm: đoạn mới phải ổn định tại đường neo bao lâu trước khi xác nhận chuyển đoạn. */
export const SEGMENT_CONFIRM_MS = 600;

/** Giữ tối đa 10 vùng tra phân biệt trong một đoạn. */
export const MAX_LOOKUP_RANGES_PER_SEGMENT = 10;

export type SegmentMarkKind = 'hardToRead' | 'highlight';
export type NavigationCause = 'toc' | 'summary' | 'review-source' | 'tts' | 'restore' | 'layout';

export interface SegmentSignals {
  visitCount?: number;
  visibleMs: number;
  userRevisitCount: number;
  lastRevisitFrom?: string;
  lookupRanges: Array<{ start: number; end: number }>;
  lookupResults?: Array<{ start: number; end: number; status: 'requested' | 'received' | 'failed' }>;
  userMarkedHardToRead: boolean;
  hasHighlight: boolean;
  selectionListenCount: number;
  gaze?: { observedMs: number; revisitCount: number };
}

export interface ReadingSession {
  schemaVersion: 1;
  sessionId: string;
  documentId: string;
  contentVersion: string;
  segments: Record<string, SegmentSignals>;
  fullListenCount?: number;
  navigationCounts?: Partial<Record<NavigationCause, number>>;
  gazeQuality?: { validatedPointCount: number; accuracy: number; usableSampleRatio: number };
  gazeLayouts?: GazeLayoutSession[];
  lastConfirmedSegmentId?: string;
  gazeResumeSource?: 'calibrated' | 'validated';
  resumeCounters?: Partial<Record<'resume_shown' | 'resume_accepted' | 'resume_dismissed', number>>;
}

export type ReadingSessionPhase = 'reading' | 'review';

// --- Đoạn quan sát ---------------------------------------------------------

export const OBSERVABLE_BLOCK_TYPES: ReadonlyArray<ReadingBlock['type']> = [
  'paragraph',
  'listItem',
  'quote',
];

/** Block đủ điều kiện làm đoạn quan sát: có chữ và là paragraph/listItem/quote. */
export function isObservableBlock(block: ReadingBlock): boolean {
  return (
    OBSERVABLE_BLOCK_TYPES.includes(block.type) && block.text.trim().length > 0
  );
}

/** Danh sách segmentId quan sát được, theo thứ tự nguồn. */
export function observableSegmentIds(blocks: ReadingBlock[]): string[] {
  return blocks.filter(isObservableBlock).map((block) => block.id);
}

export function segmentIndexOf(segmentIds: string[], segmentId: string | null): number | null {
  if (!segmentId) return null;
  const index = segmentIds.indexOf(segmentId);
  return index >= 0 ? index : null;
}

// --- Tín hiệu theo đoạn ----------------------------------------------------

export function emptySignals(): SegmentSignals {
  return {
    visibleMs: 0,
    visitCount: 0,
    userRevisitCount: 0,
    lookupRanges: [],
    userMarkedHardToRead: false,
    hasHighlight: false,
    selectionListenCount: 0,
  };
}

function signalsOf(session: ReadingSession, segmentId: string): SegmentSignals {
  return session.segments[segmentId] ?? emptySignals();
}

function withSignals(
  session: ReadingSession,
  segmentId: string,
  signals: SegmentSignals,
): ReadingSession {
  return { ...session, segments: { ...session.segments, [segmentId]: signals } };
}

/**
 * Gộp một vùng tra vào danh sách: chuẩn hóa theo khoảng UTF-16, gộp các vùng
 * chồng nhau, giữ tối đa `MAX_LOOKUP_RANGES_PER_SEGMENT` vùng phân biệt.
 * `added` cho biết có vùng phân biệt mới hay không.
 */
export function mergeLookupRange(
  ranges: Array<{ start: number; end: number }>,
  start: number,
  end: number,
): { ranges: Array<{ start: number; end: number }>; added: boolean } {
  const from = Math.floor(start);
  const to = Math.ceil(end);
  if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to <= from) {
    return { ranges, added: false };
  }
  const overlapping = ranges.filter((range) => range.start < to && range.end > from);
  if (overlapping.length > 0) {
    const merged = {
      start: Math.min(from, ...overlapping.map((range) => range.start)),
      end: Math.max(to, ...overlapping.map((range) => range.end)),
    };
    return {
      ranges: [
        ...ranges.filter((range) => !(range.start < to && range.end > from)),
        merged,
      ].sort((a, b) => a.start - b.start),
      added: false,
    };
  }
  if (ranges.length >= MAX_LOOKUP_RANGES_PER_SEGMENT) {
    return { ranges, added: false };
  }
  return {
    ranges: [...ranges, { start: from, end: to }].sort((a, b) => a.start - b.start),
    added: true,
  };
}

/** Số vùng tra phân biệt sau khi đã gộp vùng chồng nhau. */
export function distinctLookupCount(signals: SegmentSignals): number {
  return signals.lookupRanges.length;
}

export function markSegment(
  session: ReadingSession,
  segmentId: string,
  kind: SegmentMarkKind,
  value: boolean,
): ReadingSession {
  const signals = signalsOf(session, segmentId);
  const next: SegmentSignals =
    kind === 'hardToRead'
      ? { ...signals, userMarkedHardToRead: value }
      : { ...signals, hasHighlight: value };
  return withSignals(session, segmentId, next);
}

/** Ghi một lần bấm Giải nghĩa ở đoạn, kể cả khi API trả lỗi. */
export function recordLookup(
  session: ReadingSession,
  segmentId: string,
  start: number,
  end: number,
  status: 'requested' | 'received' | 'failed' = 'requested',
): ReadingSession {
  const signals = signalsOf(session, segmentId);
  const { ranges } = mergeLookupRange(signals.lookupRanges, start, end);
  const lookupResults = ranges.map((range) => ({
    ...range,
    status: range.start <= start && range.end >= end
      ? status
      : signals.lookupResults?.find((item) => item.start >= range.start && item.end <= range.end)?.status ?? 'requested' as const,
  }));
  return withSignals(session, segmentId, { ...signals, lookupRanges: ranges, lookupResults });
}

export function recordVisit(session: ReadingSession, segmentId: string): ReadingSession {
  const signals = signalsOf(session, segmentId);
  return withSignals(session, segmentId, { ...signals, visitCount: (signals.visitCount ?? 0) + 1 });
}

/** Ghi một lượt tự quay lại đoạn từ một đoạn khác. */
export function recordRevisit(
  session: ReadingSession,
  segmentId: string,
  fromSegmentId: string,
): ReadingSession {
  const signals = signalsOf(session, segmentId);
  return withSignals(session, segmentId, {
    ...signals,
    userRevisitCount: signals.userRevisitCount + 1,
    lastRevisitFrom: fromSegmentId,
  });
}

export function addVisibleMs(
  session: ReadingSession,
  segmentId: string,
  ms: number,
): ReadingSession {
  if (!Number.isFinite(ms) || ms <= 0) return session;
  const signals = signalsOf(session, segmentId);
  return withSignals(session, segmentId, {
    ...signals,
    visibleMs: signals.visibleMs + Math.max(0, Math.round(ms)),
  });
}

/** Ghi một lần phát vùng chọn theo segmentId khi lệnh phát được chấp nhận. */
export function recordSelectionListen(
  session: ReadingSession,
  segmentId: string,
): ReadingSession {
  const signals = signalsOf(session, segmentId);
  return withSignals(session, segmentId, {
    ...signals,
    selectionListenCount: signals.selectionListenCount + 1,
  });
}

/** Phiên đã có tín hiệu chưa (dùng khi quyết định có khôi phục bản lưu hay không). */
export function sessionHasSignals(session: ReadingSession): boolean {
  return Object.values(session.segments).some(
    (signals) =>
      signals.userMarkedHardToRead ||
      signals.hasHighlight ||
      signals.lookupRanges.length > 0 ||
      signals.userRevisitCount > 0 ||
      signals.selectionListenCount > 0 ||
      signals.visibleMs > 0,
  );
}

// --- Máy trạng thái lượt tự quay lại ---------------------------------------

export interface RevisitTracker {
  /** Hai đoạn xác nhận gần nhất do người dùng chủ động đi tới. */
  path: string[];
  visited?: string[];
}

export function emptyRevisitTracker(): RevisitTracker {
  return { path: [] };
}

/**
 * Ghi một lần chuyển đoạn đã xác nhận do người dùng chủ động.
 * Phát hiện mẫu A → B → A: tính một lượt quay lại của A (từ B).
 */
export function trackUserSegment(
  tracker: RevisitTracker,
  segmentId: string,
): { tracker: RevisitTracker; revisit: { segmentId: string; fromSegmentId: string } | null } {
  const path = tracker.path;
  const last = path[path.length - 1];
  if (last === segmentId) return { tracker, revisit: null };
  const visited = tracker.visited ?? path;
  const revisit =
    visited.includes(segmentId)
      ? { segmentId, fromSegmentId: last as string }
      : null;
  return {
    tracker: { path: [...path, segmentId].slice(-2), visited: [...new Set([...visited, segmentId])] },
    revisit,
  };
}

/**
 * Đặt lại chuỗi sau cuộn do app (tóm tắt, câu hỏi về nguồn), đổi phông/độ rộng
 * hoặc khi bắt đầu phiên: lần quay lại kế tiếp phải là hành trình tự chủ trọn vẹn.
 */
export function resetRevisitTracker(segmentId: string | null): RevisitTracker {
  return { path: segmentId ? [segmentId] : [] };
}

// --- Lưu/khôi phục ----------------------------------------------------------

export interface SessionStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Phong bì lưu trong một khóa: bản tổng hợp phiên + tiến độ lượt ôn. */
export interface ReadingSessionEnvelope {
  schemaVersion: 1;
  userId: string | number | null;
  session: ReadingSession;
  /** Tiến độ lượt ôn, kiểu do `lib/reading-review.ts` quản lý. */
  review?: unknown;
  questionBank?: unknown;
  questionConsent?: { readingCompletedAt: number; acceptedAt?: number; promptVersion: 'reading_questions_v2' };
}

const isFiniteNonNegative = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

const isFiniteIndex = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

function sanitizeLookupRanges(raw: unknown): Array<{ start: number; end: number }> {
  if (!Array.isArray(raw)) return [];
  const ranges: Array<{ start: number; end: number }> = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const { start, end } = item as Record<string, unknown>;
    if (!isFiniteIndex(start) || !isFiniteIndex(end) || end <= start) continue;
    const merged = mergeLookupRange(ranges, start, end);
    ranges.length = 0;
    ranges.push(...merged.ranges);
  }
  return ranges.slice(0, MAX_LOOKUP_RANGES_PER_SEGMENT);
}

function sanitizeSignals(raw: unknown): SegmentSignals | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const signals: SegmentSignals = {
    visibleMs: isFiniteNonNegative(record.visibleMs) ? record.visibleMs : 0,
    visitCount: isFiniteIndex(record.visitCount) ? record.visitCount : 0,
    userRevisitCount: isFiniteIndex(record.userRevisitCount) ? record.userRevisitCount : 0,
    lookupRanges: sanitizeLookupRanges(record.lookupRanges),
    userMarkedHardToRead: record.userMarkedHardToRead === true,
    hasHighlight: record.hasHighlight === true,
    selectionListenCount: isFiniteIndex(record.selectionListenCount)
      ? record.selectionListenCount
      : 0,
  };
  if (Array.isArray(record.lookupResults)) {
    signals.lookupResults = record.lookupResults.filter((item): item is NonNullable<SegmentSignals['lookupResults']>[number] =>
      !!item && isFiniteIndex(item.start) && isFiniteIndex(item.end) && item.end > item.start &&
      ['requested', 'received', 'failed'].includes(item.status)).slice(0, MAX_LOOKUP_RANGES_PER_SEGMENT);
  }
  if (typeof record.lastRevisitFrom === 'string' && record.lastRevisitFrom) {
    signals.lastRevisitFrom = record.lastRevisitFrom;
  }
  const gaze = record.gaze;
  if (gaze && typeof gaze === 'object') {
    const gazeRecord = gaze as Record<string, unknown>;
    const observedMs = isFiniteNonNegative(gazeRecord.observedMs) ? gazeRecord.observedMs : 0;
    const revisitCount = isFiniteIndex(gazeRecord.revisitCount) ? gazeRecord.revisitCount : 0;
    if (observedMs > 0 || revisitCount > 0) signals.gaze = { observedMs, revisitCount };
  }
  return signals;
}

export function sanitizeSession(
  raw: unknown,
  options: {
    documentId: string;
    contentVersion: string;
    segmentIds: string[];
  },
): ReadingSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  if (record.schemaVersion !== 1) return null;
  if (record.documentId !== options.documentId) return null;
  if (typeof record.contentVersion !== 'string' || !record.contentVersion) return null;
  if (record.contentVersion !== options.contentVersion) return null;
  if (typeof record.sessionId !== 'string' || !record.sessionId) return null;
  if (!record.segments || typeof record.segments !== 'object') return null;
  const allow = new Set(options.segmentIds);
  const segments: Record<string, SegmentSignals> = {};
  for (const [segmentId, value] of Object.entries(record.segments as Record<string, unknown>)) {
    if (!allow.has(segmentId)) continue;
    const signals = sanitizeSignals(value);
    if (signals) segments[segmentId] = signals;
  }
  const gazeLayouts = sanitizeGazeLayouts(record.gazeLayouts, allow);
  const quality = record.gazeQuality && typeof record.gazeQuality === 'object'
    ? record.gazeQuality as Record<string, unknown> : null;
  const gazeQuality = quality && isFiniteIndex(quality.validatedPointCount) &&
    isFiniteNonNegative(quality.accuracy) && quality.accuracy <= 1 &&
    isFiniteNonNegative(quality.usableSampleRatio) && quality.usableSampleRatio <= 1
    ? { validatedPointCount: quality.validatedPointCount, accuracy: quality.accuracy,
      usableSampleRatio: quality.usableSampleRatio } : undefined;
  return {
    schemaVersion: 1,
    sessionId: record.sessionId,
    documentId: options.documentId,
    contentVersion: options.contentVersion,
    segments,
    ...(gazeLayouts.length ? { gazeLayouts } : {}),
    ...(gazeQuality ? { gazeQuality } : {}),
    ...(typeof record.lastConfirmedSegmentId === 'string' && allow.has(record.lastConfirmedSegmentId)
      ? { lastConfirmedSegmentId: record.lastConfirmedSegmentId } : {}),
    ...(typeof record.lastConfirmedSegmentId === 'string' && allow.has(record.lastConfirmedSegmentId) &&
      (record.gazeResumeSource === 'calibrated' || record.gazeResumeSource === 'validated')
      ? { gazeResumeSource: record.gazeResumeSource } : {}),
    ...(record.resumeCounters && typeof record.resumeCounters === 'object' ? {
      resumeCounters: Object.fromEntries(['resume_shown', 'resume_accepted', 'resume_dismissed'].flatMap((key) => {
        const value = (record.resumeCounters as Record<string, unknown>)[key];
        return isFiniteIndex(value) ? [[key, value]] : [];
      })),
    } : {}),
    fullListenCount: isFiniteIndex(record.fullListenCount) ? record.fullListenCount : 0,
    navigationCounts: Object.fromEntries(
      ['toc', 'summary', 'review-source', 'tts', 'restore', 'layout'].flatMap((cause) => {
        const value = (record.navigationCounts as Record<string, unknown> | undefined)?.[cause];
        return isFiniteIndex(value) ? [[cause, value]] : [];
      }),
    ),
  };
}

/** Đọc phong bì từ storage; trả null khi thiếu, lỗi JSON hoặc sai cấu trúc. */
export function loadSessionEnvelope(storage: SessionStorageLike): ReadingSessionEnvelope | null {
  try {
    const raw = storage.getItem(READING_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ReadingSessionEnvelope;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.schemaVersion !== 1) return null;
    if (!parsed.session || typeof parsed.session !== 'object') return null;
    if (typeof parsed.session.sessionId !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Ghi phong bì; giữ nguyên phần lượt ôn của cùng tài liệu. Trả false khi
 * storage lỗi hoặc hết chỗ — phiên tiếp tục trong bộ nhớ.
 */
export function saveSessionEnvelope(
  storage: SessionStorageLike,
  envelope: ReadingSessionEnvelope,
): boolean {
  try {
    storage.setItem(READING_SESSION_STORAGE_KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export interface PersistSessionOptions {
  documentId: string;
  userId: string | number | null;
  /** Phiên đã khôi phục ở bộ nhớ (nếu có) để đối chiếu khóa tài liệu. */
  previous?: ReadingSessionEnvelope | null;
}

/**
 * Cập nhật phần phiên của phong bì đang lưu, giữ phần lượt ôn khi còn cùng
 * tài liệu; đổi tài liệu thì lượt ôn cũ đi cùng phiên cũ.
 */
export function persistSession(
  storage: SessionStorageLike,
  session: ReadingSession,
  options: PersistSessionOptions,
): void {
  const stored = options.previous ?? loadSessionEnvelope(storage);
  const keepReview = stored?.session.sessionId === session.sessionId && stored.userId === options.userId
    ? stored.review
    : undefined;
  saveSessionEnvelope(storage, {
    schemaVersion: 1,
    userId: options.userId,
    session,
    ...(keepReview !== undefined ? { review: keepReview } : {}),
    ...(stored?.session.sessionId === session.sessionId && stored.userId === options.userId
      ? { questionBank: stored.questionBank, questionConsent: stored.questionConsent } : {}),
  });
}

export function clearSessionStorage(storage: SessionStorageLike): void {
  try {
    storage.removeItem(READING_SESSION_STORAGE_KEY);
  } catch {
    /* storage bị chặn: không có gì để dọn */
  }
}

export function createSessionId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `session-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function createSession(documentId: string, contentVersion: string): ReadingSession {
  return {
    schemaVersion: 1,
    sessionId: createSessionId(),
    documentId,
    contentVersion,
    segments: {},
    fullListenCount: 0,
    navigationCounts: {},
  };
}
