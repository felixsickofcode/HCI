import type { VocabularyEntry, VocabularyItemMeta } from '../types/vocabulary';
import { isValidMastery, isValidWordType } from './vocabulary-validation';

export const VOCABULARY_META_KEY = 'lexiease:vocabulary:meta:v1';
export const VOCABULARY_META_CHANGED = 'lexiease:vocabulary-meta-changed';

interface StoredMetaPayload {
  version: 1;
  owners: Record<string, Record<string, VocabularyItemMeta>>;
}

const DEFAULT_META: Omit<VocabularyItemMeta, 'updatedAt'> = {
  masteryLevel: 'new',
  isPinned: false,
  personalNote: null,
  wordType: null,
};

/**
 * Kho lưu trữ đóng gói thuộc tính học cá nhân (masteryLevel, isPinned, personalNote, wordType)
 * tách biệt theo từng chủ sở hữu (`guest` hoặc `user:<id>`), không ghi đè `meaning` gốc từ AI.
 */
export class VocabularyMetaStore {
  private readonly storageKey: string;

  constructor(storageKey = VOCABULARY_META_KEY) {
    this.storageKey = storageKey;
  }

  // A primitive snapshot keeps useSyncExternalStore stable between writes.
  getSnapshot(): string | null {
    try { return localStorage.getItem(this.storageKey); }
    catch { return null; }
  }

  private readPayload(): StoredMetaPayload {
    try {
      const raw = this.getSnapshot();
      if (!raw) return { version: 1, owners: {} };
      const parsed = JSON.parse(raw) as Partial<StoredMetaPayload>;
      if (parsed?.version !== 1 || typeof parsed.owners !== 'object' || parsed.owners === null) {
        return { version: 1, owners: {} };
      }
      return { version: 1, owners: parsed.owners };
    } catch {
      return { version: 1, owners: {} };
    }
  }

  private writePayload(payload: StoredMetaPayload): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(payload));
    } catch {
      throw new Error('Chưa lưu được thay đổi: bộ nhớ trình duyệt đã đầy hoặc bị chặn.');
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(VOCABULARY_META_CHANGED));
    }
  }

  getOwnerMap(ownerKey: string): Record<string, VocabularyItemMeta> {
    if (!ownerKey || ownerKey === 'pending') return {};
    const payload = this.readPayload();
    const rawMap = payload.owners[ownerKey];
    if (!rawMap || typeof rawMap !== 'object') return {};

    const sanitized: Record<string, VocabularyItemMeta> = {};
    for (const [id, item] of Object.entries(rawMap)) {
      if (!item || typeof item !== 'object') continue;
      sanitized[id] = {
        masteryLevel: isValidMastery(item.masteryLevel) ? item.masteryLevel : DEFAULT_META.masteryLevel,
        isPinned: Boolean(item.isPinned),
        personalNote: typeof item.personalNote === 'string' && item.personalNote.trim()
          ? item.personalNote.trim().slice(0, 2000)
          : null,
        wordType: isValidWordType(item.wordType) ? item.wordType : null,
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : '',
      };
    }
    return sanitized;
  }

  getItem(ownerKey: string, entryId: VocabularyEntry['id']): VocabularyItemMeta {
    const map = this.getOwnerMap(ownerKey);
    return map[String(entryId)] ?? { ...DEFAULT_META, updatedAt: '' };
  }

  updateItem(
    ownerKey: string,
    entryId: VocabularyEntry['id'],
    patch: Partial<Omit<VocabularyItemMeta, 'updatedAt'>>,
  ): VocabularyItemMeta {
    if (!ownerKey || ownerKey === 'pending') {
      throw new Error('Phiên người dùng chưa sẵn sàng.');
    }
    if (patch.personalNote != null && patch.personalNote.length > 2000) {
      throw new Error('Ghi chú cá nhân tối đa 2.000 ký tự.');
    }
    const payload = this.readPayload();
    const ownerMap = { ...(payload.owners[ownerKey] ?? {}) };
    const key = String(entryId);
    const current = this.getItem(ownerKey, entryId);
    const next: VocabularyItemMeta = {
      masteryLevel: patch.masteryLevel !== undefined && isValidMastery(patch.masteryLevel)
        ? patch.masteryLevel
        : current.masteryLevel,
      isPinned: patch.isPinned !== undefined ? Boolean(patch.isPinned) : current.isPinned,
      personalNote: patch.personalNote !== undefined
        ? (patch.personalNote?.trim() ? patch.personalNote.trim() : null)
        : current.personalNote,
      wordType: patch.wordType !== undefined
        ? (isValidWordType(patch.wordType) ? patch.wordType : null)
        : current.wordType,
      updatedAt: new Date().toISOString(),
    };
    ownerMap[key] = next;
    payload.owners[ownerKey] = ownerMap;
    this.writePayload(payload);
    return next;
  }

  clearOwner(ownerKey: string): void {
    if (!ownerKey || ownerKey === 'pending') return;
    const payload = this.readPayload();
    if (!(ownerKey in payload.owners)) return;
    const nextOwners = { ...payload.owners };
    delete nextOwners[ownerKey];
    this.writePayload({ version: 1, owners: nextOwners });
  }
}

export const vocabularyMetaStore = new VocabularyMetaStore();
