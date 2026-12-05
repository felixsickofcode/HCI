import type { SaveResult, VocabularyDraft, VocabularyEntry } from '../types/vocabulary';
import { normalizeTerm, validateDraft } from './vocabulary-validation';

export const VOCABULARY_KEY = 'lexiease:vocabulary:guest:v1';
export const VOCABULARY_CHANGED = 'lexiease:vocabulary-changed';
const MAX_GUEST_ENTRIES = 1000;

function identity(draft: VocabularyDraft): string {
  return JSON.stringify([normalizeTerm(draft.term), normalizeTerm(draft.contextText),
    draft.sourceDocumentId ?? null, draft.contentVersion ?? null,
    draft.segmentId ?? null, draft.start ?? null, draft.end ?? null]);
}

export class CorruptGuestShelfError extends Error {}

interface GuestShelf {
  entries: VocabularyEntry[];
  lastRemoved: VocabularyEntry | null;
}
export function readGuestShelf(): GuestShelf {
  let raw: string | null;
  try { raw = localStorage.getItem(VOCABULARY_KEY); }
  catch { throw new Error('Trình duyệt đang chặn bộ nhớ. Hãy cho phép lưu dữ liệu trang này.'); }
  if (!raw) return { entries: [], lastRemoved: null };
  try {
    const value = JSON.parse(raw);
    if (value.version !== 1 || !Array.isArray(value.entries) || value.entries.length > MAX_GUEST_ENTRIES) throw new Error();
    const ids = new Set<string>();
    for (const entry of [...value.entries, ...(value.lastRemoved == null ? [] : [value.lastRemoved])]) {
      validateDraft(entry);
      if (typeof entry.id !== 'string' || !entry.id || ids.has(entry.id) ||
          typeof entry.createdAt !== 'string' || !Number.isFinite(Date.parse(entry.createdAt))) throw new Error();
      ids.add(entry.id);
    }
    return { entries: value.entries, lastRemoved: value.lastRemoved ?? null };
  } catch {
    throw new CorruptGuestShelfError('Không đọc được thư viện trên máy. Dữ liệu được giữ nguyên; bạn có thể xóa thư viện này để bắt đầu lại.');
  }
}

export function readGuestVocabulary() { return readGuestShelf().entries; }

function writeGuestShelf(shelf: GuestShelf): void {
  try { localStorage.setItem(VOCABULARY_KEY, JSON.stringify({ version: 1, ...shelf })); }
  catch { throw new Error('Chưa lưu được: bộ nhớ trình duyệt đã đầy hoặc bị chặn.'); }
}

// Serialize mutations across tabs where Web Locks are available; never silently overwrite corrupt data.
export async function mutateGuest<T>(action: () => T): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) return navigator.locks.request(VOCABULARY_KEY, action);
  return action();
}
export function quickSaveGuest(draft: VocabularyDraft): SaveResult {
  validateDraft(draft);
  const { entries, lastRemoved } = readGuestShelf();
  const existing = entries.find(entry => identity(entry) === identity(draft));
  if (existing) return { entry: existing, created: false };
  if (entries.length >= MAX_GUEST_ENTRIES) throw new Error('Thư viện đã có 1.000 mục. Hãy xóa bớt từ trước khi lưu thêm.');
  const entry = { ...draft, meaning: draft.meaning?.trim() || null, example: draft.example?.trim() || null,
    id: crypto.randomUUID(), createdAt: new Date().toISOString() };
  writeGuestShelf({ entries: [entry, ...entries],
    lastRemoved: lastRemoved && identity(lastRemoved) === identity(draft) ? null : lastRemoved });
  return { entry, created: true };
}

export function saveGuestVocabulary(draft: VocabularyDraft) { return quickSaveGuest(draft).entry; }

export function updateGuestMeaning(id: VocabularyEntry['id'], meaning: string | null) {
  const shelf = readGuestShelf();
  const entry = shelf.entries.find(word => word.id === id);
  if (!entry) throw new Error('Không tìm thấy từ đã lưu.');
  entry.meaning = meaning?.trim() || null;
  validateDraft(entry);
  writeGuestShelf(shelf);
  return entry;
}

export function restoreGuestWord(id: VocabularyEntry['id']) {
  const shelf = readGuestShelf();
  if (shelf.entries.some(entry => entry.id === id)) return;
  if (shelf.lastRemoved?.id !== id) throw new Error('Từ này không còn để hoàn tác.');
  if (shelf.entries.length >= MAX_GUEST_ENTRIES) throw new Error('Thư viện đã đầy.');
  writeGuestShelf({ entries: [...shelf.entries, shelf.lastRemoved], lastRemoved: null });
}

export function deleteGuestVocabulary(id?: string | number, expectedTotal?: number): void {
  if (id === undefined) {
    if (expectedTotal !== undefined && readGuestVocabulary().length !== expectedTotal)
      throw new Error('Số từ đã thay đổi. Hãy mở lại xác nhận xóa.');
    try { localStorage.removeItem(VOCABULARY_KEY); }
    catch { throw new Error('Không thể xóa dữ liệu trên trình duyệt này.'); }
    return;
  }
  const shelf = readGuestShelf();
  if (shelf.lastRemoved?.id === id) return;
  const entry = shelf.entries.find(word => word.id === id);
  if (!entry) throw new Error('Không tìm thấy từ đã lưu.');
  writeGuestShelf({ entries: shelf.entries.filter(word => word.id !== id), lastRemoved: entry });
}
