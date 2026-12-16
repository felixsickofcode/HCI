import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useReadingAnchor } from './useReadingAnchor';
import { isRangeHighlighted } from '../../lib/document-highlights';
import { recordLearningEvent } from '../../lib/api';
import { useReaderSpeech } from './useReaderSpeech';
import { buildReaderShellVars } from './reader-theme';
import './reader-layout.css';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { AudioPlayerCapsule, Button, ReadingText } from '../../components/common';
import type { StaticHighlight } from '../../components/common';
import { useAuth, useDocument } from '../../context';
import {
  useDisplaySettings, THEMES, FONT_STACKS, columnChToPx,
} from '../../context/DisplaySettingsProvider';
import { countWords, readingMinutes } from '../../lib/document';
import type { DocumentSource } from '../../lib/document';
import { hasVietnameseVoice, isSpeechSupported } from '../../lib/speech';
import type { ReadingSegment } from '../../lib/speech';
import { FixedReadingRuler, RULER_ANCHOR_RATIO } from './FixedReadingRuler';
import { OriginalDocumentView } from './OriginalDocumentView';
import { SummaryPreviewDialog, SummarySourcesDialog } from './SummaryModals';
import { useWordExplanation } from '../../hooks/useWordExplanation';
import { useSaveSelectedWord } from '../../hooks/useSaveSelectedWord';
import { useDocumentSummary } from '../../hooks/useDocumentSummary';
import type { SummaryItem } from '../../lib/summary';
import { WordExplanationPopover } from '../../components/reading/WordExplanationPopover';
import type { PopoverCloseReason } from '../../components/reading/WordExplanationPopover';
import { ReadingNav } from './components/ReadingNav';
import { SidebarTrigger } from '../../components/layout/SidebarTrigger';
import { ReadingProgressBar } from './components/ReadingProgressBar';
import { ToolRail, type ToolRailItem } from './components/ToolRail';
import { ReadingPanel } from './components/ReadingPanel';
import { AppearancePanel } from './components/AppearancePanel';
import { ReadingAssistPanel } from './components/ReadingAssistPanel';
import { SummaryPanel } from './components/SummaryPanel';
import { SummaryReadingSection } from './components/SummaryReadingSection';
import { TableOfContents } from './components/TableOfContents';
import { ReadingReviewPanel } from './components/ReadingReviewPanel';
import { useReadingSession } from './useReadingSession';
import { useEyeTracking } from './useEyeTracking';
import { EyeTrackingPanel, EyeTrackingOverlay } from './components/EyeTrackingPanel';
import { gazeFlags } from '../../lib/gaze-flags';
import { useResumeReading } from './useResumeReading';
import { ResumeReadingPrompt } from './components/ResumeReadingPrompt';
import { useReadingReview } from './useReadingReview';
import { segmentIndexOf } from '../../lib/reading-session';
import { motionAllowed } from '../../lib/motion-core';
import { logReadingEvent, type ReadingResumeSource } from '../../lib/reading-events';
import { NEW_DOCUMENT_LABEL, NewDocumentDialog } from './components/NewDocumentDialog';
import { ReadingLessonPractice } from './components/ReadingLessonPractice';
import { recordReadingActivity } from '../../lib/reading-activity';
import { readingLibraryHref } from '../../lib/reading-library';

const SOURCE_LABEL: Record<DocumentSource, string> = {
  paste: 'Văn bản dán',
  pdf: 'Tệp PDF',
  image: 'Ảnh chụp',
  word: 'Tệp Word',
};

const overlayQuery = '(max-width: 767px)';
const isOverlay = () => window.matchMedia(overlayQuery).matches;
function subscribeOverlay(listener: () => void) {
  const query = window.matchMedia(overlayQuery);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

type Tab = 'Giao diện' | 'Hỗ trợ đọc' | 'Tóm tắt' | 'Câu hỏi';
type ViewMode = 'original' | 'reading';

const REVIEW_TOOL_KEY = 'review';

const TOOLS: { key: string; tab: Tab; label: string; icon: string }[] = [
  { key: 'view', tab: 'Giao diện', label: 'Giao diện', icon: 'palette' },
  { key: 'support', tab: 'Hỗ trợ đọc', label: 'Hỗ trợ đọc', icon: 'visibility' },
  { key: 'summary', tab: 'Tóm tắt', label: 'Tóm tắt', icon: 'summarize' },
  { key: REVIEW_TOOL_KEY, tab: 'Câu hỏi', label: 'Câu hỏi', icon: 'quiz' },
];

const NEW_DOCUMENT_TOOL: ToolRailItem = {
  key: 'new-document', label: NEW_DOCUMENT_LABEL, icon: 'note_add', opensDialog: true,
};
const RAIL_TOOLS: ToolRailItem[] = [...TOOLS, NEW_DOCUMENT_TOOL];

const NAV_STORAGE_KEY = 'reader-nav-collapsed';

export const MinimalReadingView: React.FC = () => {
  const { search } = useLocation();
  const libraryHref = readingLibraryHref(search);
  const { document: doc, toggleHighlight } = useDocument();
  const { user, logout, isLoading: authLoading } = useAuth();
  const { settings: s, assist, update, updateAssist, reset } = useDisplaySettings();

  // --- Trạng thái vỏ (panel, rail, nav, TOC) -------------------------------
  const [panelOpen, setPanelOpen] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const [newDocumentTrigger, setNewDocumentTrigger] = useState<HTMLButtonElement | null>(null);
  const narrow = useSyncExternalStore(subscribeOverlay, isOverlay);
  const closeRef = useRef<HTMLButtonElement>(null);
  const railRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const lastToolRef = useRef<string>('view');
  const focusAfterToggle = useRef(false);
  const [tab, setTab] = useState<Tab>('Giao diện');
  const [viewSelection, setViewSelection] = useState<{ documentId: string; mode: ViewMode } | null>(null);
  const [navCollapsed, setNavCollapsed] = useState<boolean>(() => {
    if (isOverlay()) return true;
    try {
      const saved = localStorage.getItem(NAV_STORAGE_KEY);
      if (saved !== null) return saved === '1';
    } catch {
      /* localStorage bị chặn: dùng mặc định theo màn hình */
    }
    return window.matchMedia('(max-width: 1023px)').matches;
  });
  const [navWasNarrow, setNavWasNarrow] = useState(narrow);
  if (navWasNarrow !== narrow) {
    setNavWasNarrow(narrow);
    if (narrow) setNavCollapsed(true);
  }

  const theme = THEMES[s.theme];
  const stopPracticeAudio = useRef<(() => void) | null>(null);
  const registerPracticeStop = useCallback((stop: (() => void) | null) => { stopPracticeAudio.current = stop; }, []);
  const [practiceSource, setPracticeSource] = useState<{ documentId: string; blockId: string; phrase: string } | null>(null);
  const practiceSourceId = practiceSource?.documentId === doc?.id ? practiceSource?.blockId : null;
  const hasOriginal = Boolean(doc?.originalFile && (doc.source === 'pdf' || doc.source === 'image'));
  const viewMode = viewSelection && viewSelection.documentId === doc?.id
    ? viewSelection.mode
    : 'reading';
  const showSettingsPanel = viewMode === 'reading' && panelOpen;

  // --- Dữ liệu tài liệu + tra từ + tóm tắt ----------------------------------
  const blocks = useMemo(() => doc?.blocks ?? [], [doc?.blocks]);

  const mainRef = useRef<HTMLDivElement>(null);
  const selectionScroll = useRef<{ top: number; left: number } | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const summaryMenuRef = useRef<HTMLDivElement>(null);

  const { selection: wordSelection, result: wordResult, loading: wordLoading,
    error: wordError, needsLogin: wordNeedsLogin, choose: chooseWord, explain: explainWord, clear: clearWord } = useWordExplanation(doc?.id, blocks);
  const explainTracked = useCallback(async () => {
    const lessonId = doc?.readingLessonId;
    const learnerId = user?.id ?? null;
    const result = await explainWord();
    if (result && lessonId) recordReadingActivity({ lessonId, userId: learnerId, type: 'word_explained', word: result.term });
    return result;
  }, [doc?.readingLessonId, user?.id, explainWord]);
  const wordSave = useSaveSelectedWord(doc, wordSelection, explainTracked);
  const reviewWordRequest = useRef<string | null>(null);
  useEffect(() => {
    if (reviewWordRequest.current && wordSelection?.selectedText === reviewWordRequest.current) {
      reviewWordRequest.current = null;
      void explainTracked();
    }
  }, [wordSelection, explainTracked]);
  const chooseWordAtCurrentScroll = useCallback((selection: Parameters<typeof chooseWord>[0]) => {
    const main = mainRef.current;
    selectionScroll.current = main ? { top: main.scrollTop, left: main.scrollLeft } : null;
    chooseWord(selection);
  }, [chooseWord]);

  // FR-08 Tóm tắt hợp nhất: hỗ trợ cả extractive/llm, độ dài ngắn/vừa/dài,
  // chế độ xem tóm tắt riêng, bookmark/copy/nguồn/xuất, tô sáng câu gốc & Nghe ý chính.
  const summary = useDocumentSummary(doc?.id, blocks, user?.id);
  const [, setSummaryView] = useState(false);
  const [summaryNavigationRevision, setSummaryNavigationRevision] = useState(0);
  const [sourcesItemId, setSourcesItemId] = useState<string | null>(null);
  const [pendingSummarySourceId, setPendingSummarySourceId] = useState<string | null>(null);
  const [openSummaryMenuId, setOpenSummaryMenuId] = useState<string | null>(null);
  const [bookmarkedSummaryIds, setBookmarkedSummaryIds] = useState<string[]>([]);
  const [copiedSummaryId, setCopiedSummaryId] = useState<string | null>(null);
  const [summaryCopyError, setSummaryCopyError] = useState('');
  const [summaryPreviewOpen, setSummaryPreviewOpen] = useState(false);
  const [swappedSummaryLayout, setSwappedSummaryLayout] = useState(false);

  const resetSummaryUi = useCallback(() => {
    setSummaryView(false);
    setSourcesItemId(null);
    setPendingSummarySourceId(null);
    setOpenSummaryMenuId(null);
    setBookmarkedSummaryIds([]);
    setCopiedSummaryId(null);
    setSummaryCopyError('');
    setSummaryPreviewOpen(false);
    setSwappedSummaryLayout(false);
  }, []);

  useEffect(() => resetSummaryUi, [doc?.id, user?.id, resetSummaryUi]);

  const activeSummaryItem = useMemo(
    () => summary.result?.items.find((item) => item.id === summary.activeItemId) ?? null,
    [summary.activeItemId, summary.result],
  );
  const summaryHighlights = useMemo<Record<string, StaticHighlight[]>>(() => {
    if (!activeSummaryItem) return {};
    const map: Record<string, StaticHighlight[]> = {};
    for (const sourceId of activeSummaryItem.sources) {
      map[sourceId] = [{ phrase: activeSummaryItem.text, className: 'reader-summary-sentence' }];
    }
    return map;
  }, [activeSummaryItem]);

  const segments: ReadingSegment[] = useMemo(
    () =>
      blocks
        .filter((block) => block.text.trim().length > 0)
        .map((block) => ({
          id: block.id,
          text: block.text,
          kind: block.type === 'quote' ? 'quote' : 'paragraph',
        })),
    [blocks],
  );
  const segmentOrder = useMemo(() => {
    const order = new Map<string, number>();
    const visibleTextBlocks = blocks.filter((block) => block.text.trim().length > 0);
    let chunkCounter = 0;
    let i = 0;
    while (i < visibleTextBlocks.length) {
      const block = visibleTextBlocks[i];
      if (block.type === 'heading') {
        i += 1;
        continue;
      }
      chunkCounter += 1;
      if (block.type === 'listItem') {
        const listKind = block.listKind ?? 'unordered';
        while (
          i < visibleTextBlocks.length &&
          visibleTextBlocks[i].type === 'listItem' &&
          (visibleTextBlocks[i].listKind ?? 'unordered') === listKind
        ) {
          order.set(visibleTextBlocks[i].id, chunkCounter);
          i += 1;
        }
      } else {
        order.set(block.id, chunkCounter);
        i += 1;
      }
    }
    return order;
  }, [blocks]);

  const mergedSummaryBlocks = useMemo(() => {
    if (!summary.result) return [];
    const groups = summary.result.items.reduce<{ segNum: number | undefined; texts: string[] }[]>(
      (acc, item) => {
        const segNum = segmentOrder.get(item.sources[0]);
        const last = acc[acc.length - 1];
        if (last && last.segNum === segNum) {
          last.texts.push(item.text);
        } else {
          acc.push({ segNum, texts: [item.text] });
        }
        return acc;
      },
      [],
    );
    return groups.map((group, idx) => ({
      id: `merged-summary-${idx + 1}`,
      type: 'paragraph' as const,
      text: group.texts.join(' '),
    }));
  }, [segmentOrder, summary.result]);
  const summaryReadingSegments: ReadingSegment[] = useMemo(
    () => (summary.result?.items ?? []).map((item) => ({
      id: `summary-${item.id}`,
      text: item.text,
      kind: 'paragraph',
    })),
    [summary.result],
  );
  const sourcePreview = doc?.blocks.find((block) => block.text.trim())?.text ?? doc?.text ?? '';
  // Luôn giữ tài liệu gốc ở cột trái để đối chiếu song song (Split-View) với panel Tóm tắt bên phải.
  const showingSummaryView = false;

  // --- Giọng đọc (máy trạng thái tách trong useReaderSpeech) ---------------
  const speech = useReaderSpeech({
    docId: doc?.id,
    blocks,
    docSegments: segments,
    summarySegments: summaryReadingSegments,
    summaryItems: summary.result?.items ?? [],
    showingSummaryView,
    wordSelection,
    onSelectionSpoken: clearWord,
  });

  // --- Phiên đọc theo đoạn và lượt ôn (mốc 1–2) -----------------------------
  const [savedReviewEvidence, setSavedReviewEvidence] = useState<{
    segmentId: string;
    quote: string;
    start?: number;
    end?: number;
    reviewId: string;
    questionId: string | null;
  } | null>(null);
  const reviewPanelOpen = showSettingsPanel && tab === 'Câu hỏi';
  const viewingReviewSource = narrow && !panelOpen && tab === 'Câu hỏi' && savedReviewEvidence !== null;
  // Tạm dừng đo tín hiệu đọc khi: xem bản gốc, hộp thoại che vùng đọc, bảng
  // phủ màn nhỏ, hoặc đang mở bảng ôn (trong lượt ôn).
  const sessionPaused =
    viewMode !== 'reading' ||
    newDocumentTrigger !== null ||
    sourcesItemId !== null ||
    summaryPreviewOpen ||
    (narrow && showSettingsPanel && panelOpen) ||
    reviewPanelOpen || viewingReviewSource;
  const session = useReadingSession({
    doc,
    blocks,
    mainRef,
    active: viewMode === 'reading',
    paused: sessionPaused,
    userId: user?.id ?? null,
    authPending: authLoading,
  });
  const review = useReadingReview({
    doc,
    blocks,
    session: session.session,
    contentVersion: session.contentVersion,
    userId: user?.id ?? null,
  });
  const [resumePromptVisible, setResumePromptVisible] = useState(false);
  const eye = useEyeTracking({
    mainRef,
    blocks,
    sessionId: session.session?.sessionId ?? null,
    scopeKey: `${doc?.id}:${session.contentVersion}:${user?.id ?? 'guest'}`,
    stopRequested: viewMode !== 'reading' || reviewPanelOpen || viewingReviewSource || authLoading,
    paused: sessionPaused,
    suspendedForResume: resumePromptVisible,
    layoutKey: JSON.stringify([s.fontFamily, s.fontSize, s.lineHeight, s.letterSpacing, s.columnWidth, assist]),
    navigationKey: JSON.stringify(session.session?.navigationCounts ?? {}),
    onLayout: session.recordGazeLayout,
    onResumeSegment: session.recordGazeSegment,
  });
  const gazeSegmentsEnabled = gazeFlags().segments;
  const gazeResumeEnabled = gazeFlags().resume;
  const { session: readingSession, recordGazeSegment } = session;
  useEffect(() => {
    const segmentId = eye.activeSegmentId;
    if (gazeSegmentsEnabled && eye.phase === 'tracking' && eye.quality?.passed && segmentId &&
      segmentId !== readingSession?.lastConfirmedSegmentId && readingSession) {
      recordGazeSegment(segmentId, readingSession.sessionId);
    }
  }, [gazeSegmentsEnabled, eye.phase, eye.quality?.passed, eye.activeSegmentId,
    readingSession, recordGazeSegment]);

  const segmentNumberOf = useCallback(
    (segmentId: string | null) => {
      const index = segmentIndexOf(session.segmentIds, segmentId);
      return index === null ? null : index + 1;
    },
    [session.segmentIds],
  );

  // Câu căn cứ của lượt ôn đang xem: lưu kèm mã câu đang làm; đổi câu thì
  // nền cũ không khớp mã mới nên tự bỏ tô, không cần effect đặt lại.
  const activeQuestionId = review.record?.status === 'active' ? review.displayQuestionId : null;
  const reviewEvidence = savedReviewEvidence && savedReviewEvidence.reviewId === review.record?.reviewId
    && savedReviewEvidence.questionId === activeQuestionId
    ? savedReviewEvidence
    : null;
  const readingHighlights = useMemo<Record<string, StaticHighlight[]>>(() => {
    const merged: Record<string, StaticHighlight[]> = { ...summaryHighlights };
    if (reviewEvidence) {
      merged[reviewEvidence.segmentId] = [
        { phrase: reviewEvidence.quote, start: reviewEvidence.start, end: reviewEvidence.end, className: 'reader-review-sentence' },
        ...(merged[reviewEvidence.segmentId] ?? []),
      ];
    }
    return merged;
  }, [summaryHighlights, reviewEvidence]);
  const highlightedSegmentIds = useMemo(() => {
    const ids = [...(activeSummaryItem?.sources ?? [])];
    if (reviewEvidence && !ids.includes(reviewEvidence.segmentId)) {
      ids.push(reviewEvidence.segmentId);
    }
    return ids;
  }, [activeSummaryItem?.sources, reviewEvidence]);

  // Đổi phông/độ rộng làm reflow: tính lại đoạn tại đường neo, không tính
  // là chuyển đoạn của người dùng.
  useEffect(() => {
    session.reanchor();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cả object session vào deps sẽ chạy lại reanchor mỗi lần tín hiệu phiên đổi; session.reanchor là useCallback ổn định.
  }, [s.fontFamily, s.fontSize, s.lineHeight, s.letterSpacing, s.columnWidth,
    assist.wordSpacing, s.focus.enabled, session.reanchor]);

  const closeWord = useCallback((reason: PopoverCloseReason = 'restore-focus') => {
    if (reason === 'restore-focus' && wordSelection) {
      const segment = [...(mainRef.current?.querySelectorAll<HTMLElement>('[data-segment-id]') ?? [])]
        .find((element) => element.dataset.segmentId === wordSelection.segmentId);
      const token = [...(segment?.querySelectorAll<HTMLElement>('[data-token-start]') ?? [])]
        .find((element) => Number(element.dataset.tokenEnd) > wordSelection.start);
      token?.focus({ preventScroll: true });
    }
    clearWord();
  }, [clearWord, wordSelection]);
  useEffect(() => { clearWord(); }, [user?.id, clearWord]);
  useEffect(() => {
    const main = mainRef.current;
    const onScroll = () => {
      const position = selectionScroll.current;
      // A queued event can arrive after a click, despite no movement since selection.
      if (main && position && (Math.abs(main.scrollTop - position.top) > 0.5 || Math.abs(main.scrollLeft - position.left) > 0.5)) {
        selectionScroll.current = null;
        clearWord();
      }
    };
    main?.addEventListener('scroll', onScroll);
    return () => main?.removeEventListener('scroll', onScroll);
  }, [clearWord]);

  const rulerEnabled = s.focus.enabled && viewMode === 'reading'
    && (showingSummaryView
      ? Boolean(summary.result?.items.length)
      : blocks.some((block) => ['paragraph', 'heading', 'quote', 'listItem'].includes(block.type) && block.text.trim()));

  const { capture, rememberWord } = useReadingAnchor(mainRef, bodyRef, rulerEnabled);
  const modal = narrow && showSettingsPanel;

  function changeNavCollapsed(collapsed: boolean) {
    setNavCollapsed(collapsed);
    try {
      localStorage.setItem(NAV_STORAGE_KEY, collapsed ? '1' : '0');
    } catch {
      /* bỏ qua nếu localStorage bị chặn */
    }
  }

  function toggleNavCollapsed() {
    capture();
    if (navCollapsed) {
      // Giữ focus ở mũi tên vừa bấm khi mở thanh trái và đóng bảng phải.
      focusAfterToggle.current = false;
      setPanelOpen(false);
    }
    changeNavCollapsed(!navCollapsed);
  }

  function openNewDocument(trigger: HTMLButtonElement) {
    clearWord();
    setOpenSummaryMenuId(null);
    setNewDocumentTrigger(trigger);
  }

  function closeNewDocument(documentOpened: boolean) {
    setNewDocumentTrigger(null);
    if (documentOpened) {
      speech.stop();
      speech.clearBoundary();
      clearWord();
      // Cuộn về đầu do app tạo ra: không tính là chuyển đoạn của người dùng.
      session.suppressTransition('restore');
      setSavedReviewEvidence(null);
      if (mainRef.current) {
        mainRef.current.scrollTop = 0;
        mainRef.current.focus({ preventScroll: true });
      }
    } else {
      newDocumentTrigger?.focus({ preventScroll: true });
    }
  }

  function pickTool(key: string, trigger: HTMLButtonElement) {
    setPracticeSource(null);
    if (key === NEW_DOCUMENT_TOOL.key) {
      openNewDocument(trigger);
      return;
    }
    const tool = TOOLS.find((item) => item.key === key);
    if (!tool) return;
    lastToolRef.current = tool.key;
    if (!narrow || !navCollapsed) capture();
    focusAfterToggle.current = true;
    // Bấm "Câu hỏi": chốt bộ câu cho lượt ôn; lượt đang dở thì tiếp tục.
    if (key === REVIEW_TOOL_KEY) review.beginOrResume();
    if (showSettingsPanel && tab === tool.tab) {
      setSavedReviewEvidence(null);
      setPanelOpen(false);
      return;
    }
    changeNavCollapsed(true);
    if (key !== REVIEW_TOOL_KEY) setSavedReviewEvidence(null);
    setTab(tool.tab);
    setPanelOpen(true);
  }

  function closePanel() {
    capture();
    focusAfterToggle.current = true;
    setSavedReviewEvidence(null);
    setPanelOpen(false);
  }

  useLayoutEffect(() => {
    if (!focusAfterToggle.current) return;
    focusAfterToggle.current = false;
    if (showSettingsPanel) {
      closeRef.current?.focus({ preventScroll: true });
    } else {
      const fallback = railRefs.current[lastToolRef.current]
        ?? (document.getElementById(`reader-tool-${lastToolRef.current}`) as HTMLElement | null);
      fallback?.focus({ preventScroll: true });
    }
  }, [showSettingsPanel]);

  useEffect(() => {
    if (!showSettingsPanel) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || wordSelection ||
          document.querySelector('[role="dialog"]:not(#reader-display-settings), dialog[open]')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        capture();
        focusAfterToggle.current = true;
        setSavedReviewEvidence(null);
        setPanelOpen(false);
      }
      if (event.key === 'Tab' && modal) {
        const controls = closeRef.current?.closest('aside')?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href]');
        if (!controls?.length) return;
        const edge = event.shiftKey ? controls[0] : controls[controls.length - 1];
        if (document.activeElement === edge) {
          event.preventDefault();
          (event.shiftKey ? controls[controls.length - 1] : controls[0]).focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showSettingsPanel, modal, wordSelection, capture]);

  useEffect(() => {
    if (!openSummaryMenuId) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !summaryMenuRef.current?.contains(event.target)) {
        setOpenSummaryMenuId(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpenSummaryMenuId(null);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openSummaryMenuId]);

  // --- Điều hướng tóm tắt ----------------------------------------------------
  const scrollToSourceSegment = useCallback((sourceId: string, markSelector = 'mark.reader-summary-sentence', cause: 'toc' | 'summary' | 'review-source' | 'restore' = 'summary') => {
    const main = mainRef.current;
    if (!main) return;
    // Cuộn do app (mục lục, tóm tắt, câu ôn về nguồn): không tính là người
    // dùng rời đoạn, tránh sinh tín hiệu quay lại giả.
    session.suppressTransition(markSelector === 'mark.reader-review-sentence' ? 'review-source' : cause);
    const segmentEl = [...main.querySelectorAll<HTMLElement>('[data-segment-id]')]
      .find((el) => el.dataset.segmentId === sourceId);
    const markEl = segmentEl?.querySelector<HTMLElement>(markSelector) ?? segmentEl;
    if (!markEl) return;
    if (rulerEnabled || markSelector === 'mark.reader-review-sentence') {
      const anchor = Math.round(main.clientHeight * RULER_ANCHOR_RATIO);
      const targetTop = markEl.getBoundingClientRect().top - main.getBoundingClientRect().top;
      main.scrollTop += targetTop - anchor;
    } else {
      markEl.scrollIntoView({ behavior: cause === 'restore' && !motionAllowed() ? 'instant' : 'smooth', block: 'center' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cả object session vào deps sẽ đổi identity hàm cuộn mỗi lần phiên đổi tín hiệu; suppressTransition là useCallback ổn định.
  }, [rulerEnabled, session.suppressTransition]);

  const resumeReading = useResumeReading({
    enabled: gazeResumeEnabled,
    scopeKey: session.session?.sessionId ?? '',
    segmentId: session.session?.lastConfirmedSegmentId ?? session.currentSegmentId ?? session.segmentIds[0] ?? null,
    source: session.session?.lastConfirmedSegmentId ? session.session.gazeResumeSource ?? 'validated'
      : session.currentSegmentId ? 'reader_position' : session.segmentIds[0] ? 'document_start' : 'none',
    mainRef,
    onCounter: session.recordResume,
    onEvent: (event, segmentId, source: ReadingResumeSource, reason) => {
      void logReadingEvent({ event, segmentId, source, reason,
        sessionId: session.session?.sessionId ?? null, documentId: doc?.id ?? null });
    },
    onVisibilityChange: (visible) => {
      setResumePromptVisible(visible);
      if (visible) setPanelOpen(false);
    },
    onAccept: (segmentId) => {
      if (segmentId) scrollToSourceSegment(segmentId, undefined, 'restore');
      const main = mainRef.current;
      if (main) { main.tabIndex = -1; main.focus({ preventScroll: true }); }
    },
  });

  const showReviewSource = useCallback((segmentId: string, quote: string, start?: number, end?: number) => {
    if (!review.record) return;
    if (review.record.status === 'active') review.recordSupportUsed('view_source');
    setSavedReviewEvidence({ segmentId, quote, start, end, reviewId: review.record.reviewId, questionId: activeQuestionId });
    // Trên màn nhỏ bảng ôn phủ màn hình: đóng bảng để thấy câu nguồn, nút nổi
    // "Trở lại câu hỏi" đưa người học quay lại câu đang làm.
    if (window.matchMedia(overlayQuery).matches) setPanelOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cả object review vào deps sẽ đổi identity callback mỗi render; recordSupportUsed là useCallback ổn định, displayQuestionId là chuỗi suy ra.
  }, [review.recordSupportUsed, review.record, activeQuestionId]);

  useLayoutEffect(() => {
    if (!reviewEvidence) return;
    if (viewingReviewSource) mainRef.current?.focus({ preventScroll: true });
    scrollToSourceSegment(reviewEvidence.segmentId, 'mark.reader-review-sentence');
  }, [reviewEvidence, viewingReviewSource, scrollToSourceSegment]);

  useEffect(() => {
    if (showingSummaryView || !pendingSummarySourceId) return;
    speech.stop();
    const frame = window.requestAnimationFrame(() => {
      scrollToSourceSegment(pendingSummarySourceId);
      setPendingSummarySourceId(null);
    });
    return () => window.cancelAnimationFrame(frame);
    // speech.stop là callback ổn định (useCallback) nên effect không chạy lại vì hook render mới.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc?.id, pendingSummarySourceId, scrollToSourceSegment, showingSummaryView, speech.stop]);

  useEffect(() => {
    if (!showingSummaryView || !summary.activeItemId) return;
    const frame = window.requestAnimationFrame(() => {
      const targetId = `summary-${summary.activeItemId}`;
      const target = [...(mainRef.current?.querySelectorAll<HTMLElement>('[data-segment-id]') ?? [])]
        .find((element) => element.dataset.segmentId === targetId);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [summary.activeItemId, summaryNavigationRevision, showingSummaryView, summary.result]);

  function focusSummaryItem(item: SummaryItem, openDedicatedView?: boolean) {
    summary.setActiveItemId(item.id);
    setSummaryNavigationRevision((rev) => rev + 1);
    if (openDedicatedView) {
      setSummaryView(true);
      setSourcesItemId(null);
    }
    if (modal) setPanelOpen(false);
    const willBeInSummaryView = openDedicatedView ?? showingSummaryView;
    if (!willBeInSummaryView && item.sources[0]) {
      window.requestAnimationFrame(() => scrollToSourceSegment(item.sources[0]));
    }
  }

  function selectSummaryForSourceBlock(segmentId: string) {
    if (!summary.result) return;
    const item = summary.result.items.find((candidate) => candidate.sources.includes(segmentId));
    if (!item) return;
    capture();
    changeNavCollapsed(true);
    summary.setActiveItemId(item.id);
    setSummaryNavigationRevision((rev) => rev + 1);
    setPanelOpen(true);
    setTab('Tóm tắt');
  }

  function showSummarySource(segmentId: string, itemId?: string) {
    if (!doc) return;
    if (itemId) summary.setActiveItemId(itemId);
    setSourcesItemId(null);
    setSummaryView(false);
    speech.clearBoundary();
    setViewSelection({ documentId: doc.id, mode: 'reading' });
    setPendingSummarySourceId(segmentId);
  }

  function enterSummaryView() {
    speech.stop();
    speech.clearBoundary();
    clearWord();
    setSummaryView(true);
    setSourcesItemId(null);
    mainRef.current?.scrollTo({ top: 0 });
  }

  function exitSummaryView(scrollTop = false) {
    speech.stop();
    speech.clearBoundary();
    setSummaryView(false);
    setSourcesItemId(null);
    setOpenSummaryMenuId(null);
    if (scrollTop) mainRef.current?.scrollTo({ top: 0 });
  }

  function handleGenerateSummary(force = false) {
    speech.stop();
    speech.clearBoundary();
    setSourcesItemId(null);
    setOpenSummaryMenuId(null);
    setBookmarkedSummaryIds([]);
    setCopiedSummaryId(null);
    setSummaryCopyError('');
    void summary.summarize({ force }).then((res) => {
      if (res?.items[0]) {
        if (showingSummaryView) {
          mainRef.current?.scrollTo({ top: 0 });
        } else {
          focusSummaryItem(res.items[0], false);
        }
      }
    });
  }

  function handleReadSummaryItem(itemId: string) {
    setOpenSummaryMenuId(null);
    stopPracticeAudio.current?.();
    setPracticeSource(null);
    speech.readSummaryItem(itemId);
  }

  function toggleBookmarkedSummary(itemId: string) {
    setBookmarkedSummaryIds((current) => (
      current.includes(itemId)
        ? current.filter((id) => id !== itemId)
        : [...current, itemId]
    ));
    setOpenSummaryMenuId(null);
  }

  async function copySummaryItem(itemId: string, text: string) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(text);
      setCopiedSummaryId(itemId);
      setSummaryCopyError('');
    } catch {
      setSummaryCopyError('Không thể sao chép nội dung trong trình duyệt này.');
      setCopiedSummaryId(null);
    }
    setOpenSummaryMenuId(null);
  }

  function changeSettings(patch: Parameters<typeof update>[0]) {
    capture();
    update(patch);
  }

  // Phải đặt SAU toàn bộ hook
  if (!doc) return <Navigate to={libraryHref} replace />;

  // --- Biến trình bày --------------------------------------------------------
  const words = countWords(doc.text);
  const shellVars = buildReaderShellVars();
  const isSwappedSummary = Boolean(swappedSummaryLayout && summary.result);

  const viewModeSwitcher = hasOriginal ? (
    <div
      className="inline-flex shrink-0 gap-1"
      role="group"
      aria-label="Chế độ xem tài liệu"
    >
      <button
        type="button"
        aria-pressed={viewMode === 'reading'}
        onClick={() => setViewSelection({ documentId: doc.id, mode: 'reading' })}
        className="flex min-h-[40px] items-center gap-2 rounded-card px-[18px] font-label text-sm font-strong transition-colors"
        style={
          viewMode === 'reading'
            ? { backgroundColor: theme.accent, color: theme.accentFg }
            : { color: theme.secondaryText }
        }
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">menu_book</span>
        Trang đọc
      </button>
      <button
        type="button"
        aria-pressed={viewMode === 'original'}
        onClick={() => {
          speech.stop();
          speech.clearBoundary();
          clearWord();
          setSummaryView(false);
          setViewSelection({ documentId: doc.id, mode: 'original' });
        }}
        className="flex min-h-[40px] items-center gap-2 rounded-card px-[18px] font-label text-sm font-strong transition-colors"
        style={
          viewMode === 'original'
            ? { backgroundColor: theme.accent, color: theme.accentFg }
            : { color: theme.secondaryText }
        }
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">description</span>
        Bản gốc
      </button>
    </div>
  ) : null;

  const activeSourcesItem = sourcesItemId
    ? summary.result?.items.find((candidate) => candidate.id === sourcesItemId) ?? null
    : null;

  // --- Nhãn pill TTS ---------------------------------------------------------
  const speechActive = speech.status === 'speaking' || speech.status === 'paused';
  const spokenSegmentCount = speech.readingMode === 'excerpt'
    ? 1
    : speech.readingMode === 'summary'
      ? summary.result?.items.length ?? summaryReadingSegments.length
      : segments.length;
  const speechProgress = speech.status === 'ended'
    ? 1
    : speechActive
      ? Math.min(1, (speech.currentSegmentIndex + 1) / Math.max(1, spokenSegmentCount))
      : 0;
  const capsuleTotalLabel = speech.readingMode === 'excerpt'
    ? undefined
    : showingSummaryView
      ? `${summaryReadingSegments.length} ý`
      : `${segments.length} đoạn`;
  const capsuleProgressLabel = speechActive
    ? speech.readingMode === 'excerpt'
      ? 'Phần đã chọn'
      : speech.readingMode === 'summary' && summary.result
        ? `Ý chính ${Math.min(speech.currentSegmentIndex + 1, summary.result.items.length)}/${summary.result.items.length}`
        : `${Math.min(speech.currentSegmentIndex + 1, segments.length)}/${segments.length} đoạn`
    : undefined;

  const articleWidth = columnChToPx(s.columnWidth);
  const readingTypography = {
    fontFamily: FONT_STACKS[s.fontFamily],
    fontSize: `${s.fontSize}px`,
    lineHeight: s.lineHeight,
    letterSpacing: `${s.letterSpacing}em`,
    wordSpacing: `${assist.wordSpacing}em`,
  } as React.CSSProperties;
  const anchorCqh = `${Math.round(RULER_ANCHOR_RATIO * 100)}cqh`;
  const trailingCqh = `${100 - Math.round(RULER_ANCHOR_RATIO * 100)}cqh`;

  return (
    <div
      className="reader-shell antialiased h-screen flex overflow-hidden relative isolate"
      style={shellVars}
    >
      <ReadingProgressBar
        scrollRef={mainRef}
        accent={theme.accent}
        track="rgb(var(--c-surface-container-highest))"
      />

      <div className="flex h-full shrink-0" inert={modal}>
        <ReadingNav
          collapsed={navCollapsed}
          onToggleCollapsed={toggleNavCollapsed}
          user={user}
          onLogout={logout}
        />
      </div>

      <main
        className="flex h-full min-w-0 flex-1 flex-col transition-colors duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        inert={modal}
      >
        {/* Thanh header chỉ còn lại khi có nội dung thật (thanh công cụ màn hẹp, nút Bản gốc);
            không còn thanh trống chỉ để chứa nút thu gọn thanh bên. */}
        {(narrow || hasOriginal) && (
          <header className="flex shrink-0 flex-wrap items-center gap-5 px-5 py-[18px] lg:px-7">
            <SidebarTrigger collapsed={navCollapsed} onClick={toggleNavCollapsed} className="-ml-2 -mr-2" />
            <Link to={libraryHref} className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 py-2 font-label text-sm font-emphasis text-primary transition-colors hover:bg-surface-container-low motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
              {doc.readingLessonId ? 'Bài đọc mẫu' : 'Chọn văn bản'}
            </Link>

          {narrow && (
            <div role="toolbar" aria-label="Công cụ đọc" className="flex items-center gap-1">
              {TOOLS.map((tool) => {
                const active = showSettingsPanel && tab === tool.tab;
                return (
                  <button
                    key={tool.key}
                    type="button"
                    id={`reader-tool-${tool.key}`}
                    onClick={(event) => pickTool(tool.key, event.currentTarget)}
                    aria-pressed={active}
                    aria-label={tool.label}
                    title={tool.label}
                    className="flex h-10 w-10 items-center justify-center rounded-card transition-colors"
                    style={
                      active
                        ? { backgroundColor: theme.accent, color: theme.accentFg }
                        : {
                            backgroundColor: theme.surfaceBg,
                            border: `1px solid ${theme.border}`,
                            color: theme.secondaryText,
                          }
                    }
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{tool.icon}</span>
                  </button>
                );
              })}
              <Button
                id="reader-tool-new-document"
                type="button"
                variant="secondary"
                size="sm"
                icon={NEW_DOCUMENT_TOOL.icon}
                className="h-11 w-11 shrink-0 !rounded-card !p-0"
                aria-haspopup="dialog"
                aria-label={NEW_DOCUMENT_LABEL}
                title={NEW_DOCUMENT_LABEL}
                onClick={(event) => openNewDocument(event.currentTarget)}
              />
            </div>
          )}

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {viewModeSwitcher}
          </div>
          </header>
        )}

        <div className={gazeResumeEnabled ? 'relative flex min-h-0 flex-1 flex-col' : 'relative min-h-0 flex-1'}>
          {!narrow && !hasOriginal && (
            <>
              <SidebarTrigger
                collapsed={navCollapsed}
                onClick={toggleNavCollapsed}
                className="absolute left-3 top-[18px] z-20 border border-outline-variant bg-surface-container-lowest shadow-card-subtle lg:left-5"
              />
              <Link to={libraryHref} className="absolute left-16 top-[18px] z-20 inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 py-2 font-label text-sm font-emphasis text-primary transition-colors hover:bg-surface-container-low motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
                {doc.readingLessonId ? 'Bài đọc mẫu' : 'Chọn văn bản'}
              </Link>
            </>
          )}
          {resumeReading.visible && (
            <ResumeReadingPrompt
              segmentNumber={segmentNumberOf(resumeReading.segmentId)}
              quote={blocks.find((block) => block.id === resumeReading.segmentId)?.text ?? null}
              onAccept={resumeReading.accept}
              onDismiss={resumeReading.dismiss}
            />
          )}
          <div
            ref={mainRef}
            tabIndex={0}
            aria-label="Nội dung tài liệu"
            className={`${gazeResumeEnabled ? 'doc min-h-0 flex-1' : 'doc h-full'} overflow-y-auto px-4 pb-6 pt-4 sm:px-6`}
            style={rulerEnabled ? { containerType: 'size', overflowAnchor: 'none' } : undefined}
          >
            {viewMode === 'original' && doc.originalFile ? (
              <div className="h-full">
                <OriginalDocumentView
                  key={doc.id}
                  file={doc.originalFile}
                  source={doc.source === 'image' ? 'image' : 'pdf'}
                />
              </div>
            ) : (
              <article
                className="reader-paper mx-auto w-full px-1 sm:px-2"
                style={{ maxWidth: articleWidth, fontFamily: readingTypography.fontFamily }}
              >
                {showingSummaryView && summary.result ? (
                  <SummaryReadingSection
                    doc={doc}
                    theme={theme}
                    items={summary.result.items}
                    summaryMethod={summary.result.method}
                    mirrorLetters={assist.mirrorLetters}
                    typography={readingTypography}
                    activeBoundary={speech.activeBoundary}
                    selectedItemId={summary.activeItemId}
                    bookmarkedIds={bookmarkedSummaryIds}
                    copiedId={copiedSummaryId}
                    copyError={summaryCopyError}
                    openMenuId={openSummaryMenuId}
                    menuRef={summaryMenuRef}
                    bodyRef={bodyRef}
                    rulerEnabled={rulerEnabled}
                    speechSupported={isSpeechSupported()}
                    sourcePreview={sourcePreview}
                    onBack={() => exitSummaryView(false)}
                    onBackToTop={() => exitSummaryView(true)}
                    onSelectItem={(item) => focusSummaryItem(item, true)}
                    onReadItem={handleReadSummaryItem}
                    onCopyItem={(itemId, text) => void copySummaryItem(itemId, text)}
                    onToggleBookmark={toggleBookmarkedSummary}
                    onOpenSources={(itemId) => {
                      setSourcesItemId(itemId);
                      setOpenSummaryMenuId(null);
                    }}
                    onOpenMenuChange={setOpenSummaryMenuId}
                    onRememberTarget={rememberWord}
                  />
                ) : (
                  <>
                    <div style={rulerEnabled ? { minHeight: anchorCqh } : undefined}>
                      {/* Tiêu đề tài liệu dùng cùng phông chữ người đọc đã chọn. */}
                      <div className="font-label text-sm font-strong uppercase tracking-[0.16em]" style={{ color: theme.secondaryText }}>
                        {SOURCE_LABEL[doc.source]}
                      </div>
                      <h1
                        className="mb-5 mt-4 break-words text-[clamp(26px,4.5vw,40px)] font-strong leading-[1.35] tracking-[-0.02em]"
                        style={{ fontFamily: readingTypography.fontFamily }}
                      >
                        {doc.title}
                      </h1>
                      <div
                        className="border-b pb-7 font-label text-sm"
                        style={{ borderColor: theme.hair, color: theme.secondaryText }}
                      >
                        Khoảng {readingMinutes(doc.text)} phút đọc
                        <span aria-hidden="true">&nbsp;&nbsp;·&nbsp;&nbsp;</span>
                        {words.toLocaleString('vi-VN')} từ
                        {doc.pageCount ? (
                          <>
                            <span aria-hidden="true">&nbsp;&nbsp;·&nbsp;&nbsp;</span>
                            {doc.pageCount} trang
                          </>
                        ) : null}
                      </div>

                      {!isSwappedSummary && (
                        <TableOfContents
                          blocks={blocks}
                          open={tocOpen}
                          onToggle={() => setTocOpen((open) => !open)}
                          onJump={(blockId) => scrollToSourceSegment(blockId, undefined, 'toc')}
                          theme={theme}
                        />
                      )}


                      {/* Ghi chú OCR & Cảnh báo */}
                      {doc.ocrUsed && (
                        <p
                          role="note"
                          className="mt-4 rounded-card px-3.5 py-2.5 font-label text-sm leading-relaxed"
                          style={{
                            backgroundColor: theme.surfaceBg,
                            border: `1px solid ${theme.border}`,
                            color: theme.secondaryText,
                          }}
                        >
                          Văn bản này được nhận dạng tự động từ hình ảnh nên có thể còn sai sót về chữ hoặc dấu.
                        </p>
                      )}

                      {doc.warnings.length > 0 && (
                        <div
                          role="alert"
                          className="mt-4 rounded-card px-3.5 py-2.5 font-label text-sm leading-relaxed"
                          style={{ backgroundColor: theme.errorBg, color: theme.errorFg }}
                        >
                          {doc.warnings.map((warning) => (
                            <p key={warning}>{warning}</p>
                          ))}
                        </div>
                      )}
                    </div>

                    <div
                      ref={bodyRef}
                      onFocusCapture={(e) => rememberWord(e.target)}
                      onPointerDownCapture={(e) => rememberWord(e.target)}
                      className="reading-body relative mt-7 w-full text-left"
                      style={{ ...readingTypography, backgroundColor: theme.bg, color: theme.fg }}
                    >
                      <div
                        key={isSwappedSummary ? 'swapped-summary' : 'original-doc'}
                        className="reader-content-swap"
                      >
                        <ReadingText
                          blocks={isSwappedSummary ? mergedSummaryBlocks : blocks}
                          activeBoundary={speech.activeBoundary}
                          wordSelection={wordSelection}
                          savedHighlights={isSwappedSummary ? undefined : doc.highlights}
                          staticHighlights={practiceSourceId && practiceSource ? {
                            ...readingHighlights,
                            [practiceSourceId]: [...(readingHighlights[practiceSourceId] ?? []), { phrase: practiceSource.phrase, className: 'reader-summary-sentence' }],
                          } : readingHighlights}
                          highlightedBlockIds={practiceSourceId ? [practiceSourceId] : highlightedSegmentIds}
                          onWordSelection={chooseWordAtCurrentScroll}
                          onSegmentClick={selectSummaryForSourceBlock}
                          mirrorLetters={assist.mirrorLetters}
                          paragraphCards={assist.paragraphCards}
                          className="font-body break-words"
                          style={readingTypography}
                        />
                      </div>
                      {wordSelection && <WordExplanationPopover
                        selection={wordSelection}
                        highlighted={isRangeHighlighted(doc.highlights ?? [], wordSelection)}
                        onToggleHighlight={() => {
                          const adding = !isRangeHighlighted(doc.highlights ?? [], wordSelection);
                          if (doc.readingLessonId) {
                            recordReadingActivity({
                              lessonId: doc.readingLessonId,
                              userId: user?.id ?? null,
                              type: 'word_selected',
                              word: wordSelection.selectedText,
                              selected: adding,
                            });
                          }
                          toggleHighlight(doc.id, wordSelection);
                          if (adding) {
                            void recordLearningEvent({
                              eventKey: 'feature:highlight_used',
                              eventType: 'highlight_used',
                            }).catch(() => undefined);
                          }
                        }}
                        readingAreaRef={mainRef}
                        result={wordResult}
                        loading={wordLoading}
                        error={wordError}
                        needsLogin={wordNeedsLogin}
                        signedIn={wordSave.signedIn}
                        saveStatus={wordSave.status}
                        saveError={wordSave.error}
                        onExplain={() => {
                          // Ghi một lượt tra khi người dùng chủ động bấm Giải
                          // nghĩa (kể cả khi API trả lỗi); giải nghĩa do thao
                          // tác lưu từ tự gọi không bị đếm.
                          if (wordSelection && !reviewPanelOpen && !viewingReviewSource) {
                            session.recordLookup(wordSelection);
                          }
                          const selection = wordSelection;
                          const sessionId = session.session?.sessionId;
                          void explainTracked().then((result) => {
                            if (selection && sessionId) session.finishLookup(selection, result !== null, sessionId);
                          });
                        }}
                        onSave={() => {
                          if (doc.readingLessonId) recordReadingActivity({ lessonId: doc.readingLessonId, userId: user?.id ?? null, type: 'word_selected', word: wordSelection.selectedText });
                          void wordSave.save(wordResult);
                        }}
                        onRead={() => {
                          stopPracticeAudio.current?.();
                          if (speech.readSelection() && wordSelection && !reviewPanelOpen && !viewingReviewSource) {
                            session.recordSelectionListen(wordSelection.segmentId);
                          }
                        }}
                        speechSupported={isSpeechSupported()}
                        onClose={closeWord}
                        theme={theme}
                      />}
                    </div>

                    {doc.readingLessonId && (authLoading ? <p role="status" className="my-8 text-base text-on-surface-variant">Đang xác định tài khoản để mở lượt luyện…</p> : <ReadingLessonPractice key={`${doc.id}:${user?.id ?? 'guest'}`} lessonId={doc.readingLessonId}
                      documentText={doc.text} userId={user?.id ?? null} stopSpeech={speech.stop} registerStop={registerPracticeStop}
                      onWord={(word) => {
                        const block = blocks.find(item => item.text.toLocaleLowerCase('vi').includes(word.toLocaleLowerCase('vi')));
                        if (!block) return;
                        speech.stop();
                        const element = Array.from(mainRef.current?.querySelectorAll<HTMLElement>('[data-segment-id]') ?? []).find(item => item.dataset.segmentId === block.id);
                        element?.scrollIntoView({ block: 'center', behavior: 'instant' });
                        const start = block.text.toLocaleLowerCase('vi').indexOf(word.toLocaleLowerCase('vi'));
                        requestAnimationFrame(() => {
                          const rect = element?.getBoundingClientRect();
                          const selectedText = block.text.slice(start, start + word.length);
                          reviewWordRequest.current = selectedText;
                          chooseWordAtCurrentScroll({ segmentId: block.id, contextText: block.text, selectedText, start, end: start + word.length,
                            rect: { left: rect?.left ?? 20, top: rect?.top ?? 100, bottom: (rect?.top ?? 100) + 40 } });
                        });
                      }}
                      onSource={(location) => {
                        const block = blocks[location.blockIndex];
                        if (!block) return;
                        speech.stop(); setPracticeSource({ documentId: doc.id, blockId: block.id, phrase: location.text });
                        const element = Array.from(mainRef.current?.querySelectorAll<HTMLElement>('[data-segment-id]') ?? []).find(item => item.dataset.segmentId === block.id);
                        element?.scrollIntoView({ block: 'center', behavior: 'instant' });
                        element?.focus({ preventScroll: true });
                      }}
                      onListen={(location) => {
                        const block = blocks[location.blockIndex];
                        if (!block) return;
                        stopPracticeAudio.current?.();
                        speech.readSegment({ id: block.id, text: location.text, sourceOffset: location.start, kind: 'paragraph' });
                      }} />)}

                    <div style={rulerEnabled ? { minHeight: trailingCqh } : undefined}>
                      <div className="my-12 flex select-none items-center justify-center gap-3 opacity-60">
                        <span className="h-px w-8 bg-current" />
                        <span className="text-xl" style={{ color: theme.brandDot }}>❦</span>
                        <span className="h-px w-8 bg-current" />
                      </div>

                      <footer className="flex flex-wrap items-center justify-center gap-3 border-t border-outline-variant pb-4 pt-6">
                        <Button type="button" onClick={(event) => {
                          review.confirmReading();
                          if (!reviewPanelOpen) pickTool(REVIEW_TOOL_KEY, event.currentTarget);
                        }}>Tôi đã đọc xong</Button>
                        <Button
                          type="button"
                          variant="secondary"
                          icon={NEW_DOCUMENT_TOOL.icon}
                          iconPosition="left"
                          aria-haspopup="dialog"
                          onClick={(event) => openNewDocument(event.currentTarget)}
                        >
                          {NEW_DOCUMENT_LABEL}
                        </Button>
                      </footer>
                    </div>
                  </>
                )}
              </article>
            )}
          </div>
          {rulerEnabled && (
            <FixedReadingRuler
              key={`${doc.id}-${showingSummaryView ? 'summary' : 'document'}`}
              mainRef={mainRef}
              bodyRef={bodyRef}
              lineCount={s.focus.lineCount}
              background={theme.bg}
              opacity={s.focus.dimOpacity}
              accent={theme.accent}
              accentFg={theme.accentFg}
              controlBg={theme.card}
              border={theme.border}
              hair={theme.hair}
              fg={theme.fg}
              gold={theme.brandDot}
            />
          )}
        </div>

        {/* Thanh dấu tự đánh giá + pill giọng đọc AI nổi ở đáy main */}
        <div className="shrink-0 px-4 pb-4">
          <div className="mx-auto flex w-[min(720px,100%)] flex-col items-center gap-2">
            <div className="w-[min(480px,100%)]">
              <AudioPlayerCapsule
              status={speech.status}
              reliability={speech.reliability}
              voices={speech.voices}
              selectedVoiceURI={speech.selectedVoiceURI}
              hasVietnameseVoice={hasVietnameseVoice(speech.voices)}
              voicesLoading={speech.voicesLoading}
              rate={speech.rate}
              errorMessage={speech.error}
              progressLabel={capsuleProgressLabel}
              progress={speechProgress}
              totalLabel={capsuleTotalLabel}
              onPlay={() => {
                if (isSpeechSupported()) session.recordFullListen();
                if (doc?.readingLessonId) recordReadingActivity({ lessonId: doc.readingLessonId, userId: user?.id ?? null, type: 'passage_listened' });
                stopPracticeAudio.current?.(); speech.play();
              }}
              onPause={speech.pause}
              onResume={() => { stopPracticeAudio.current?.(); speech.resume(); }}
              onRateCycle={speech.cycleRate}
              onVoiceChange={speech.changeVoice}
            />
            </div>
          </div>
        </div>
      </main>

      {/* Màn nhỏ: đang ôn dở mà đóng bảng để xem câu nguồn thì có nút quay lại câu. */}
      {viewingReviewSource && reviewEvidence && viewMode === 'reading' && (
        <button
          type="button"
          onClick={(event) => pickTool(REVIEW_TOOL_KEY, event.currentTarget)}
          className="fixed bottom-32 right-4 z-30 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-primary px-4 font-label text-sm font-emphasis text-on-primary shadow-card-subtle"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">quiz</span>
          {review.record?.status === 'finished' ? 'Trở lại kết quả' : 'Trở lại câu hỏi'}
        </button>
      )}

      {viewMode === 'reading' && (
        <>
          {modal && panelOpen && (
            <div
              aria-hidden="true"
              className="fixed inset-0 z-40 bg-black/30"
              onClick={closePanel}
            />
          )}
          <ReadingPanel
            id="reader-display-settings"
            title={tab}
            theme={theme}
            modal={narrow}
            open={panelOpen}
            onClose={closePanel}
            closeRef={closeRef}
            appearance={tab === 'Giao diện'}
            width={tab === 'Tóm tắt' ? 'min(56vw, 720px)' : undefined}
            resizable={tab === 'Tóm tắt'}
            footer={tab !== 'Tóm tắt' && tab !== 'Câu hỏi' ? (
              <button
                type="button"
                onClick={() => { capture(); reset(); }}
                className="min-h-[44px] w-full rounded-card font-label text-sm transition-colors"
                style={{ color: theme.secondaryText }}
              >
                Đặt lại mặc định
              </button>
            ) : undefined}
          >
            {tab === 'Giao diện' && (
              <AppearancePanel
                settings={s}
                assist={assist}
                onChange={changeSettings}
                onAssistChange={(patch) => { capture(); updateAssist(patch); }}
              />
            )}
            {tab === 'Hỗ trợ đọc' && (
              <>
                <ReadingAssistPanel
                  settings={s}
                  assist={assist}
                  theme={theme}
                  onChange={changeSettings}
                  onAssistChange={(patch) => { capture(); updateAssist(patch); }}
                />
                <EyeTrackingPanel eye={eye} theme={theme} onPrepare={() => { resumeReading.hide(); closePanel(); }} history={session.session?.gazeLayouts ?? []} />
              </>
            )}
            {tab === 'Câu hỏi' && (
              <ReadingReviewPanel
                review={review}
                speechSupported={isSpeechSupported()}
                onListenQuestion={(parts) => speech.readReviewText(parts)}
                onViewSource={showReviewSource}
                onContinueReading={closePanel}
                onListenSegment={(segmentId) => speech.readSegment(segmentId)}
                segmentNumberOf={segmentNumberOf}
              />
            )}
            {tab === 'Tóm tắt' && (
              <SummaryPanel
                theme={theme}
                summary={summary}
                user={user}
                showingSummaryView={showingSummaryView}
                bookmarkedIds={bookmarkedSummaryIds}
                copiedId={copiedSummaryId}
                swappedLayout={swappedSummaryLayout}
                originalBlocks={blocks}
                onToggleSwapLayout={() => setSwappedSummaryLayout((prev) => !prev)}
                speechSupported={isSpeechSupported()}
                segmentOrder={segmentOrder}
                onEnterSummaryView={enterSummaryView}
                onExitSummaryView={() => exitSummaryView(false)}
                onGenerate={handleGenerateSummary}
                onReadSummary={() => { stopPracticeAudio.current?.(); speech.readSummary(); }}
                onReadItem={handleReadSummaryItem}
                onCopyItem={(itemId, text) => void copySummaryItem(itemId, text)}
                onToggleBookmark={toggleBookmarkedSummary}
                onFocusItem={focusSummaryItem}
                onMethodChange={(method) => {
                  speech.stop();
                  speech.clearBoundary();
                  setOpenSummaryMenuId(null);
                  setCopiedSummaryId(null);
                  setSummaryCopyError('');
                  summary.setMethod(method);
                  setSummaryNavigationRevision((rev) => rev + 1);
                }}
                onLengthChange={(length) => {
                  summary.selectLength(length);
                  setSummaryNavigationRevision((rev) => rev + 1);
                }}
                onOpenPreview={() => setSummaryPreviewOpen(true)}
                onClearHighlight={() => summary.setActiveItemId(null)}
              />
            )}
          </ReadingPanel>
        </>
      )}

      {!narrow && (
        <div className="flex h-full shrink-0" inert={modal}>
          <ToolRail
            tools={RAIL_TOOLS}
            activeKey={showSettingsPanel ? TOOLS.find((tool) => tool.tab === tab)?.key ?? null : null}
            onPick={pickTool}
            buttonRefs={railRefs}
          />
        </div>
      )}

      {activeSourcesItem && (
        <SummarySourcesDialog
          item={activeSourcesItem}
          blocks={blocks}
          theme={theme}
          onClose={() => setSourcesItemId(null)}
          onGoToSource={(sourceId) => showSummarySource(sourceId, activeSourcesItem.id)}
        />
      )}

      {summaryPreviewOpen && summary.result && (
        <SummaryPreviewDialog
          items={summary.result.items}
          documentTitle={doc.title}
          theme={theme}
          onClose={() => setSummaryPreviewOpen(false)}
        />
      )}

      {newDocumentTrigger && <NewDocumentDialog onDismiss={closeNewDocument} />}
      <EyeTrackingOverlay eye={eye} onPrepare={() => { resumeReading.hide(); closePanel(); }} />
    </div>
  );
};
