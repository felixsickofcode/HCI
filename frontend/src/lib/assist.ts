import { apiFetch } from './api';

export interface WordSelection {
  segmentId: string;
  contextText: string;
  selectedText: string;
  start: number;
  end: number;
  rect: { left: number; top: number; bottom: number };
}

export interface ExplanationResponse {
  documentId: string;
  contentVersion: string;
  segmentId: string;
  start: number;
  end: number;
  term: string;
  meaning: string;
  example: string;
  cached: boolean;
}

function fallbackDigestHex(bytes: Uint8Array): string {
  // Deterministic 256-bit FNV-1a-derived fallback when crypto.subtle is unavailable (non-localhost HTTP).
  const seeds = [0x811c9dc5, 0x9e3779b1, 0x85ebca6b, 0xc2b2ae35, 0x27d4eb2f, 0x165667b1, 0xd3a2646c, 0x9e3779b9];
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    for (let s = 0; s < seeds.length; s += 1) {
      seeds[s] = Math.imul(seeds[s] ^ (b + s * 31), 0x01000193) >>> 0;
    }
  }
  return seeds.map((v) => v.toString(16).padStart(8, '0')).join('');
}

export async function contentVersion(blocks: Array<{ id: string; text: string }>): Promise<string> {
  const source = JSON.stringify(blocks.map((block) => [block.id, block.text]));
  const bytes = new TextEncoder().encode(source);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  return fallbackDigestHex(bytes);
}

const CACHE_LIMIT = 100;
/** Nghĩa đã tra trong phiên, để bấm tra lại hoặc lưu từ không tốn thêm lượt gọi Groq. */
const explanationCache = new Map<string, ExplanationResponse>();

export const explainWord = async (
  data: Omit<ExplanationResponse, 'term' | 'meaning' | 'example' | 'cached'> & {
    contextText: string;
    selectedText: string;
  },
  signal: AbortSignal,
) => {
  const key = JSON.stringify([data.documentId, data.contentVersion, data.segmentId, data.start, data.end, data.selectedText]);
  const hit = explanationCache.get(key);
  if (hit) return hit;
  const response = await apiFetch<ExplanationResponse>('/assist/explain', {
    method: 'POST',
    body: JSON.stringify(data),
    signal,
  });
  const oldest = explanationCache.keys().next();
  if (explanationCache.size >= CACHE_LIMIT && !oldest.done) explanationCache.delete(oldest.value);
  explanationCache.set(key, response);
  return response;
};
