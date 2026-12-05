import { ApiError, apiFetch, apiRequest } from './api';
import type { SaveResult, VocabularyDraft, VocabularyEntry, VocabularyFilters, VocabularyPage, VocabularySource } from '../types/vocabulary';
import { VOCABULARY_FETCH_LIMIT } from './vocabulary-constants';

const endpoint = '/me/vocabulary';

export function queryString(filters: VocabularyFilters): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value !== '' && value != null) params.set(key, String(value)); });
  return params.toString();
}
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
export const fetchVocabulary = (query: string, token: string, signal: AbortSignal) =>
  apiFetch<VocabularyPage>(`${endpoint}?${query}`, { headers: auth(token), signal });

/** Local metadata filters need the complete matching collection, not just its first API page. */
export async function fetchAllVocabulary(query: string, token: string, signal: AbortSignal): Promise<VocabularyPage> {
  const params = new URLSearchParams(query);
  params.set('limit', String(VOCABULARY_FETCH_LIMIT));
  const items: VocabularyEntry[] = [];
  const ids = new Set<VocabularyEntry['id']>();
  let firstPage: VocabularyPage | undefined;

  do {
    signal.throwIfAborted();
    params.set('skip', String(items.length));
    const page = await fetchVocabulary(params.toString(), token, signal);
    firstPage ??= page;
    // Offset pagination cannot represent a coherent snapshot if entries change between pages.
    if (page.total !== firstPage.total || (!page.items.length && items.length < page.total)) {
      throw new Error('Danh sách đã thay đổi trong lúc tải. Hãy thử lại.');
    }
    for (const entry of page.items) {
      if (ids.has(entry.id)) throw new Error('Danh sách đã thay đổi trong lúc tải. Hãy thử lại.');
      ids.add(entry.id);
      items.push(entry);
    }
  } while (items.length < firstPage.total);

  return { ...firstPage, items, skip: 0, limit: items.length };
}
export const fetchSources = (token: string, signal: AbortSignal) =>
  apiFetch<VocabularySource[]>(`${endpoint}/sources`, { headers: auth(token), signal });
export async function saveVocabulary(draft: VocabularyDraft, token: string, signal: AbortSignal): Promise<SaveResult> {
  const response = await apiRequest(endpoint, { method: 'POST', headers: auth(token), body: JSON.stringify(draft), signal });
  return { entry: await response.json(), created: response.status === 201 };
}
export const updateMeaning = (id: VocabularyEntry['id'], meaning: string | null, token: string, signal: AbortSignal) =>
  apiFetch<VocabularyEntry>(`${endpoint}/${encodeURIComponent(id)}`, {
    method: 'PATCH', headers: auth(token), body: JSON.stringify({ meaning }), signal,
  });
export const restoreWord = (id: VocabularyEntry['id'], token: string, signal: AbortSignal) =>
  apiFetch<VocabularyEntry>(`${endpoint}/${encodeURIComponent(id)}/restore`, { method: 'POST', headers: auth(token), signal });
export function deleteVocabulary(token: string, signal: AbortSignal, id?: string | number, expectedTotal?: number) {
  const target = id === undefined ? endpoint : `${endpoint}/${encodeURIComponent(id)}?undoable=true`;
  const path = expectedTotal === undefined ? target : `${target}?expectedTotal=${expectedTotal}`;
  return apiFetch<void>(path, { method: 'DELETE', headers: auth(token), signal });
}

export function vocabularyError(error: unknown): string {
  if (error instanceof ApiError && error.status === 401) return 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tiếp tục.';
  if (error instanceof ApiError && error.status >= 500) return 'Máy chủ chưa xử lý được thư viện. Hãy thử lại sau.';
  if (error instanceof TypeError) return 'Không kết nối được máy chủ. Thao tác chưa được xác nhận; hãy thử lại.';
  return error instanceof Error ? error.message : 'Không thực hiện được thao tác. Hãy thử lại.';
}
