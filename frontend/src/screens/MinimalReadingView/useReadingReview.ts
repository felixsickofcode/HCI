import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReadingBlock, ReadingDocument } from '../../lib/document';
import { generateReadingQuestions, prepareReadingQuestions, type ReadingQuestionsInput } from '../../lib/reading-questions';
import { loadSessionEnvelope, saveSessionEnvelope } from '../../lib/reading-session';
import {
  advanceReview,
  beginRetry,
  confirmAnswer,
  currentQuestionState,
  loadReviewRecord,
  persistReviewRecord,
  reviewSummary,
  selectReviewQuestions,
  setChoice,
  skipCurrent,
  startReviewRecord,
  validateBank,
  recordSupport,
} from '../../lib/reading-review';
import type {
  QuestionBank,
  ReviewRecord,
  ReviewSupport,
  ReviewSummary,
} from '../../lib/reading-review';
import type { ReadingSession, SessionStorageLike } from '../../lib/reading-session';

export type ReviewBankStatus = 'reading' | 'confirm' | 'loading' | 'error' | 'partial' | 'ready';

export interface UseReadingReviewParams {
  doc: ReadingDocument | null;
  blocks: ReadingBlock[];
  /** Phiên đọc hiện tại: lấy tín hiệu để chọn câu và để đối chiếu khi khôi phục. */
  session: ReadingSession | null;
  contentVersion: string | null;
  userId: string | number | null;
  storage?: SessionStorageLike;
}

export interface ReadingReviewApi {
  status: ReviewBankStatus;
  error: string;
  scope: ReadingQuestionsInput | null;
  signedIn: boolean;
  confirmReading: () => void;
  cancelGeneration: () => void;
  generate: () => Promise<void>;
  bank: QuestionBank | null;
  record: ReviewRecord | null;
  summary: ReviewSummary | null;
  /** Câu đang hiển thị theo máy trạng thái (câu thử lại hoặc câu hiện tại). */
  displayQuestionId: string | null;
  /** Chốt bộ câu khi bắt đầu lượt ôn; lượt đang dở thì tiếp tục câu hiện tại. */
  beginOrResume: () => void;
  /** Ôn lại từ đầu: tạo lượt mới với bộ câu chọn lại từ tín hiệu hiện tại. */
  restart: () => void;
  selectChoice: (choiceId: string | null) => void;
  confirmChoice: (choiceId: string) => void;
  retry: () => void;
  skip: () => void;
  next: () => void;
  recordSupportUsed: (support: ReviewSupport) => void;
}

const defaultStorage = (): SessionStorageLike => {
  try {
    if (typeof sessionStorage !== 'undefined') return sessionStorage;
  } catch {
    /* storage bị chặn */
  }
  const memory = new Map<string, string>();
  return {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => {
      memory.set(key, value);
    },
    removeItem: (key) => {
      memory.delete(key);
    },
  };
};

// Điều phối lượt ôn: giải ngân hàng theo bài + phiên bản nội dung, chốt bộ câu,
// ghi từng lần làm và khôi phục tiến độ khi mở lại bảng ôn cùng phiên.
export function useReadingReview({
  doc,
  blocks,
  session,
  contentVersion,
  userId,
  storage,
}: UseReadingReviewParams): ReadingReviewApi {
  const [savedReview, setSavedReview] = useState<{ sessionId: string; userId: string | number | null; record: ReviewRecord } | null>(null);
  const sessionId = session?.documentId === doc?.id && session?.contentVersion === contentVersion ? session?.sessionId : undefined;
  const record = savedReview && savedReview.sessionId === sessionId && savedReview.userId === userId ? savedReview.record : null;
  const setRecord = useCallback((update: (current: ReviewRecord | null) => ReviewRecord | null) => {
    if (!sessionId) return;
    setSavedReview((saved) => {
      const current = saved?.sessionId === sessionId && saved.userId === userId ? saved.record : null;
      const next = update(current);
      return next === current ? saved : next && { sessionId, userId, record: next };
    });
  }, [sessionId, userId]);
  // Mặc định giữ nguyên identity giữa các render để effect không khởi lại.
  const [fallbackStorage] = useState(defaultStorage);
  const resolvedStorage = storage ?? fallbackStorage;
  const blocksRef = useRef(blocks);
  useEffect(() => {
    blocksRef.current = blocks;
  }, [blocks]);

  const [generated, setGenerated] = useState<{ sessionId: string; userId: string | number | null; bank: QuestionBank } | null>(null);
  const [consent, setConsent] = useState<{ sessionId: string; userId: string | number | null; readingCompletedAt: number; acceptedAt?: number } | null>(null);
  const [requestState, setRequestState] = useState<{ sessionId: string; loading: boolean; error: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bank = generated && generated.sessionId === sessionId && generated.userId === userId ? generated.bank : null;
  const validatedBank = useMemo(() => bank && ({ ...bank, questions: validateBank(bank, blocks).questions }), [bank, blocks]);
  const liveScope = useMemo(() => session && session.documentId === doc?.id && contentVersion === session.contentVersion
    ? prepareReadingQuestions(blocks, session, doc?.highlights) : null, [blocks, session, doc?.id, doc?.highlights, contentVersion]);
  const scope = bank?.sourcePlan ?? liveScope;
  const loading = requestState && requestState.sessionId === sessionId && requestState.loading;
  const error = requestState && requestState.sessionId === sessionId ? requestState.error : '';
  const completedReading = Boolean(sessionId && consent?.sessionId === sessionId && consent.userId === userId);
  const status: ReviewBankStatus = !completedReading ? 'reading' : loading ? 'loading'
    : bank ? (record || bank.questions.length === 10 ? 'ready' : 'partial') : error ? 'error' : 'confirm';

  useEffect(() => {
    return () => { abortRef.current?.abort(); abortRef.current = null; };
  }, [sessionId, userId, contentVersion]);

  useEffect(() => {
    if (!sessionId || !session || !doc) return;
    const envelope = loadSessionEnvelope(resolvedStorage);
    if (envelope?.userId !== userId || envelope.session.sessionId !== sessionId) return;
    const savedConsent = envelope.questionConsent;
    if (savedConsent?.promptVersion !== 'reading_questions_v2' || !Number.isFinite(savedConsent.readingCompletedAt)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Restore the external tab snapshot once per session.
    setConsent({ sessionId, userId, readingCompletedAt: savedConsent.readingCompletedAt, acceptedAt: savedConsent.acceptedAt });
    const saved = envelope.questionBank as QuestionBank | undefined;
    try {
      if (savedConsent.acceptedAt && saved?.generation?.promptVersion === 'reading_questions_v2'
        && saved.articleId === doc.id && saved.contentVersion === contentVersion) {
        const checked = { ...saved, questions: validateBank(saved, blocks).questions };
        // Restore the external tab snapshot after the async session key is known.
        setGenerated({ sessionId, userId, bank: checked });
      }
    } catch { /* Ignore corrupt saved questions. */ }
  // Restore once per session, so reading signals cannot replace a frozen bank.
  // userId cần trong deps: sau khi tải lại trang, /auth/me trả về sau lần chạy đầu với userId null.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, resolvedStorage, userId]);

  const saveConsent = useCallback((value: { readingCompletedAt: number; acceptedAt?: number }) => {
    if (!session) return;
    setConsent({ sessionId: session.sessionId, userId, ...value });
    const previous = loadSessionEnvelope(resolvedStorage);
    const same = previous?.session.sessionId === session.sessionId && previous.userId === userId;
    saveSessionEnvelope(resolvedStorage, {
      ...(same ? previous : {}), schemaVersion: 1, userId, session,
      questionConsent: { ...value, promptVersion: 'reading_questions_v2' },
    });
  }, [session, resolvedStorage, userId]);

  const confirmReading = useCallback(() => {
    if (session) saveConsent({ readingCompletedAt: Date.now() });
  }, [session, saveConsent]);

  const cancelGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (sessionId) setRequestState({ sessionId, loading: false, error: '' });
  }, [sessionId]);

  const generate = useCallback(async () => {
    if (!completedReading || !scope?.segments.length || !session || userId === null || abortRef.current) return;
    saveConsent({ readingCompletedAt: consent!.readingCompletedAt, acceptedAt: Date.now() });
    const controller = new AbortController();
    abortRef.current = controller;
    const snapshot = session;
    setRequestState({ sessionId: snapshot.sessionId, loading: true, error: '' });
    try {
      const nextBank = await generateReadingQuestions(scope, blocks, controller.signal, bank ?? undefined);
      if (controller.signal.aborted) return;
      const nextRecord = nextBank.questions.length === 10
        ? startReviewRecord(nextBank, selectReviewQuestions(nextBank, snapshot.segments, blocks)) : null;
      setGenerated({ sessionId: snapshot.sessionId, userId, bank: nextBank });
      setRecord(() => nextRecord);
      persistReviewRecord(resolvedStorage, snapshot, nextRecord, userId, nextBank);
      setRequestState({ sessionId: snapshot.sessionId, loading: false, error: '' });
    } catch (cause) {
      if (!controller.signal.aborted) setRequestState({ sessionId: snapshot.sessionId, loading: false,
        error: cause instanceof Error ? cause.message : 'Không thể tạo câu hỏi. Hãy thử lại.' });
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }, [completedReading, consent, saveConsent, scope, session, userId, blocks, setRecord, resolvedStorage, bank]);

  const persist = useCallback(
    (next: ReviewRecord) => {
      if (!session || !doc) return;
      persistReviewRecord(resolvedStorage, session, next, userId, bank ?? undefined);
    },
    [doc, session, resolvedStorage, userId, bank],
  );

  // Khôi phục tiến độ lượt ôn cùng phiên (mở lại bảng ôn tiếp tục câu hiện tại).
  const restoreAttempted = useRef<string | null>(null);
  useEffect(() => {
    if (!['ready', 'partial'].includes(status) || !validatedBank || !session || !doc) return;
    const key = `${doc.id}:${session.sessionId}:${validatedBank.contentVersion}`;
    if (restoreAttempted.current === key) return;
    restoreAttempted.current = key;
    setRecord((current) => {
      if (current) return current;
      return loadReviewRecord(resolvedStorage, validatedBank, doc.id, session);
    });
  }, [status, validatedBank, session, doc, resolvedStorage, setRecord]);

  const beginOrResume = useCallback(() => {
    if (!completedReading || !consent?.acceptedAt || !['ready', 'partial'].includes(status)
      || !validatedBank?.questions.length || !session) return;
    setRecord((current) => {
      // Lượt đang chạy thì tiếp tục câu hiện tại; lượt đã kết thúc giữ tóm tắt,
      // muốn làm lại thì bấm "Ôn lại từ đầu".
      if (current) return current;
      const selected = selectReviewQuestions(validatedBank, session.segments, blocksRef.current);
      const next = startReviewRecord(validatedBank, selected);
      persist(next);
      return next;
    });
  }, [persist, session, status, validatedBank, setRecord, completedReading, consent?.acceptedAt]);

  const restart = useCallback(() => {
    cancelGeneration();
    setSavedReview(null);
    setGenerated(null);
    if (session) persistReviewRecord(resolvedStorage, session, null, userId);
  }, [session, resolvedStorage, userId, cancelGeneration]);

  const selectChoice = useCallback(
    (choiceId: string | null) => {
      setRecord((current) => {
        if (!current) return current;
        const next = setChoice(current, choiceId);
        persist(next);
        return next;
      });
    },
    [persist, setRecord],
  );

  const confirmChoice = useCallback(
    (choiceId: string) => {
      if (!validatedBank) return;
      setRecord((current) => {
        if (!current) return current;
        const result = confirmAnswer(current, validatedBank, choiceId);
        if (!result) return current;
        persist(result.record);
        return result.record;
      });
    },
    [persist, validatedBank, setRecord],
  );

  const retry = useCallback(() => {
    if (!validatedBank) return;
    setRecord((current) => {
      if (!current) return current;
      const next = beginRetry(current, validatedBank);
      persist(next);
      return next;
    });
  }, [persist, validatedBank, setRecord]);

  const skip = useCallback(() => {
    if (!validatedBank) return;
    setRecord((current) => {
      if (!current) return current;
      const next = skipCurrent(current, validatedBank);
      persist(next);
      return next;
    });
  }, [persist, validatedBank, setRecord]);

  const next = useCallback(() => {
    setRecord((current) => {
      if (!current) return current;
      const nextRecord = advanceReview(current);
      persist(nextRecord);
      return nextRecord;
    });
  }, [persist, setRecord]);

  const recordSupportUsed = useCallback(
    (support: ReviewSupport) => {
      setRecord((current) => {
        if (!current) return current;
        const next = recordSupport(current, support);
        if (next === current) return current;
        persist(next);
        return next;
      });
    },
    [persist, setRecord],
  );

  const summary = useMemo(() => {
    if (!record || !validatedBank) return null;
    return reviewSummary(record, validatedBank, session?.segments ?? {});
  }, [record, validatedBank, session?.segments]);

  // Lưu giữ câu hiện tại cho panel: câu đang hiển thị theo máy trạng thái.
  const displayQuestionId = record && validatedBank
    ? currentQuestionState(record, validatedBank)?.question.id ?? null
    : null;

  return {
    status,
    error,
    scope,
    signedIn: userId !== null,
    confirmReading,
    cancelGeneration,
    generate,
    // Ngân hàng đã lọc câu đạt chuẩn; câu bị loại không hiện trong lượt ôn.
    bank: validatedBank,
    record,
    summary,
    displayQuestionId,
    beginOrResume,
    restart,
    selectChoice,
    confirmChoice,
    retry,
    skip,
    next,
    recordSupportUsed,
  };
}

export type { ReviewRecord };
