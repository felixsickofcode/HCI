import type {
  EnrichedVocabularyEntry, MasteryLevel, OrganizeVocabularyOptions, VocabularyEntry,
  VocabularyFilters, VocabularyItemMeta, VocabularyPage, VocabularySource,
  VocabularySummaryCounts, WordType,
} from '../types/vocabulary';
import { normalizeTerm } from './vocabulary-validation';

const MASTERY_ORDER: Record<MasteryLevel, number> = {
  new: 0,
  practicing: 1,
  mastered: 2,
};

const viCollator = new Intl.Collator('vi', { sensitivity: 'base', numeric: true });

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

export function filterGuestVocabulary(entries: VocabularyEntry[], filters: VocabularyFilters, lastRemoved: VocabularyEntry | null = null): VocabularyPage {
  const q = normalizeTerm(filters.q ?? '');
  const filtered = entries.filter(entry => (!q || normalizeTerm(entry.term).includes(q)) &&
    (!filters.sourceDocumentId || entry.sourceDocumentId === filters.sourceDocumentId) &&
    (!filters.from || Date.parse(entry.createdAt) >= Date.parse(filters.from)) &&
    (!filters.to || Date.parse(entry.createdAt) < Date.parse(filters.to)))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || String(b.id).localeCompare(String(a.id)));
  const skip = filters.skip ?? 0, limit = filters.limit ?? 20;
  return { libraryTotal: entries.length, lastRemoved, items: filtered.slice(skip, skip + limit), total: filtered.length, skip, limit };
}
export function guestSources(entries: VocabularyEntry[]): VocabularySource[] {
  return [...new Map(entries.filter(e => e.sourceDocumentId).map(e => [e.sourceDocumentId!, {
    sourceDocumentId: e.sourceDocumentId!, sourceTitle: e.sourceTitle || 'Tài liệu không có tên',
  }])).values()];
}

export function enrichAll(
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

export function summarize(items: EnrichedVocabularyEntry[]): VocabularySummaryCounts {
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

export function filterAndSort(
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
