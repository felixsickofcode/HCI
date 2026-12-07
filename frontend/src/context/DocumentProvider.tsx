import React, { useCallback, useContext, useMemo, useState } from 'react';
import { extractText } from '../lib/api';
import {
  buildArticleDocument,
  buildFileDocument,
  buildPastedDocument,
  toExtractErrorMessage,
  validateFile,
  validatePastedText,
} from '../lib/document';
import type { ReadingDocument } from '../lib/document';
import { DocumentContext } from './document-context';
import { AuthContext } from './auth-context';
import { toggleDocumentHighlight } from '../lib/document-highlights';
import type { WordSelection } from '../lib/assist';

export interface DocumentProviderProps {
  children: React.ReactNode;
}

export const DocumentProvider: React.FC<DocumentProviderProps> = ({ children }) => {
  const [document, setDocument] = useState<ReadingDocument | null>(null);
  const user = useContext(AuthContext)?.user;

  const submitPastedText = useCallback((raw: string) => {
    const problem = validatePastedText(raw);
    if (problem) throw new Error(problem);
    setDocument(buildPastedDocument(raw));
  }, []);

  const submitArticle = useCallback((title: string, body: string) => {
    const problem = validatePastedText(body);
    if (problem) throw new Error(problem);
    setDocument(buildArticleDocument(title, body));
  }, []);

  const submitFile = useCallback(async (file: File, signal?: AbortSignal) => {
    const problem = validateFile(file);
    if (problem) throw new Error(problem);

    try {
      const result = await extractText(file, signal);
      signal?.throwIfAborted();
      if (result.newAchievements?.length) {
        const achievementTitles: Record<string, string> = {
          pdf_upload_1: 'Tài liệu đầu tiên',
          pdf_upload_5: 'Người khám phá',
          pdf_upload_20: 'Đọc giả bền bỉ',
          pdf_upload_100: 'Nhà sưu tầm tri thức',
          pdf_upload_500: 'Bậc thầy khám phá',
        };
        const title = achievementTitles[result.newAchievements[0]] ?? 'Huy hiệu tài liệu mới';
        if (user) {
          const storageKey = `achievement-badges:${user.id}`;
          try {
            const known = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as string[];
            localStorage.setItem(storageKey, JSON.stringify([...new Set([...known, ...result.newAchievements])]));
          } catch {
            localStorage.setItem(storageKey, JSON.stringify(result.newAchievements));
          }
        }
        window.dispatchEvent(new CustomEvent('gamification-toast', {
          detail: {
            kind: 'achievement',
            title: 'Bạn vừa mở khóa huy hiệu!',
            message: `${title} · ${result.pdfUploadCount ?? 0} PDF đã tải lên${result.awardedXp ? ` · +${result.awardedXp} XP` : ''}`,
            xpGained: result.awardedXp,
          },
        }));
      }
      setDocument(buildFileDocument(file, result));
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
      throw new Error(toExtractErrorMessage(error), { cause: error });
    }
  }, [user]);

  const clearDocument = useCallback(() => {
    setDocument(null);
  }, []);

  const toggleHighlight = useCallback((documentId: string, selection: WordSelection) => {
    setDocument(current => current?.id === documentId ? toggleDocumentHighlight(current, selection) : current);
  }, []);

  const value = useMemo(
    () => ({
      document,
      submitPastedText,
      submitArticle,
      submitFile,
      clearDocument,
      toggleHighlight,
    }),
    [document, submitPastedText, submitArticle, submitFile, clearDocument, toggleHighlight],
  );

  return <DocumentContext.Provider value={value}>{children}</DocumentContext.Provider>;
};
