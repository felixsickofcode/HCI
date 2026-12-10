export type WordReadingOutcome = 'matched' | 'not_matched' | 'unclear';

export interface WordPracticeItem {
  id: string;
  word: string;
}

export interface WordPracticeCatalog {
  lessonId: string;
  chapterId: string;
  contentVersion: string;
  items: WordPracticeItem[];
  learningItems?: Array<{ id: string; step: number; index: number; kind: string }>;
}

export interface WordReadingResult {
  attemptId: string;
  itemId: string;
  transcript: string;
  outcome: WordReadingOutcome;
  provider: string;
  model: string;
}

export interface WordReadingSpeechInput {
  sessionId: string;
  lessonId: string;
  itemId: string;
  attemptId: string;
  audio: Blob;
}

export interface WordReadingInitialResult {
  outcome?: WordReadingOutcome;
  transcript?: string;
  skipped?: boolean;
}

export type WordReadingAction = 'listened' | 'skipped' | 'review_requested';

export type RecordWordReadingAction = (
  itemId: string,
  actionType: WordReadingAction,
  payload?: Record<string, unknown>,
) => void | Promise<void>;
