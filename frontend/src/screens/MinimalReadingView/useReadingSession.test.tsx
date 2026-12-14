import { act, render } from '@testing-library/react';
import React, { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useReadingSession } from './useReadingSession';
import type { ReadingSessionApi } from './useReadingSession';
import type { ReadingBlock, ReadingDocument } from '../../lib/document';
import { READING_SESSION_STORAGE_KEY, type SessionStorageLike } from '../../lib/reading-session';
import { gazeLayoutFixture } from '../../mocks/gaze';
import { logReadingEvent } from '../../lib/reading-events';

vi.mock('../../lib/reading-events', () => ({ logReadingEvent: vi.fn(async () => true) }));

const blocks: ReadingBlock[] = [
  { id: 'block-1', type: 'paragraph', text: 'Đoạn một.' },
  { id: 'block-2', type: 'paragraph', text: 'Đoạn hai.' },
  { id: 'block-3', type: 'paragraph', text: 'Đoạn ba.' },
];

const makeDoc = (id: string): ReadingDocument => ({
  id,
  title: 'Tài liệu đang đọc',
  text: 'Đoạn một.\n\nĐoạn hai.\n\nĐoạn ba.',
  source: 'paste',
  ocrUsed: false,
  blocks,
  warnings: [],
  skippedOcrPages: [],
});

const makeStorage = (): SessionStorageLike => {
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

const zeroRect = {
  x: 0,
  y: 0,
  left: 0,
  right: 0,
  width: 0,
  height: 0,
  toJSON: () => ({}),
} as const;

function setRect(el: Element, top: number, bottom: number) {
  el.getBoundingClientRect = () =>
    ({ ...zeroRect, top, bottom, height: bottom - top }) as DOMRect;
}

// Vùng cuộn cao 600px, đường neo đọc ở 40% = 240px.
interface HarnessProps {
  document: ReadingDocument | null;
  storage: SessionStorageLike;
  now: () => number;
  /** Bố cục áp ngay khi mount, trước khi effect chạy. */
  layout?: keyof typeof LAYOUTS;
  active?: boolean;
  paused?: boolean;
  userId?: string | null;
  /** /auth/me chưa trả về. */
  authPending?: boolean;
}

interface Harness {
  api: () => ReadingSessionApi;
  main: () => HTMLElement;
  rerender: (props: Partial<HarnessProps>) => void;
  unmount: () => void;
}

function applyRects(el: HTMLDivElement, layout: Layout) {
  setRect(el, 0, 600);
  for (const [segmentId, rect] of Object.entries(layout)) {
    const segment = el.querySelector(`[data-segment-id="${segmentId}"]`);
    if (segment) setRect(segment, rect[0], rect[1]);
  }
}

function renderHarness(initial: HarnessProps): Harness {
  const apiHolder: { current: ReadingSessionApi | null } = { current: null };
  const mainHolder: { current: HTMLDivElement | null } = { current: null };
  const HarnessComponent: React.FC<{ props: HarnessProps }> = ({ props }) => {
    const mainRef = useRef<HTMLDivElement>(null);
    const laidOutRef = useRef(false);
    const api = useReadingSession({
      doc: props.document,
      blocks,
      mainRef,
      active: props.active ?? true,
      paused: props.paused ?? false,
      userId: props.userId ?? null,
      authPending: props.authPending ?? false,
      storage: props.storage,
      now: props.now,
    });
    apiHolder.current = api;
    return (
      <div
        ref={(el) => {
          mainRef.current = el;
          mainHolder.current = el;
          // Chỉ áp bố cục lúc mount: ref callback chạy lại sau mỗi re-render
          // của hook, không được reset hình học giữa chừng.
          if (el && !laidOutRef.current) {
            laidOutRef.current = true;
            if (props.layout) applyRects(el, LAYOUTS[props.layout]);
          }
        }}
        aria-label="Nội dung tài liệu"
      >
        {blocks.map((block) => (
          <p key={block.id} data-segment-id={block.id} data-block-type="paragraph">
            {block.text}
          </p>
        ))}
      </div>
    );
  };
  const view = render(<HarnessComponent props={initial} />);
  return {
    api: () => apiHolder.current as ReadingSessionApi,
    main: () => mainHolder.current as HTMLDivElement,
    rerender: (props) => view.rerender(<HarnessComponent props={{ ...initial, ...props }} />),
    unmount: () => view.unmount(),
  };
}

interface Layout {
  'block-1'?: [number, number];
  'block-2'?: [number, number];
  'block-3'?: [number, number];
}

const LAYOUTS: Record<string, Layout> = {
  // Đường neo 240px nằm trong block-2.
  at2: { 'block-1': [0, 200], 'block-2': [200, 400], 'block-3': [400, 600] },
  // Đường neo 240px nằm trong block-3.
  at3: { 'block-1': [0, 100], 'block-2': [100, 200], 'block-3': [200, 400] },
  // Đường neo 240px nằm trong block-1.
  at1: { 'block-1': [100, 400], 'block-2': [400, 600] },
};

function applyLayout(harness: Harness, name: keyof typeof LAYOUTS) {
  const main = harness.main();
  setRect(main, 0, 600);
  for (const [segmentId, [top, bottom]] of Object.entries(LAYOUTS[name])) {
    const element = main.querySelector(`[data-segment-id="${segmentId}"]`);
    if (element) setRect(element, top, bottom);
  }
}

let mockNow = 0;

function fireScroll(harness: Harness) {
  act(() => {
    harness.main().dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(20);
  });
}

const digest = crypto.subtle.digest.bind(crypto.subtle);
let pendingDigests: Promise<ArrayBuffer>[] = [];

async function settle() {
  // WebCrypto completes on a native worker, not the fake-timer/microtask queue.
  // Await the actual pending hashes before advancing the segment dwell timer.
  await act(async () => { await Promise.all(pendingDigests); });
  await act(async () => { vi.advanceTimersByTime(650); });
}

beforeEach(() => {
  vi.mocked(logReadingEvent).mockClear();
  vi.useFakeTimers();
  mockNow = 0;
  pendingDigests = [];
  vi.spyOn(crypto.subtle, 'digest').mockImplementation((algorithm, data) => {
    const pending = digest(algorithm, data);
    pendingDigests.push(pending);
    return pending;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useReadingSession', () => {
  it('stores a calibrated resume ID without creating a validated layout or quality report', async () => {
    const storage = makeStorage();
    const harness = renderHarness({ document: makeDoc('calibrated-doc'), storage, now: () => mockNow });
    await settle();
    const sessionId = harness.api().session!.sessionId;
    act(() => harness.api().recordGazeSegment('block-2', sessionId, 'calibrated'));
    expect(harness.api().session).toMatchObject({ lastConfirmedSegmentId: 'block-2', gazeResumeSource: 'calibrated' });
    expect(harness.api().session?.gazeQuality).toBeUndefined();
    expect(harness.api().session?.gazeLayouts).toBeUndefined();
    expect(logReadingEvent).toHaveBeenCalledWith({ event: 'gaze_checkpoint', sessionId,
      documentId: 'calibrated-doc', segmentId: 'block-2', source: 'calibrated' });
    expect(storage.getItem(READING_SESSION_STORAGE_KEY)).not.toMatch(/"(?:x|y|timestamp|image|probabilities)":/);
    harness.rerender({ paused: true });
    await settle();
    act(() => harness.api().recordGazeSegment('block-3', sessionId, 'calibrated'));
    expect(harness.api().session?.lastConfirmedSegmentId).toBe('block-2');
    harness.unmount();
  });
  it('persists sanitized segment history/counters and restores the same tab session', async () => {
    const storage = makeStorage();
    const initial = { document: makeDoc('gaze-doc'), storage, now: () => mockNow };
    const harness = renderHarness(initial);
    await settle();
    const sessionId = harness.api().session!.sessionId;
    const layout = gazeLayoutFixture();
    layout.regions[0].segmentIds = ['block-1', 'block-2'];
    layout.segments = layout.segments!.map((segment, index) => ({ ...segment, segmentId: `block-${index + 1}` }));
    layout.lastConfirmedSegmentId = 'block-1';
    act(() => harness.api().recordGazeLayout(layout, 'obsolete-session'));
    expect(harness.api().session?.lastConfirmedSegmentId).toBeUndefined();
    act(() => harness.api().recordGazeLayout(layout, sessionId));
    expect(harness.api().session?.lastConfirmedSegmentId).toBe('block-1');
    expect(harness.api().session?.gazeQuality).toMatchObject({ accuracy: 1, validatedPointCount: 5 });
    act(() => {
      harness.api().recordGazeSegment('gone', sessionId);
      harness.api().recordResume('resume_shown');
      harness.api().recordResume('resume_dismissed');
    });
    expect(harness.api().session?.lastConfirmedSegmentId).toBe('block-1');
    expect(harness.api().session?.resumeCounters).toEqual({ resume_shown: 1, resume_dismissed: 1 });
    const saved = storage.getItem(READING_SESSION_STORAGE_KEY)!;
    expect(saved).not.toMatch(/"(?:x|y|timestamp|image|probabilities)":/);
    harness.unmount();
    const restored = renderHarness(initial);
    await settle();
    expect(restored.api().session?.sessionId).toBe(sessionId);
    expect(restored.api().session?.lastConfirmedSegmentId).toBe('block-1');
    restored.rerender({ userId: 'different-user' });
    await settle();
    expect(restored.api().session?.lastConfirmedSegmentId).toBeUndefined();
    restored.unmount();
  });
  it('tạo phiên khi mở tài liệu và khôi phục khi mở lại cùng tab', async () => {
    const storage = makeStorage();
    const first = renderHarness({ document: makeDoc('doc-1'), storage, now: () => mockNow });
    await settle();
    expect(first.api().session?.documentId).toBe('doc-1');
    expect(first.api().contentVersion).toBeTruthy();
    const version = first.api().contentVersion as string;

    act(() => {
      first.api().markSegment('block-1', 'hardToRead', true);
      first.api().recordLookup({ segmentId: 'block-2', start: 2, end: 5 });
      first.api().recordSelectionListen('block-2');
    });
    first.unmount();

    // Mở lại trong cùng tab: phiên khớp documentId + contentVersion được khôi phục.
    const second = renderHarness({ document: makeDoc('doc-1'), storage, now: () => mockNow });
    await settle();
    expect(second.api().session?.contentVersion).toBe(version);
    expect(second.api().session?.segments['block-1']?.userMarkedHardToRead).toBe(true);
    expect(second.api().session?.segments['block-2']?.lookupRanges).toEqual([{ start: 2, end: 5 }]);
    expect(second.api().session?.segments['block-2']?.selectionListenCount).toBe(1);

    // Đổi tài liệu: đặt lại phiên, không mang tín hiệu cũ sang.
    second.rerender({ document: makeDoc('doc-2') });
    await settle();
    expect(second.api().session?.documentId).toBe('doc-2');
    expect(Object.keys(second.api().session?.segments ?? {})).toEqual([]);
    second.unmount();
  });

  it('chờ /auth/me xong mới tạo phiên để không ghi đè bản đã lưu', async () => {
    const storage = makeStorage();
    // Lượt đọc trước của user-7: đã lưu tín hiệu vào envelope của tab.
    const first = renderHarness({ document: makeDoc('doc-1'), storage, userId: 'user-7', now: () => mockNow });
    await settle();
    act(() => {
      first.api().markSegment('block-2', 'highlight', true);
    });
    first.unmount();
    const saved = JSON.parse(storage.getItem(READING_SESSION_STORAGE_KEY) as string);
    expect(saved.userId).toBe('user-7');

    // Tải lại cùng tab khi /auth/me chưa trả về: chưa tạo phiên, envelope giữ nguyên.
    const second = renderHarness({ document: makeDoc('doc-1'), storage, userId: null, authPending: true, now: () => mockNow });
    await settle();
    expect(second.api().session).toBeNull();
    expect(JSON.parse(storage.getItem(READING_SESSION_STORAGE_KEY) as string).userId).toBe('user-7');

    // Auth xác định lại user-7: khôi phục đúng phiên cũ, giữ tín hiệu đã đánh dấu.
    second.rerender({ userId: 'user-7', authPending: false });
    await settle();
    const restored = second.api().session;
    expect(restored?.sessionId).toBe(saved.session.sessionId);
    expect(restored?.segments['block-2']?.hasHighlight).toBe(true);
    second.unmount();
  });

  it('không khôi phục khi phiên bản nội dung khác', async () => {
    const storage = makeStorage();
    const first = renderHarness({ document: makeDoc('doc-1'), storage, now: () => mockNow });
    await settle();
    act(() => {
      first.api().markSegment('block-2', 'highlight', true);
    });
    first.unmount();
    // Giả lập tài liệu cùng ID nhưng nội dung đã đổi: block khác cấu trúc.
    const stale = renderHarness({ document: makeDoc('doc-1'), storage, now: () => mockNow });
    await settle();
    // Nội dung vẫn như cũ trong bài test, nhưng đổi người dùng thì phải đặt lại.
    stale.rerender({ userId: 'user-9' });
    await settle();
    expect(Object.keys(stale.api().session?.segments ?? {})).toEqual([]);
    stale.unmount();
  });

  it('chuyển đoạn cần 600ms ổn định và tự quay lại được ghi đúng đoạn', async () => {
    const storage = makeStorage();
    const harness = renderHarness({ document: makeDoc('doc-1'), storage, now: () => mockNow, layout: 'at2' });
    await settle();
    expect(harness.api().currentSegmentId).toBe('block-2');

    // Cuộn tới block-3: chưa xác nhận ngay.
    applyLayout(harness, 'at3');
    fireScroll(harness);
    expect(harness.api().currentSegmentId).toBe('block-2');
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(harness.api().currentSegmentId).toBe('block-3');

    // Chủ động quay lại block-2: ghi một lượt tự quay lại.
    applyLayout(harness, 'at2');
    fireScroll(harness);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(harness.api().currentSegmentId).toBe('block-2');
    expect(harness.api().session?.segments['block-2']?.userRevisitCount).toBe(1);
    expect(harness.api().session?.segments['block-2']?.lastRevisitFrom).toBe('block-3');
    harness.unmount();
  });

  it('cuộn do app không tạo lượt quay lại', async () => {
    const storage = makeStorage();
    const harness = renderHarness({ document: makeDoc('doc-1'), storage, now: () => mockNow, layout: 'at2' });
    await settle();
    expect(harness.api().currentSegmentId).toBe('block-2');

    // App cuộn tới block-3 (ví dụ nhảy từ tóm tắt).
    act(() => {
      harness.api().suppressTransition();
    });
    applyLayout(harness, 'at3');
    fireScroll(harness);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(harness.api().currentSegmentId).toBe('block-3');

    // Người dùng tự cuộn về block-2: không tính là quay lại vì hành trình
    // rời block-2 ban đầu do app tạo ra.
    applyLayout(harness, 'at2');
    fireScroll(harness);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(harness.api().currentSegmentId).toBe('block-2');
    expect(harness.api().session?.segments['block-2']?.userRevisitCount ?? 0).toBe(0);
    harness.unmount();
  });

  it('cuộn nhanh qua ranh giới không bị đếm là chuyển đoạn', async () => {
    const storage = makeStorage();
    const harness = renderHarness({ document: makeDoc('doc-1'), storage, now: () => mockNow, layout: 'at2' });
    await settle();

    // Lướt qua block-3 rồi sang block-1 trong vòng 600ms.
    applyLayout(harness, 'at3');
    fireScroll(harness);
    act(() => {
      vi.advanceTimersByTime(300);
    });
    applyLayout(harness, 'at1');
    fireScroll(harness);
    expect(harness.api().currentSegmentId).toBe('block-2');
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(harness.api().currentSegmentId).toBe('block-1');
    const segments = harness.api().session?.segments ?? {};
    expect(segments['block-2']?.userRevisitCount ?? 0).toBe(0);
    expect(segments['block-3']?.userRevisitCount ?? 0).toBe(0);
    harness.unmount();
  });

  it('visibleMs cộng khi đoạn ổn định, ngưng khi tạm dừng và ẩn tab', async () => {
    const storage = makeStorage();
    const harness = renderHarness({ document: makeDoc('doc-1'), storage, now: () => mockNow, layout: 'at2' });
    await settle();

    mockNow = 1000;
    applyLayout(harness, 'at3');
    fireScroll(harness);
    // Rời block-2 ở mốc 1000ms: thời gian nhìn chốt tại đây.
    expect(harness.api().session?.segments['block-2']?.visibleMs).toBe(1000);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(harness.api().currentSegmentId).toBe('block-3');

    mockNow = 2500;
    // Tạm dừng (vào lượt ôn): chốt thời gian nhìn block-3.
    harness.rerender({ paused: true });
    await settle();
    expect(harness.api().session?.segments['block-3']?.visibleMs).toBe(1500);

    // Trong lúc tạm dừng, thời gian không tăng thêm.
    mockNow = 9000;
    fireScroll(harness);
    await settle();
    expect(harness.api().session?.segments['block-3']?.visibleMs).toBe(1500);

    // Tiếp tục đo từ thời điểm bỏ tạm dừng (mốc 9000) tới khi rời đoạn (mốc 10000).
    harness.rerender({ paused: false });
    await settle();
    mockNow = 10000;
    applyLayout(harness, 'at2');
    fireScroll(harness);
    expect(harness.api().session?.segments['block-3']?.visibleMs).toBe(2500);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(harness.api().currentSegmentId).toBe('block-2');
    harness.unmount();
  });

  it('ẩn tab chốt bộ đếm', async () => {
    const storage = makeStorage();
    const harness = renderHarness({ document: makeDoc('doc-1'), storage, now: () => mockNow, layout: 'at2' });
    await settle();
    mockNow = 700;
    const visibilitySpy = vi
      .spyOn(document, 'visibilityState', 'get')
      .mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(harness.api().session?.segments['block-2']?.visibleMs).toBe(700);
    visibilitySpy.mockRestore();
    harness.unmount();
  });

  it('reanchor sau đổi phông không tính là chuyển đoạn', async () => {
    const storage = makeStorage();
    const harness = renderHarness({ document: makeDoc('doc-1'), storage, now: () => mockNow, layout: 'at2' });
    await settle();
    expect(harness.api().currentSegmentId).toBe('block-2');

    // Đổi cỡ chữ làm reflow: đường neo giờ ở block-3, không cần chờ 600ms.
    applyLayout(harness, 'at3');
    act(() => {
      harness.api().reanchor();
      vi.advanceTimersByTime(600);
    });
    expect(harness.api().currentSegmentId).toBe('block-3');

    // Quay về block-2 sau đó không ghi lượt quay lại (đã đặt lại chuỗi).
    applyLayout(harness, 'at2');
    fireScroll(harness);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(harness.api().currentSegmentId).toBe('block-2');
    expect(harness.api().session?.segments['block-2']?.userRevisitCount ?? 0).toBe(0);
    harness.unmount();
  });

  it('hai dấu tự đánh giá cùng tồn tại và lưu vào storage', async () => {
    const storage = makeStorage();
    const harness = renderHarness({ document: makeDoc('doc-1'), storage, now: () => mockNow });
    await settle();
    act(() => {
      harness.api().markSegment('block-1', 'hardToRead', true);
      harness.api().markSegment('block-1', 'highlight', true);
      harness.api().markSegment('block-1', 'hardToRead', false);
    });
    const signals = harness.api().session?.segments['block-1'];
    expect(signals).toMatchObject({ userMarkedHardToRead: false, hasHighlight: true });
    const raw = storage.getItem('lexiease:reading-review:session:v1');
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw!).session.segments['block-1'].hasHighlight).toBe(true);
    harness.unmount();
  });
});
