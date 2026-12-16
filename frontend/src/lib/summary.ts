import { apiFetch } from './api';
import type { ReadingBlock } from './document';

export interface SummarySegment {
  id: string;
  text: string;
}

export interface SummaryItem {
  id: string;
  text: string;
  sources: string[];
}

export interface SummarizeResponse {
  documentId: string;
  contentVersion: string;
  method: 'extractive' | 'llm';
  items: SummaryItem[];
  variants?: SummaryVariant[];
}

export type SummaryLength = 'short' | 'medium' | 'long';

export interface SummaryVariant {
  length: SummaryLength;
  items: SummaryItem[];
}

export function toSummarySegments(
  blocks: ReadingBlock[],
): SummarySegment[] {
  return blocks
    .filter((block) =>
      block.text.trim().length > 0 &&
      block.type !== 'table' &&
      block.type !== 'snapshot'
    )
    .map((block) => ({
      id: block.id,
      text: block.text,
    }));
}

export const LLM_CHUNK_MAX_CHARS = 2400;
export const SUMMARY_MIN_CHUNK_CHARS = 300;

function totalSegmentChars(segments: SummarySegment[]): number {
  return segments.reduce((sum, seg) => sum + seg.text.length, 0);
}

/**
 * Chia danh sách đoạn thành nhiều phần nhỏ vừa ngưỡng token/phút của LLM,
 * đồng thời cân bằng phần cuối để không dưới mức tối thiểu 300 ký tự của backend.
 */
export function splitSummaryChunks(
  segments: SummarySegment[],
  maxChars = LLM_CHUNK_MAX_CHARS,
  minTailChars = SUMMARY_MIN_CHUNK_CHARS,
): SummarySegment[][] {
  if (segments.length <= 1 || totalSegmentChars(segments) <= maxChars) {
    return segments.length ? [segments] : [];
  }

  const chunks: SummarySegment[][] = [];
  let current: SummarySegment[] = [];
  let currentChars = 0;

  for (const segment of segments) {
    const segLen = segment.text.length;
    if (current.length > 0 && currentChars + segLen > maxChars) {
      chunks.push(current);
      current = [segment];
      currentChars = segLen;
    } else {
      current.push(segment);
      currentChars += segLen;
    }
  }
  if (current.length > 0) chunks.push(current);

  if (chunks.length >= 2) {
    const last = chunks[chunks.length - 1];
    const prev = chunks[chunks.length - 2];
    if (totalSegmentChars(last) < minTailChars) {
      const moved = prev[prev.length - 1];
      if (prev.length > 1 && totalSegmentChars(prev) - moved.text.length >= minTailChars) {
        prev.pop();
        last.unshift(moved);
      } else {
        prev.push(...last);
        chunks.pop();
      }
    }
  }

  return chunks;
}

export function mergeSummaryItems(groups: SummaryItem[][]): SummaryItem[] {
  const seen = new Set<string>();
  const merged: SummaryItem[] = [];
  for (const group of groups) {
    for (const item of group) {
      const text = item.text.trim();
      if (!text || seen.has(text)) continue;
      seen.add(text);
      merged.push({
        ...item,
        id: `summary-${merged.length + 1}`,
        text,
      });
    }
  }
  return merged;
}

export function summarizeDocument(
  documentId: string,
  segments: SummarySegment[],
  method: 'extractive' | 'llm' = 'extractive',
  length: SummaryLength = 'medium',
  signal?: AbortSignal,
): Promise<SummarizeResponse> {
  return apiFetch<SummarizeResponse>('/assist/summarize', {
    method: 'POST',
    body: JSON.stringify({
      documentId,
      segments,
      method,
      length,
    }),
    signal,
  });
}
