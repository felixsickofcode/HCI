import { createContext, useContext } from 'react';
import type { ReadingDocument } from '../lib/document';
import type { WordSelection } from '../lib/assist';

export interface DocumentContextValue {
  document: ReadingDocument | null;
  submitPastedText: (raw: string) => void;
  submitArticle: (title: string, body: string, readingLessonId?: string) => void;
  submitFile: (file: File, signal?: AbortSignal) => Promise<void>;
  clearDocument: () => void;
  toggleHighlight: (documentId: string, selection: WordSelection) => void;
}

export const DocumentContext = createContext<DocumentContextValue | null>(null);

export const useDocument = (): DocumentContextValue => {
  const context = useContext(DocumentContext);
  if (!context) throw new Error('useDocument must be used within a DocumentProvider');
  return context;
};
