import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, recordLearningEvent } from '../lib/api';
import { contentVersion } from '../lib/assist';
import type { ReadingBlock } from '../lib/document';
import { summarizeDocument, splitSummaryChunks, mergeSummaryItems, toSummarySegments } from '../lib/summary';
import type { SummarizeResponse, SummaryItem, SummaryLength, SummarySegment } from '../lib/summary';

export type SummaryMethod = 'extractive' | 'llm';

export interface SummaryProgress {
  current: number;
  total: number;
  completed: number;
  waitingSeconds: number | null;
}

function waitWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export function buildSummarySegments(blocks: ReadingBlock[]): SummarySegment[] {
  return toSummarySegments(blocks);
}

export function useDocumentSummary(
  documentId: string | undefined,
  blocks: ReadingBlock[],
  userId: number | undefined,
) {
  const segments = useMemo(() => buildSummarySegments(blocks), [blocks]);
  const [method, setMethodState] = useState<SummaryMethod>('extractive');
  const [length, setLengthState] = useState<SummaryLength>('medium');
  const [result, setResult] = useState<SummarizeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needsLogin, setNeedsLogin] = useState(false);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [progress, setProgress] = useState<SummaryProgress | null>(null);

  const controllerRef = useRef<AbortController | null>(null);
  const sequenceRef = useRef(0);
  const pendingRef = useRef<{ key: string; promise: Promise<SummarizeResponse | null> } | null>(null);

  const clear = useCallback(() => {
    sequenceRef.current += 1;
    controllerRef.current?.abort();
    controllerRef.current = null;
    pendingRef.current = null;
    setResult(null);
    setLoading(false);
    setError('');
    setNeedsLogin(false);
    setActiveItemId(null);
    setProgress(null);
  }, []);

  useEffect(() => clear, [documentId, userId, segments, clear]);

  const setMethod = useCallback((nextMethod: SummaryMethod) => {
    setMethodState(nextMethod);
    clear();
  }, [clear]);

  const selectLength = useCallback((nextLength: SummaryLength) => {
    setLengthState(nextLength);
    if (!result || result.method !== 'extractive') return;
    const variant = result.variants?.find((item) => item.length === nextLength);
    if (!variant) return;
    setResult({ ...result, items: variant.items });
    setActiveItemId((active) => (
      active && variant.items.some((item) => item.id === active)
        ? active
        : variant.items[0]?.id ?? null
    ));
  }, [result]);

  const summarize = useCallback((options?: {
    method?: SummaryMethod;
    length?: SummaryLength;
    force?: boolean;
  }): Promise<SummarizeResponse | null> => {
    if (!documentId) {
      setError('Không tìm thấy tài liệu để tóm tắt.');
      return Promise.resolve(null);
    }
    if (userId == null) {
      setNeedsLogin(true);
      setError('Hãy đăng nhập để sử dụng tính năng tóm tắt.');
      return Promise.resolve(null);
    }
    if (segments.length === 0) {
      setError('Tài liệu không có đoạn văn phù hợp để tóm tắt.');
      return Promise.resolve(null);
    }

    const reqMethod = options?.method ?? method;
    const reqLength = options?.length ?? length;
    const key = JSON.stringify([documentId, userId, reqMethod, reqLength, segments.map((s) => [s.id, s.text])]);
    if (!options?.force && pendingRef.current?.key === key) return pendingRef.current.promise;

    const reqSeq = ++sequenceRef.current;
    controllerRef.current?.abort();
    const abort = new AbortController();
    controllerRef.current = abort;

    setLoading(true);
    setError('');
    setNeedsLogin(false);
    setProgress(null);

    const promise = (async (): Promise<SummarizeResponse | null> => {
      try {
        const expectedVersion = await contentVersion(segments);
        if (reqSeq !== sequenceRef.current) return null;

        if (
          !options?.force &&
          result &&
          result.documentId === documentId &&
          result.contentVersion === expectedVersion &&
          result.method === reqMethod
        ) {
          if (reqMethod === 'extractive') {
            const variant = result.variants?.find((v) => v.length === reqLength);
            if (variant) {
              const updated = { ...result, items: variant.items };
              setResult(updated);
              setActiveItemId(updated.items[0]?.id ?? null);
              return updated;
            }
          }
          return result;
        }

        const chunks = reqMethod === 'llm' ? splitSummaryChunks(segments) : [segments];
        let response: SummarizeResponse;

        if (reqMethod !== 'llm' || chunks.length <= 1) {
          response = await summarizeDocument(
            documentId,
            segments,
            reqMethod,
            reqLength,
            abort.signal,
          );
        } else {
          const collected: SummaryItem[][] = [];
          for (let index = 0; index < chunks.length; index += 1) {
            if (reqSeq !== sequenceRef.current || abort.signal.aborted) return null;
            setProgress({
              current: index + 1,
              total: chunks.length,
              completed: index,
              waitingSeconds: null,
            });

            let partResponse: SummarizeResponse | null = null;
            for (let attempt = 0; attempt < 3; attempt += 1) {
              try {
                partResponse = await summarizeDocument(
                  documentId,
                  chunks[index],
                  'llm',
                  reqLength,
                  abort.signal,
                );
                break;
              } catch (cause) {
                if (
                  cause instanceof ApiError &&
                  cause.status === 429 &&
                  attempt < 2 &&
                  !abort.signal.aborted
                ) {
                  const waitSeconds = Math.min(35, Math.max(5, Math.ceil(cause.retryAfterSeconds ?? 18)));
                  for (let rem = waitSeconds; rem > 0; rem -= 1) {
                    if (reqSeq !== sequenceRef.current || abort.signal.aborted) return null;
                    setProgress({
                      current: index + 1,
                      total: chunks.length,
                      completed: index,
                      waitingSeconds: rem,
                    });
                    await waitWithAbort(1000, abort.signal);
                  }
                  setProgress({
                    current: index + 1,
                    total: chunks.length,
                    completed: index,
                    waitingSeconds: null,
                  });
                  continue;
                }
                throw cause;
              }
            }

            if (!partResponse || reqSeq !== sequenceRef.current || abort.signal.aborted) return null;
            collected.push(partResponse.items);
          }

          const items = mergeSummaryItems(collected);
          if (items.length === 0) {
            throw new Error('Văn bản không đủ nội dung để rút ý chính.');
          }
          response = {
            documentId,
            contentVersion: expectedVersion,
            method: 'llm',
            items,
            variants: [],
          };
        }

        if (reqSeq !== sequenceRef.current) return null;

        if (
          response.documentId !== documentId ||
          (response.contentVersion && chunks.length <= 1 && response.contentVersion !== expectedVersion)
        ) {
          throw new Error('Nội dung bài đọc đã thay đổi. Hãy thử tạo lại tóm tắt.');
        }

        setResult(response);
        setActiveItemId(response.items[0]?.id ?? null);
        void recordLearningEvent({ eventKey: `summary:${Date.now()}`, eventType: 'summary_used' }).catch(() => undefined);
        return response;
      } catch (cause) {
        if (reqSeq === sequenceRef.current && !abort.signal.aborted) {
          if (cause instanceof ApiError) {
            if (cause.status === 401) {
              setNeedsLogin(true);
              setError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
            } else if (cause.status === 429) {
              setError('Server đang giới hạn lượt tóm tắt.');
            } else if (cause.status === 413) {
              setError('Tài liệu quá dài để tóm tắt.');
            } else {
              setError(cause.message);
            }
          } else {
            setError(cause instanceof Error ? cause.message : 'Không thể tạo tóm tắt lúc này.');
          }
        }
        return null;
      } finally {
        if (reqSeq === sequenceRef.current) {
          setLoading(false);
          setProgress(null);
          pendingRef.current = null;
        }
      }
    })();

    pendingRef.current = { key, promise };
    return promise;
  }, [documentId, length, method, result, segments, userId]);

  return {
    segments,
    method,
    setMethod,
    length,
    selectLength,
    result,
    loading,
    progress,
    error,
    needsLogin,
    activeItemId,
    setActiveItemId,
    summarize,
    clear,
  };
}
