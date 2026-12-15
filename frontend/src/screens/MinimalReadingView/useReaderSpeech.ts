import { useCallback, useEffect, useRef, useState } from 'react';
import { useDisplaySettings } from '../../context/DisplaySettingsProvider';
import { recordLearningEvent } from '../../lib/api';
import type { ReadingBlock } from '../../lib/document';
import type { WordSelection } from '../../lib/assist';
import type { SummaryItem } from '../../lib/summary';
import {
  getSpeechVoices,
  isSpeechSupported,
  pickPreferredVoice,
  SPEECH_SPEEDS,
  SpeechController,
} from '../../lib/speech';
import type {
  BoundaryReliability,
  ReadingSegment,
  SpeechBoundaryEvent,
  SpeechStatus,
} from '../../lib/speech';

export interface UseReaderSpeechParams {
  docId: string | undefined;
  blocks: ReadingBlock[];
  /** Đoạn đọc của tài liệu gốc. */
  docSegments: ReadingSegment[];
  /** Đoạn đọc của các ý tóm tắt (chế độ xem tóm tắt tập trung). */
  summarySegments: ReadingSegment[];
  /** Các ý tóm tắt hiện có, dùng cho "Nghe ý chính". */
  summaryItems: SummaryItem[];
  showingSummaryView: boolean;
  wordSelection: WordSelection | null;
  /** Gọi sau khi bắt đầu đọc vùng chọn (view dùng để đóng popover chọn từ). */
  onSelectionSpoken: () => void;
}

export interface ReaderSpeech {
  status: SpeechStatus;
  error: string;
  reliability: BoundaryReliability;
  activeBoundary: SpeechBoundaryEvent | null;
  currentSegmentIndex: number;
  voices: SpeechSynthesisVoice[];
  voicesLoading: boolean;
  selectedVoiceURI: string;
  rate: number;
  readingMode: 'full' | 'excerpt' | 'summary';
  play: () => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  /** Xoá ngay vùng tô sáng từ đang đọc (dùng khi đổi chế độ xem/tóm tắt). */
  clearBoundary: () => void;
  cycleRate: () => void;
  changeVoice: (voiceURI: string) => void;
  /** Đọc lại vùng chọn vừa bấm trong popover giải nghĩa. */
  readSelection: () => boolean;
  /** Đọc một đoạn theo object hoặc theo mã (hỗ trợ khi người học đánh dấu Khó đọc). */
  readSegment: (segmentOrId: ReadingSegment | string) => boolean;
  /** Đọc nội dung lượt ôn (câu hỏi và các lựa chọn) theo yêu cầu. */
  readReviewText: (parts: Array<{ id: string; text: string }>) => boolean;
  readSummary: () => void;
  readSummaryItem: (itemId: string) => void;
}

// Máy trạng thái giọng đọc của trang đọc: nối SpeechController với React,
// đọc toàn bài / ý tóm tắt / vùng chọn, đổi tốc độ và giọng giữa chừng.
export function useReaderSpeech({
  docId,
  blocks,
  docSegments,
  summarySegments,
  summaryItems,
  showingSummaryView,
  wordSelection,
  onSelectionSpoken,
}: UseReaderSpeechParams): ReaderSpeech {
  const speechRef = useRef<SpeechController | null>(null);
  const [status, setStatus] = useState<SpeechStatus>(() => (isSpeechSupported() ? 'idle' : 'unsupported'));
  const [reliability, setReliability] = useState<BoundaryReliability>('unknown');
  const [activeBoundary, setActiveBoundary] = useState<SpeechBoundaryEvent | null>(null);
  const [currentSegmentIndex, setCurrentSegmentIndex] = useState(0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getSpeechVoices());
  const [voicesLoading, setVoicesLoading] = useState(
    () => isSpeechSupported() && getSpeechVoices().length === 0,
  );
  // Giọng và tốc độ lấy từ Cài đặt → Đọc to (lưu theo tài khoản); đổi ở đây cũng ghi vào đó.
  const { settings, update } = useDisplaySettings();
  const rate = settings.speech.rate;
  const [error, setError] = useState('');
  const [readingMode, setReadingMode] = useState<'full' | 'excerpt' | 'summary'>('full');

  useEffect(() => {
    const controller = new SpeechController();
    speechRef.current = controller;
    controller.attachCallbacks({
      onStatusChange: (nextStatus, message) => {
        setStatus(nextStatus);
        setError(message ?? '');
        if (nextStatus === 'ended' || nextStatus === 'stopped' || nextStatus === 'error') {
          setActiveBoundary(null);
        }
      },
      onBoundary: (boundary) => {
        setActiveBoundary(boundary);
        setCurrentSegmentIndex(boundary.segmentIndex);
      },
      onVoicesChange: (nextVoices) => {
        setVoices(nextVoices);
        setVoicesLoading(false);
      },
      onBoundaryReliabilityChange: (nextReliability) => {
        setReliability(nextReliability);
        if (nextReliability === 'unreliable') setActiveBoundary(null);
      },
    });
    const voicesLoadingTimeout = window.setTimeout(() => setVoicesLoading(false), 5000);
    return () => {
      window.clearTimeout(voicesLoadingTimeout);
      controller.detachCallbacks();
      controller.destroy();
      speechRef.current = null;
    };
  }, [docId]);

  // Hàm đọc plain function (không memo) để luôn thấy segments/selection mới nhất,
  // giống ngữ nghĩa closure của bản trước khi tách.
  const selectedVoice =
    voices.find((voice) => voice.voiceURI === settings.speech.voiceUri) ?? pickPreferredVoice(voices);
  const selectedVoiceURI = selectedVoice?.voiceURI ?? '';
  const activeReadingSegments = showingSummaryView ? summarySegments : docSegments;

  const trackTtsUsed = () => {
    void recordLearningEvent({
      eventKey: `tts:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`,
      eventType: 'tts_used',
    }).catch(() => undefined);
  };

  const play = () => {
    setError('');
    setReadingMode(showingSummaryView ? 'summary' : 'full');
    setActiveBoundary(null);
    setCurrentSegmentIndex(0);
    if (activeReadingSegments.length > 0 && speechRef.current && isSpeechSupported()) {
      speechRef.current.speak({ segments: activeReadingSegments, rate, voice: selectedVoice });
      trackTtsUsed();
    }
  };

  const readSelection = () => {
    if (!wordSelection || !speechRef.current || !isSpeechSupported()) return false;
    const block = blocks.find((item) => item.id === wordSelection.segmentId);
    if (!block || block.text.slice(wordSelection.start, wordSelection.end) !== wordSelection.selectedText) return false;
    setError('');
    setReadingMode('excerpt');
    setActiveBoundary(null);
    setCurrentSegmentIndex(0);
    speechRef.current.speak({
      segments: [{
        id: block.id, text: wordSelection.selectedText, sourceOffset: wordSelection.start,
        kind: block.type === 'quote' ? 'quote' : 'paragraph',
      }],
      rate, voice: selectedVoice,
    });
    trackTtsUsed();
    onSelectionSpoken();
    return true;
  };

  const readSummary = () => {
    if (!summaryItems.length || !isSpeechSupported()) return;
    const targets: ReadingSegment[] = showingSummaryView
      ? summarySegments
      : summaryItems.map((item) => {
          const sourceId = item.sources[0];
          const block = blocks.find((b) => b.id === sourceId);
          const offset = block ? block.text.indexOf(item.text) : -1;
          return {
            id: block ? block.id : item.id,
            text: item.text,
            sourceOffset: offset >= 0 ? offset : undefined,
            kind: block?.type === 'quote' ? 'quote' : 'paragraph',
          };
        });
    setError('');
    setReadingMode('summary');
    setActiveBoundary(null);
    setCurrentSegmentIndex(0);
    if (speechRef.current) {
      speechRef.current.speak({ segments: targets, rate, voice: selectedVoice });
      trackTtsUsed();
    }
  };

  const readSummaryItem = (itemId: string) => {
    const segment = summarySegments.find((item) => item.id === `summary-${itemId}`);
    if (!segment || !isSpeechSupported()) return;
    setError('');
    setReadingMode('excerpt');
    setActiveBoundary(null);
    setCurrentSegmentIndex(0);
    if (speechRef.current) {
      speechRef.current.speak({ segments: [segment], rate, voice: selectedVoice });
      trackTtsUsed();
    }
  };

  const readSegment = (segmentOrId: ReadingSegment | string) => {
    const segment = typeof segmentOrId === 'string'
      ? docSegments.find((item) => item.id === segmentOrId)
      : segmentOrId;
    if (!segment || !segment.text.trim() || !isSpeechSupported()) return false;
    setError('');
    setReadingMode('excerpt');
    setActiveBoundary(null);
    setCurrentSegmentIndex(0);
    if (speechRef.current) {
      speechRef.current.speak({ segments: [segment], rate, voice: selectedVoice });
      trackTtsUsed();
    }
    return true;
  };

  const readReviewText = (parts: Array<{ id: string; text: string }>) => {
    if (!parts.length || !isSpeechSupported()) return false;
    setError('');
    setReadingMode('excerpt');
    setActiveBoundary(null);
    setCurrentSegmentIndex(0);
    speechRef.current?.speak({
      segments: parts.map((part) => ({ id: part.id, text: part.text, kind: 'paragraph' as const })),
      rate,
      voice: selectedVoice,
    });
    return true;
  };

  const cycleRate = () => {
    const nextRate = SPEECH_SPEEDS[(SPEECH_SPEEDS.indexOf(rate as typeof SPEECH_SPEEDS[number]) + 1) % SPEECH_SPEEDS.length];
    update({ speech: { rate: nextRate } });
    if (status === 'speaking' || status === 'paused') {
      speechRef.current?.restartFromLastPosition(nextRate, selectedVoice);
    }
  };

  // Callback ổn định: chỉ chạm ref/setState, dùng làm dependency cho effect ở view.
  const pause = useCallback(() => speechRef.current?.pause(), []);
  const resume = useCallback(() => speechRef.current?.resume(), []);
  const stop = useCallback(() => speechRef.current?.stop(), []);
  const clearBoundary = useCallback(() => setActiveBoundary(null), []);

  const changeVoice = (voiceURI: string) => {
    update({ speech: { voiceUri: voiceURI } });
    const voice = voices.find((item) => item.voiceURI === voiceURI) ?? null;
    if (status === 'speaking' || status === 'paused') {
      speechRef.current?.restartFromLastPosition(rate, voice);
    }
  };

  return {
    status,
    error,
    reliability,
    activeBoundary,
    currentSegmentIndex,
    voices,
    voicesLoading,
    selectedVoiceURI,
    rate,
    readingMode,
    play,
    pause,
    resume,
    stop,
    clearBoundary,
    cycleRate,
    changeVoice,
    readSelection,
    readSegment,
    readReviewText,
    readSummary,
    readSummaryItem,
  };
}
