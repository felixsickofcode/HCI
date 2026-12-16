import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { extractText } from '../lib/api';
import { BADGE_INFO, isAchievementNotificationsEnabled } from '../data/achievements';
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

const READING_DOC_STORAGE_KEY = 'lexiease:reading-document';

const readStoredDocument = (): ReadingDocument | null => {
  try {
    const raw = sessionStorage.getItem(READING_DOC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ReadingDocument;
    return parsed.blocks?.length ? parsed : null;
  } catch {
    return null;
  }
};

export const DocumentProvider: React.FC<DocumentProviderProps> = ({ children }) => {
  const [document, setDocument] = useState<ReadingDocument | null>(() => readStoredDocument());
  const user = useContext(AuthContext)?.user;

  // Reload trang không mất bài đọc: lưu vào sessionStorage (cùng tab), khôi phục khi mount lại.
  // `originalFile` là File nên không serialize được — sau reload chỉ mất chế độ xem tài liệu gốc.
  useEffect(() => {
    try {
      if (!document) {
        sessionStorage.removeItem(READING_DOC_STORAGE_KEY);
      } else {
        const restorable: ReadingDocument = { ...document };
        delete restorable.originalFile;
        sessionStorage.setItem(READING_DOC_STORAGE_KEY, JSON.stringify(restorable));
      }
    } catch {
      // sessionStorage bị chặn hoặc quá hạn mức: bỏ qua, reload mất bài đọc như trước
    }
  }, [document]);

  const submitPastedText = useCallback((raw: string) => {
    const problem = validatePastedText(raw);
    if (problem) throw new Error(problem);
    setDocument(buildPastedDocument(raw));
  }, []);

  const submitArticle = useCallback((title: string, body: string, readingLessonId?: string) => {
    const problem = validatePastedText(body);
    if (problem) throw new Error(problem);
    setDocument(buildArticleDocument(title, body, readingLessonId));
  }, []);

  const submitFile = useCallback(async (file: File, signal?: AbortSignal) => {
    const problem = validateFile(file);
    if (problem) throw new Error(problem);

    try {
      const result = await extractText(file, signal);
      signal?.throwIfAborted();
      if (result.newAchievements?.length) {
        const title = BADGE_INFO[result.newAchievements[0]]?.title ?? 'Huy hiệu tài liệu mới';
        if (user) {
          const storageKey = `achievement-badges:${user.id}`;
          try {
            const parsed: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
            const known = Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
            localStorage.setItem(storageKey, JSON.stringify([...new Set([...known, ...result.newAchievements])]));
          } catch {
            // ignore storage errors
          }
        }
        if (isAchievementNotificationsEnabled()) {
          try {
            localStorage.setItem('lexiease:nav-dot:achievement', '1');
            window.dispatchEvent(new Event('lexiease:nav-badges-changed'));
          } catch {
            // ignore storage errors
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
