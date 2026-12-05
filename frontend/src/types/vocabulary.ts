import type { DocumentSource } from '../lib/document';

export interface VocabularyDraft {
  term: string;
  meaning?: string | null;
  example?: string | null;
  contextText: string;
  sourceDocumentId?: string | null;
  sourceTitle?: string | null;
  sourceKind?: DocumentSource | null;
  contentVersion?: string | null;
  segmentId?: string | null;
  start?: number | null;
  end?: number | null;
}
export interface VocabularyEntry extends VocabularyDraft {
  id: number | string;
  createdAt: string;
}

/** Parameters understood by the vocabulary API and guest collection query. */
export interface VocabularyFilters {
  q?: string;
  sourceDocumentId?: string;
  from?: string;
  to?: string;
  skip?: number;
  limit?: number;
}
export interface SaveResult {
  entry: VocabularyEntry;
  created: boolean;
}

export interface VocabularyPage {
  libraryTotal: number;
  lastRemoved: Pick<VocabularyEntry, 'id' | 'term'> | null;
  items: VocabularyEntry[];
  total: number;
  skip: number;
  limit: number;
}

export interface VocabularySource {
  sourceDocumentId: string;
  sourceTitle: string;
}

export type MasteryLevel = 'new' | 'practicing' | 'mastered';
export type WordType = 'Danh từ' | 'Động từ' | 'Tính từ' | 'Thuật ngữ' | 'Cụm từ';
export type VocabularySortMode = 'review-first' | 'newest' | 'oldest' | 'alphabetical';
export type VocabularyStatusFilter = 'all' | 'pinned' | MasteryLevel;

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
export type VocabularyId = VocabularyEntry['id'];

/** Client-side controls, including filters backed by local personal metadata. */
export interface VocabularyViewFilters {
  search: string;
  status: VocabularyStatusFilter;
  wordType: 'all' | WordType;
  sort: VocabularySortMode;
  from: string;
  to: string;
}

export type MutationResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; cancelled?: boolean };
