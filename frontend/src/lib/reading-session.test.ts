import { describe, expect, it } from 'vitest';
import {
  MAX_LOOKUP_RANGES_PER_SEGMENT,
  addVisibleMs,
  createSession,
  distinctLookupCount,
  emptySignals,
  loadSessionEnvelope,
  markSegment,
  mergeLookupRange,
  observableSegmentIds,
  persistSession,
  recordLookup,
  recordRevisit,
  recordSelectionListen,
  resetRevisitTracker,
  sanitizeSession,
  saveSessionEnvelope,
  sessionHasSignals,
  trackUserSegment,
  emptyRevisitTracker,
  clearSessionStorage,
  type ReadingSession,
  type SessionStorageLike,
} from './reading-session';
import type { ReadingBlock } from './document';

const blocks = (texts: string[]): ReadingBlock[] =>
  texts.map((text, index) => ({ id: `block-${index + 1}`, type: 'paragraph', text }));

describe('đoạn quan sát', () => {
  it('chỉ nhận paragraph/listItem/quote có chữ', () => {
    const source: ReadingBlock[] = [
      { id: 'h1', type: 'heading', text: 'Tiêu đề' },
      { id: 'p1', type: 'paragraph', text: 'Đoạn một.' },
      { id: 'li1', type: 'listItem', text: 'Một mục.', listKind: 'unordered' },
      { id: 'q1', type: 'quote', text: 'Trích dẫn.' },
      { id: 't1', type: 'table', text: '', rows: [['a']] },
      { id: 'p2', type: 'paragraph', text: '   ' },
    ];
    expect(observableSegmentIds(source)).toEqual(['p1', 'li1', 'q1']);
  });
});

describe('mergeLookupRange', () => {
  it('thêm vùng phân biệt mới', () => {
    const first = mergeLookupRange([], 4, 9);
    expect(first.added).toBe(true);
    expect(first.ranges).toEqual([{ start: 4, end: 9 }]);
    const second = mergeLookupRange(first.ranges, 20, 24);
    expect(second.added).toBe(true);
    expect(second.ranges).toEqual([
      { start: 4, end: 9 },
      { start: 20, end: 24 },
    ]);
  });

  it('bấm lại cùng vùng không thêm', () => {
    let { ranges } = mergeLookupRange([], 4, 9);
    ranges = mergeLookupRange(ranges, 4, 9).ranges;
    expect(ranges).toEqual([{ start: 4, end: 9 }]);
    expect(distinctLookupCount({ ...emptySignals(), lookupRanges: ranges })).toBe(1);
  });

  it('gộp vùng chồng nhau thành một vùng', () => {
    const first = mergeLookupRange([], 10, 20);
    const second = mergeLookupRange(first.ranges, 15, 30);
    expect(second.added).toBe(false);
    expect(second.ranges).toEqual([{ start: 10, end: 30 }]);
  });

  it('vùng chứa lẫn nhau chỉ còn một', () => {
    const first = mergeLookupRange([], 10, 30);
    const second = mergeLookupRange(first.ranges, 12, 18);
    expect(second.ranges).toEqual([{ start: 10, end: 30 }]);
  });

  it('giữ tối đa 10 vùng phân biệt', () => {
    let ranges: Array<{ start: number; end: number }> = [];
    for (let index = 0; index < 15; index += 1) {
      ranges = mergeLookupRange(ranges, index * 10, index * 10 + 4).ranges;
    }
    expect(ranges).toHaveLength(MAX_LOOKUP_RANGES_PER_SEGMENT);
    expect(ranges[0]).toEqual({ start: 0, end: 4 });
  });

  it('bỏ khoảng không hợp lệ', () => {
    expect(mergeLookupRange([], 8, 8).added).toBe(false);
    expect(mergeLookupRange([], 9, 3).added).toBe(false);
  });
});

describe('tín hiệu theo đoạn', () => {
  const session = createSession('doc-1', 'version-1');

  it('hai dấu tự đánh giá cùng tồn tại', () => {
    let next = markSegment(session, 'block-1', 'hardToRead', true);
    next = markSegment(next, 'block-1', 'highlight', true);
    next = markSegment(next, 'block-2', 'highlight', true);
    expect(next.segments['block-1']).toMatchObject({
      userMarkedHardToRead: true,
      hasHighlight: true,
    });
    expect(next.segments['block-2']).toMatchObject({
      userMarkedHardToRead: false,
      hasHighlight: true,
    });
    // Bỏ một dấu không làm mất dấu kia.
    const off = markSegment(next, 'block-1', 'hardToRead', false);
    expect(off.segments['block-1'].userMarkedHardToRead).toBe(false);
    expect(off.segments['block-1'].hasHighlight).toBe(true);
  });

  it('ghi lượt tra, lượt quay lại, thời gian và lượt nghe đúng đoạn', () => {
    let next = recordLookup(session, 'block-2', 3, 8);
    next = recordLookup(next, 'block-2', 40, 44);
    next = recordLookup(next, 'block-3', 0, 5);
    next = recordRevisit(next, 'block-2', 'block-4');
    next = addVisibleMs(next, 'block-2', 1200);
    next = recordSelectionListen(next, 'block-2');
    expect(next.segments['block-2']).toEqual({
      visitCount: 0,
      lookupResults: [{ start: 3, end: 8, status: 'requested' }, { start: 40, end: 44, status: 'requested' }],
      visibleMs: 1200,
      userRevisitCount: 1,
      lastRevisitFrom: 'block-4',
      lookupRanges: [
        { start: 3, end: 8 },
        { start: 40, end: 44 },
      ],
      userMarkedHardToRead: false,
      hasHighlight: false,
      selectionListenCount: 1,
    });
    expect(next.segments['block-3'].lookupRanges).toEqual([{ start: 0, end: 5 }]);
  });

  it('sessionHasSignals phân biệt phiên trống và có tín hiệu', () => {
    expect(sessionHasSignals(session)).toBe(false);
    expect(sessionHasRecords(markSegment(session, 'block-1', 'hardToRead', true))).toBe(true);
    function sessionHasRecords(next: ReadingSession) {
      return sessionHasSignals(next);
    }
  });
});

describe('máy trạng thái tự quay lại', () => {
  it('A → B → A tính một lượt quay lại của A từ B', () => {
    let tracker = resetRevisitTracker('a');
    tracker = trackUserSegment(tracker, 'b').tracker;
    const result = trackUserSegment(tracker, 'a');
    expect(result.revisit).toEqual({ segmentId: 'a', fromSegmentId: 'b' });
  });

  it('A → B → C không tính lượt quay lại', () => {
    let tracker = resetRevisitTracker('a');
    tracker = trackUserSegment(tracker, 'b').tracker;
    const result = trackUserSegment(tracker, 'c');
    expect(result.revisit).toBeNull();
  });

  it('cuộn do app đặt lại chuỗi: quay về đoạn cũ ngay không tính lượt quay lại', () => {
    let tracker = resetRevisitTracker('a');
    trackUserSegment(tracker, 'b');
    // App kéo tới d: chuỗi bị cắt, quay về a ngay sau đó không tính
    // (lượt rời a ban đầu do app tạo ra).
    tracker = resetRevisitTracker('d');
    const backToA = trackUserSegment(tracker, 'a');
    expect(backToA.revisit).toBeNull();
    // Từ a, người dùng tự đi a → d: rời d là hành động tự chủ, quay lại d tính.
    const toD = trackUserSegment(backToA.tracker, 'd');
    expect(toD.revisit).toEqual({ segmentId: 'd', fromSegmentId: 'a' });
    const toA = trackUserSegment(toD.tracker, 'a');
    expect(toA.revisit).toEqual({ segmentId: 'a', fromSegmentId: 'd' });
  });

  it('đi qua nhiều đoạn chỉ phát hiện lượt quay lại đúng chỗ', () => {
    let tracker = emptyRevisitTracker();
    const steps = ['a', 'b', 'c', 'b'];
    let revisit = null as null | { segmentId: string; fromSegmentId: string };
    for (const segmentId of steps) {
      const result = trackUserSegment(tracker, segmentId);
      tracker = result.tracker;
      revisit = result.revisit ?? revisit;
    }
    expect(revisit).toEqual({ segmentId: 'b', fromSegmentId: 'c' });
  });
});

describe('lưu và khôi phục', () => {
  const storage = (): SessionStorageLike => {
    const map = new Map<string, string>();
    return {
      getItem: (key) => map.get(key) ?? null,
      setItem: (key, value) => {
        map.set(key, value);
      },
      removeItem: (key) => {
        map.delete(key);
      },
    };
  };

  const sampleBlocks = blocks(['Đoạn một.', 'Đoạn hai.', 'Đoạn ba.']);

  const filledSession = (): ReadingSession => {
    let next = createSession('doc-1', 'v1');
    next = markSegment(next, 'block-1', 'highlight', true);
    next = recordLookup(next, 'block-2', 0, 4);
    next = recordLookup(next, 'block-2', 10, 14);
    next = recordRevisit(next, 'block-2', 'block-3');
    next = addVisibleMs(next, 'block-3', 800);
    next = recordSelectionListen(next, 'block-1');
    return next;
  };

  it('khôi phục đúng phiên khi khóa tài liệu khớp', () => {
    const store = storage();
    const expected = filledSession();
    persistSession(store, expected, { documentId: 'doc-1', userId: 'user-1' });
    const envelope = loadSessionEnvelope(store);
    const restored = sanitizeSession(envelope?.session, {
      documentId: 'doc-1',
      contentVersion: 'v1',
      segmentIds: observableSegmentIds(sampleBlocks),
    });
    expect(restored).toEqual(expected);
  });

  it('từ chối phiên sai documentId hoặc sai contentVersion', () => {
    const store = storage();
    persistSession(store, filledSession(), { documentId: 'doc-1', userId: null });
    const envelope = loadSessionEnvelope(store);
    expect(
      sanitizeSession(envelope?.session, {
        documentId: 'doc-2',
        contentVersion: 'v1',
        segmentIds: observableSegmentIds(sampleBlocks),
      }),
    ).toBeNull();
    expect(
      sanitizeSession(envelope?.session, {
        documentId: 'doc-1',
        contentVersion: 'v2',
        segmentIds: observableSegmentIds(sampleBlocks),
      }),
    ).toBeNull();
  });

  it('chỉ giữ đoạn còn trong tài liệu và làm sạch giá trị hỏng', () => {
    const store = storage();
    const broken = {
      schemaVersion: 1,
      sessionId: 's1',
      documentId: 'doc-1',
      contentVersion: 'v1',
      segments: {
        'block-1': {
          visibleMs: -5,
          userRevisitCount: 2.5,
          lookupRanges: [{ start: 3, end: 3 }, { start: 'x', end: 9 }, { start: 0, end: 6 }],
          userMarkedHardToRead: 'yes',
          hasHighlight: true,
          selectionListenCount: -1,
          lastRevisitFrom: 7,
        },
        'block-gone': { visibleMs: 100 },
        'block-2': null,
      },
    };
    store.setItem('lexiease:reading-review:session:v1', JSON.stringify({
      schemaVersion: 1,
      userId: null,
      session: broken,
    }));
    const restored = sanitizeSession(loadSessionEnvelope(store)?.session, {
      documentId: 'doc-1',
      contentVersion: 'v1',
      segmentIds: observableSegmentIds(sampleBlocks),
    });
    expect(Object.keys(restored?.segments ?? {})).toEqual(['block-1']);
    expect(restored?.segments['block-1']).toEqual({
      visitCount: 0,
      visibleMs: 0,
      userRevisitCount: 0,
      lookupRanges: [{ start: 0, end: 6 }],
      userMarkedHardToRead: false,
      hasHighlight: true,
      selectionListenCount: 0,
    });
  });

  it('lưu giữ phần lượt ôn của cùng tài liệu, bỏ khi đổi tài liệu', () => {
    const store = storage();
    const sessionA = filledSession();
    persistSession(store, sessionA, { documentId: 'doc-1', userId: null });
    const envelope = loadSessionEnvelope(store);
    store.setItem('lexiease:reading-review:session:v1', JSON.stringify({
      ...(envelope as object),
      review: { reviewId: 'r1' },
    }));
    // Cập nhật phiên cùng tài liệu: review còn nguyên.
    persistSession(store, markSegment(sessionA, 'block-1', 'hardToRead', true), {
      documentId: 'doc-1',
      userId: null,
    });
    expect(loadSessionEnvelope(store)?.review).toEqual({ reviewId: 'r1' });
    // Đổi tài liệu: lượt ôn cũ bị bỏ.
    persistSession(store, createSession('doc-2', 'v9'), {
      documentId: 'doc-2',
      userId: null,
    });
    expect(loadSessionEnvelope(store)?.review).toBeUndefined();
    expect(loadSessionEnvelope(store)?.session.documentId).toBe('doc-2');
  });

  it('JSON hỏng hoặc sai cấu trúc trả null, không ném lỗi', () => {
    const store = storage();
    expect(loadSessionEnvelope(store)).toBeNull();
    store.setItem('lexiease:reading-review:session:v1', '{không hợp lệ');
    expect(loadSessionEnvelope(store)).toBeNull();
    store.setItem('lexiease:reading-review:session:v1', JSON.stringify({ schemaVersion: 2 }));
    expect(loadSessionEnvelope(store)).toBeNull();
  });

  it('storage hết chỗ: save trả false, phiên tiếp tục trong bộ nhớ', () => {
    const failing: SessionStorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('QuotaExceededError', 'QuotaExceededError');
      },
      removeItem: () => undefined,
    };
    expect(
      saveSessionEnvelope(failing, {
        schemaVersion: 1,
        userId: null,
        session: createSession('doc-1', 'v1'),
      }),
    ).toBe(false);
    expect(() =>
      persistSession(failing, createSession('doc-1', 'v1'), { documentId: 'doc-1', userId: null }),
    ).not.toThrow();
    clearSessionStorage(failing);
  });
});
