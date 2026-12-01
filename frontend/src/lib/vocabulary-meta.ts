import { normalizeTerm, type VocabularyEntry } from './vocabulary';

export type MasteryLevel = 'new' | 'practicing' | 'mastered';
export type WordType = 'Danh từ' | 'Động từ' | 'Tính từ' | 'Thuật ngữ' | 'Cụm từ';
export type VocabularySortMode = 'review-first' | 'newest' | 'oldest' | 'alphabetical';
export type VocabularyStatusFilter = 'all' | 'pinned' | MasteryLevel;

export const WORD_TYPES: readonly WordType[] = [
  'Danh từ',
  'Động từ',
  'Tính từ',
  'Thuật ngữ',
  'Cụm từ',
] as const;

export interface VocabularyItemMeta {
  masteryLevel: MasteryLevel;
  isPinned: boolean;
  personalNote: string | null;
  wordType: WordType | null;
  updatedAt: string;
}

export interface EnrichedVocabularyEntry extends VocabularyEntry {
  masteryLevel: MasteryLevel;
  isPinned: boolean;
  personalNote: string | null;
  resolvedWordType: WordType;
}

export interface VocabularySummaryCounts {
  all: number;
  pinned: number;
  new: number;
  practicing: number;
  mastered: number;
}

export interface OrganizeVocabularyOptions {
  q?: string;
  status?: VocabularyStatusFilter;
  wordType?: 'all' | WordType;
  sort?: VocabularySortMode;
}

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

const MASTERY_ORDER: Record<MasteryLevel, number> = {
  new: 0,
  practicing: 1,
  mastered: 2,
};

const viCollator = new Intl.Collator('vi', { sensitivity: 'base', numeric: true });

function isValidMastery(value: unknown): value is MasteryLevel {
  return value === 'new' || value === 'practicing' || value === 'mastered';
}

function isValidWordType(value: unknown): value is WordType {
  return typeof value === 'string' && (WORD_TYPES as readonly string[]).includes(value);
}

/**
 * Suy luận nhẹ nhãn loại từ tiếng Việt từ từ khóa và câu giải nghĩa AI
 * (dùng khi người dùng chưa tự gán loại từ thủ công).
 */
export function inferWordType(term: string, meaning?: string | null): WordType {
  const cleanTerm = term.trim();
  const words = cleanTerm.split(/\s+/).filter(Boolean);
  const lowerMeaning = (meaning ?? '').trim().toLocaleLowerCase('vi');

  if (
    /^(hành động|hoạt động|quá trình thực hiện|làm cho|di chuyển|biểu thị hành động|chỉ hành động|thực hiện việc)/u.test(
      lowerMeaning,
    )
  ) {
    return 'Động từ';
  }

  if (
    /^(tính chất|trạng thái|đặc điểm|có tính|mức độ|chỉ tính chất|mang tính|biểu thị trạng thái)/u.test(
      lowerMeaning,
    )
  ) {
    return 'Tính từ';
  }

  if (
    /^(khả năng|hiện tượng|hợp chất|cơ chế|phương pháp|hệ thống|quá trình|thuật ngữ|khoa học|môn học|phản ứng|enzyme|protein|năng lượng)/u.test(
      lowerMeaning,
    )
  ) {
    return words.length >= 2 || /[a-z]{5,}/i.test(cleanTerm) ? 'Thuật ngữ' : 'Danh từ';
  }

  if (words.length >= 3) {
    return 'Thuật ngữ';
  }

  if (words.length === 2) {
    if (/^(sự|cuộc|niềm|nỗi|cơn|nhà|máy|chất|loài|vùng|tầng|luồng)\b/iu.test(cleanTerm)) {
      return 'Danh từ';
    }
    if (/^(làm|đi|đứng|chạy|bay|phát|tạo|giữ|tìm|thu|đánh|nhận|chuyển|biến)\b/iu.test(cleanTerm)) {
      return 'Động từ';
    }
    return 'Danh từ';
  }

  return 'Danh từ';
}

/**
 * Kho lưu trữ đóng gói thuộc tính học cá nhân (masteryLevel, isPinned, personalNote, wordType)
 * tách biệt theo từng chủ sở hữu (`guest` hoặc `user:<id>`), không ghi đè `meaning` gốc từ AI.
 */
export class VocabularyMetaStore {
  private readonly storageKey: string;

  constructor(storageKey = VOCABULARY_META_KEY) {
    this.storageKey = storageKey;
  }

  private readPayload(): StoredMetaPayload {
    try {
      const raw = localStorage.getItem(this.storageKey);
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

/**
 * Bộ điều phối chuẩn hóa, đếm thống kê, lọc đa trường và sắp xếp từ khó.
 */
export class VocabularyOrganizer {
  static enrichAll(
    entries: VocabularyEntry[],
    metaMap: Record<string, VocabularyItemMeta>,
  ): EnrichedVocabularyEntry[] {
    return entries.map((entry) => {
      const meta = metaMap[String(entry.id)];
      const masteryLevel = meta?.masteryLevel ?? 'new';
      const isPinned = meta?.isPinned ?? false;
      const personalNote = meta?.personalNote ?? null;
      const resolvedWordType = meta?.wordType ?? inferWordType(entry.term, entry.meaning);
      return {
        ...entry,
        masteryLevel,
        isPinned,
        personalNote,
        resolvedWordType,
      };
    });
  }

  static summarize(items: EnrichedVocabularyEntry[]): VocabularySummaryCounts {
    const counts: VocabularySummaryCounts = {
      all: items.length,
      pinned: 0,
      new: 0,
      practicing: 0,
      mastered: 0,
    };
    for (const item of items) {
      if (item.isPinned) counts.pinned += 1;
      counts[item.masteryLevel] += 1;
    }
    return counts;
  }

  static filterAndSort(
    items: EnrichedVocabularyEntry[],
    options: OrganizeVocabularyOptions,
  ): EnrichedVocabularyEntry[] {
    const q = normalizeTerm(options.q ?? '');
    const status = options.status ?? 'all';
    const wordType = options.wordType ?? 'all';
    const sort = options.sort ?? 'review-first';

    const filtered = items.filter((item) => {
      if (status === 'pinned' && !item.isPinned) return false;
      if ((status === 'new' || status === 'practicing' || status === 'mastered') && item.masteryLevel !== status) {
        return false;
      }
      if (wordType !== 'all' && item.resolvedWordType !== wordType) {
        return false;
      }
      if (q) {
        const haystacks = [
          item.term,
          item.meaning ?? '',
          item.contextText,
          item.personalNote ?? '',
        ];
        const matched = haystacks.some((text) => normalizeTerm(text).includes(q));
        if (!matched) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sort === 'review-first') {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        const masteryDiff = MASTERY_ORDER[a.masteryLevel] - MASTERY_ORDER[b.masteryLevel];
        if (masteryDiff !== 0) return masteryDiff;
        return Date.parse(b.createdAt) - Date.parse(a.createdAt) || String(b.id).localeCompare(String(a.id));
      }
      if (sort === 'oldest') {
        return Date.parse(a.createdAt) - Date.parse(b.createdAt) || String(a.id).localeCompare(String(b.id));
      }
      if (sort === 'alphabetical') {
        const cmp = viCollator.compare(a.term, b.term);
        if (cmp !== 0) return cmp;
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      }
      // 'newest'
      return Date.parse(b.createdAt) - Date.parse(a.createdAt) || String(b.id).localeCompare(String(a.id));
    });
  }
}
