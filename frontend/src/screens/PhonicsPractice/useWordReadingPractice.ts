import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/api';
import { checkWordReading } from '../../lib/word-reading';
import type {
  RecordWordReadingAction,
  WordPracticeCatalog,
  WordReadingInitialResult,
  WordReadingResult,
  WordReadingSpeechInput,
} from '../../types/word-reading';
import { useWordRecording } from './useWordRecording';

export interface WordReadingPracticeOptions {
  catalog: WordPracticeCatalog;
  sessionId: string | null;
  authenticated: boolean;
  onAction?: RecordWordReadingAction;
  onComplete: () => void | Promise<void>;
  onCursorChange?: (itemId: string) => void | Promise<void>;
  onResult?: (result: WordReadingResult) => void | Promise<void>;
  initialItemId?: string;
  initialResults?: Record<string, WordReadingInitialResult>;
  beforeRecording?: () => void;
  prepareRecording?: boolean;
  checkSpeech?: typeof checkWordReading;
}

function recognitionMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Phiên đăng nhập đã hết hạn. Bạn hãy đăng nhập lại để dùng micro.';
    if (error.status === 429) return 'Dịch vụ nhận dạng đang giới hạn lượt dùng. Bạn có thể gửi lại bản thu sau hoặc bỏ qua từ này.';
    if (error.status === 413) return 'Bản thu quá lớn. Bạn hãy thu lại một lượt ngắn hơn.';
    if (error.status === 415) return 'Định dạng bản thu chưa được hỗ trợ. Bạn hãy đổi trình duyệt rồi thử lại.';
    if (error.status === 409) return 'Bản thu đang được xử lý. Bạn hãy chờ một chút rồi gửi lại bản thu.';
    if (error.status === 404 || error.status === 422) return error.message;
    if (error.status >= 500) return 'Dịch vụ nhận dạng tạm thời chưa dùng được. Bạn có thể gửi lại bản thu sau hoặc bỏ qua từ này.';
  }
  return 'Chưa gửi được bản thu. Bạn hãy kiểm tra kết nối rồi gửi lại bản thu.';
}

/** Recognition errors stay separate from the result of reading a word. */
export function useWordReadingPractice({
  catalog,
  sessionId,
  authenticated,
  onAction,
  onComplete,
  onCursorChange,
  onResult,
  initialItemId,
  initialResults = {},
  beforeRecording,
  prepareRecording = false,
  checkSpeech = checkWordReading,
}: WordReadingPracticeOptions) {
  const [itemIndex, setItemIndex] = useState(() => Math.max(0, catalog.items.findIndex((item) => item.id === initialItemId)));
  const [results, setResults] = useState<Record<string, WordReadingInitialResult>>(initialResults);
  const [processing, setProcessing] = useState(false);
  const [canRetryRecognition, setCanRetryRecognition] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);
  const pendingAttemptRef = useRef<WordReadingSpeechInput | null>(null);
  const savedSkips = useRef(new Set(Object.entries(initialResults).filter(([, result]) => result.skipped).map(([id]) => id)));
  const mountedRef = useRef(true);
  const item = catalog.items[itemIndex];
  const result = results[item?.id];

  const cancelRequest = useCallback(() => {
    generationRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const submit = useCallback(async (input: WordReadingSpeechInput) => {
    cancelRequest();
    const generation = generationRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    setProcessing(true);
    setCanRetryRecognition(false);
    setError(null);
    try {
      const response = await checkSpeech(input, controller.signal);
      if (!mountedRef.current || generation !== generationRef.current) return;
      if (response.itemId !== input.itemId || response.attemptId !== input.attemptId) {
        throw new Error('Mismatched recognition response');
      }
      const savedResult: WordReadingInitialResult = {
        outcome: response.outcome,
        transcript: response.transcript,
        skipped: false,
      };
      setResults((current) => ({ ...current, [input.itemId]: savedResult }));
      pendingAttemptRef.current = null;
      // The speech endpoint has already persisted the outcome. A snapshot refresh
      // failure must not turn a saved result into a recognition failure.
      void Promise.resolve().then(() => onResult?.(response)).catch(() => {});
    } catch (recognitionError) {
      if (!mountedRef.current || generation !== generationRef.current || controller.signal.aborted) return;
      setError(recognitionMessage(recognitionError));
      const retryable = !(recognitionError instanceof ApiError)
        || [409, 429, 500, 502, 503, 504].includes(recognitionError.status);
      setCanRetryRecognition(retryable);
      if (!retryable) pendingAttemptRef.current = null;
    } finally {
      if (mountedRef.current && generation === generationRef.current) {
        setProcessing(false);
        abortRef.current = null;
      }
    }
  }, [cancelRequest, checkSpeech, onResult]);

  const handleRecorded = useCallback((audio: Blob) => {
    if (!authenticated || !sessionId || !item) return;
    const input: WordReadingSpeechInput = {
      sessionId,
      lessonId: catalog.lessonId,
      itemId: item.id,
      attemptId: crypto.randomUUID(),
      audio,
    };
    pendingAttemptRef.current = input;
    void submit(input);
  }, [authenticated, catalog.lessonId, item, sessionId, submit]);

  const recording = useWordRecording({ onRecorded: handleRecorded, prepareForWord: prepareRecording });
  const cancelRecording = recording.cancel;

  const start = useCallback(async () => {
    if (!authenticated || !sessionId || !item) return;
    savedSkips.current.delete(item.id);
    cancelRequest();
    const generation = generationRef.current;
    pendingAttemptRef.current = null;
    setProcessing(false);
    setCanRetryRecognition(false);
    setError(null);
    beforeRecording?.();
    if (result?.outcome) {
      void Promise.resolve().then(() => onAction?.(item.id, 'review_requested')).catch(() => {
        if (mountedRef.current && generation === generationRef.current) setError('Chưa lưu được lựa chọn luyện lại. Bạn vẫn có thể tiếp tục thu.');
      });
    }
    setResults((current) => {
      const next = { ...current };
      delete next[item.id];
      return next;
    });
    await recording.start();
  }, [authenticated, beforeRecording, cancelRequest, item, onAction, recording, result?.outcome, sessionId]);

  const retryRecognition = useCallback(() => {
    const input = pendingAttemptRef.current;
    if (input && input.itemId === item?.id) void submit(input);
  }, [item?.id, submit]);

  const advance = useCallback(async (skip: boolean) => {
    if (!item || advancing) return;
    if (!skip && !result?.outcome) return;
    cancelRequest();
    cancelRecording();
    pendingAttemptRef.current = null;
    setProcessing(false);
    setCanRetryRecognition(false);
    setAdvancing(true);
    setError(null);
    try {
      if (skip && !savedSkips.current.has(item.id)) {
        await onAction?.(item.id, 'skipped');
        savedSkips.current.add(item.id);
        if (!mountedRef.current) return;
        setResults((current) => ({ ...current, [item.id]: { ...current[item.id], skipped: true } }));
      }
      if (!mountedRef.current) return;
      if (itemIndex === catalog.items.length - 1) {
        await onComplete();
      } else {
        const nextIndex = itemIndex + 1;
        await onCursorChange?.(catalog.items[nextIndex].id);
        setItemIndex(nextIndex);
      }
    } catch {
      if (mountedRef.current) setError('Chưa lưu được tiến độ. Bạn hãy thử lại để tiếp tục.');
    } finally {
      if (mountedRef.current) setAdvancing(false);
    }
  }, [advancing, cancelRecording, cancelRequest, catalog.items, item, itemIndex, onAction, onComplete, onCursorChange, result?.outcome]);

  const recordListen = useCallback(async () => {
    if (!item) return;
    const generation = generationRef.current;
    try { await onAction?.(item.id, 'listened'); }
    catch { if (mountedRef.current && generation === generationRef.current) setError('Chưa lưu được lượt nghe mẫu. Bạn vẫn có thể tiếp tục luyện đọc.'); }
  }, [item, onAction]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelRequest();
    };
  }, [cancelRequest]);

  return {
    item,
    itemIndex,
    result,
    recording,
    processing,
    advancing,
    error,
    start,
    retryRecognition,
    canRetryRecognition,
    advance,
    recordListen,
  };
}

export function wordReadingFeedback(result: Pick<WordReadingResult, 'outcome'>): string {
  if (result.outcome === 'matched') return 'Khớp với từ cần đọc. Bạn có thể đọc lại hoặc sang từ tiếp theo.';
  if (result.outcome === 'not_matched') return 'Chưa khớp với từ cần đọc. Bạn nghe mẫu rồi thử lại nhé.';
  return 'Máy chưa nghe rõ lần này. Bạn có thể thu lại hoặc bỏ qua từ này.';
}
