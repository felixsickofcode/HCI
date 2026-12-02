import type { MasteryLevel, VocabularyDraft, VocabularyFilters, WordType } from '../types/vocabulary';
import { WORD_TYPES } from './vocabulary-constants';

export const normalizeTerm = (text: string) => text.normalize('NFC').toLowerCase().trim().replace(/\s+/gu, ' ');
export function validateDraft(draft: VocabularyDraft): void {
  if (typeof draft?.term !== 'string' || !draft.term.trim() || draft.term.length > 120 ||
      typeof draft.contextText !== 'string' || !draft.contextText.trim() || draft.contextText.length > 4000) {
    throw new Error('Chọn từ/cụm từ tối đa 120 ký tự trong đoạn ngữ cảnh tối đa 4.000 ký tự.');
  }
  const limits = { meaning: 2000, example: 2000, sourceDocumentId: 200, sourceTitle: 300, segmentId: 100 } as const;
  for (const [key, max] of Object.entries(limits)) {
    const value = draft[key as keyof typeof limits];
    if (value != null && (typeof value !== 'string' || value.length > max ||
        (!['meaning', 'example'].includes(key) && !value.length))) throw new Error('Dữ liệu từ đã lưu không hợp lệ.');
  }
  for (const value of Object.values(draft)) {
    if (typeof value === 'string' && (value.includes('\0') || (/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(value)))) {
      throw new Error('Văn bản chứa ký tự không hợp lệ.');
    }
  }
  if (draft.sourceKind != null && !['paste', 'pdf', 'image', 'word'].includes(draft.sourceKind)) throw new Error('Nguồn không hợp lệ.');
  if (draft.contentVersion != null && !/^[a-f0-9]{64}$/.test(draft.contentVersion)) throw new Error('Phiên bản nội dung không hợp lệ.');
  if ([draft.segmentId, draft.start, draft.end].some(v => v != null)) {
    const { start, end } = draft;
    if (!draft.segmentId || !Number.isInteger(start) || !Number.isInteger(end) ||
        start! < 0 || end! <= start! || end! > draft.contextText.length ||
        draft.contextText.slice(start!, end!) !== draft.term) throw new Error('Vị trí từ không khớp đoạn văn.');
  }
}


// End date is inclusive in the UI, exclusive in the API, using the user's local timezone.
export function dateBounds(from: string, to: string): Pick<VocabularyFilters, 'from' | 'to'> {
  const start = from ? new Date(`${from}T00:00:00`) : undefined;
  const end = to ? new Date(`${to}T00:00:00`) : undefined;
  if (end) end.setDate(end.getDate() + 1);
  if ((start && !Number.isFinite(+start)) || (end && !Number.isFinite(+end)) || (start && end && start >= end)) {
    throw new Error('Khoảng ngày không hợp lệ. Ngày kết thúc phải từ ngày bắt đầu trở đi.');
  }
  return { from: start?.toISOString(), to: end?.toISOString() };
}

export function isValidMastery(value: unknown): value is MasteryLevel {
  return value === 'new' || value === 'practicing' || value === 'mastered';
}

export function isValidWordType(value: unknown): value is WordType {
  return typeof value === 'string' && (WORD_TYPES as readonly string[]).includes(value);
}
