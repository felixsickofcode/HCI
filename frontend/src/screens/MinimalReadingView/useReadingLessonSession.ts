import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/api';
import {
  completeLearningSession, createLearningSession, getActiveLearningSession, getLearningSession,
  recordLearningAction, type LearningAction, type LearningActionType, type LearningItemResult,
  type LearningOutcomeRecord, type LearningSession,
} from '../../lib/learning-results';
import type { ReadingLesson } from '../../lib/reading-lessons';
import { learningProgress } from '../../lib/learning-progress';
import { resolveReviewIntent } from '../../lib/learning-review';

const STORAGE_PREFIX = 'lexiease:reading:session:';
interface Stored { session: LearningSession; pending: LearningAction | null; restartId?: string | null; restartScope?: string[] }

function readStored(key: string, lesson: ReadingLesson): Stored | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Stored | null;
    return data?.session?.lessonId === lesson.id && data.session.contentVersion === lesson.contentVersion
      && Array.isArray(data.session.items) ? data : null;
  } catch { return null; }
}

export function newSession(lesson: ReadingLesson, reviewItemIds?: string[]): LearningSession {
  const now = new Date().toISOString();
  const items: LearningItemResult[] = [
    ...lesson.sentences.map(item => ({ itemId: item.id, target: item.text, kind: 'sentence_reading', step: 5 })),
    ...lesson.questions.map(item => ({ itemId: item.id, target: item.answer, kind: 'reading_question', step: 4 })),
  ].map(item => ({ ...item, status: 'not_started', attemptCount: 0, listenCount: 0,
    automaticListenCount: 0, skipCount: 0, technicalErrorCount: 0, reviewRequested: false,
    firstResult: null, latestResult: null, latestValidResult: null, lastError: null, updatedAt: now }));
  const selected = reviewItemIds ? items.filter(item => reviewItemIds.includes(item.itemId)) : items;
  return { sessionId: crypto.randomUUID(), lessonId: lesson.id, chapterId: 'reading-library', contentVersion: lesson.contentVersion,
    status: 'in_progress', currentStep: selected[0]?.step ?? 5, currentItemId: selected[0]?.itemId ?? null,
    startedAt: now, updatedAt: now, finishedAt: null, items: selected, reviewItemIds,
    support: { words: [], passageListenCount: 0, sourceReviewCount: 0, explainCount: 0 } };
}

function guestAction(session: LearningSession, action: LearningAction, lesson: ReadingLesson): LearningSession {
  const supportAction = ['review_requested', 'word_explained', 'word_selected', 'passage_listened', 'source_reviewed', 'review_feedback'].includes(action.actionType);
  if (session.status !== 'in_progress' && !supportAction) throw new Error('Lượt luyện đã kết thúc. Bạn hãy chọn Luyện lại bài.');
  const now = new Date().toISOString();
  const items = session.items.map(original => {
    if (original.itemId !== (action.actionType === 'source_reviewed' ? action.payload.sourceItemId ?? action.itemId : action.itemId)) return original;
    const item = { ...original, updatedAt: now };
    if (action.actionType === 'skipped') { item.status = 'skipped'; item.skipCount += 1; }
    if (action.actionType === 'listened') item.listenCount += 1;
    if (action.actionType === 'review_requested') { item.reviewRequested = action.payload.requested !== false; item.reviewUpdatedAt = now; }
    if (action.actionType === 'answer_submitted') {
      const question = lesson.questions.find(question => question.id === item.itemId);
      if (!question || !question.options.includes(String(action.payload.choice))) throw new Error('Bạn hãy chọn đáp án trong câu hỏi.');
      const result: LearningOutcomeRecord = { actionId: action.actionId, recordedAt: now,
        outcome: action.payload.choice === question.answer ? 'correct' : 'incorrect', answer: { choice: String(action.payload.choice) } };
      item.attemptCount += 1; item.firstResult ??= result; item.latestResult = result; item.latestValidResult = result;
      item.firstValidResult ??= result;
      item.status = result.outcome === 'correct' ? 'completed' : 'in_progress';
      if (result.outcome === 'correct') resolveReviewIntent(item, now);
    }
    return item;
  });
  const support = structuredClone(session.support ?? { words: [], passageListenCount: 0, sourceReviewCount: 0, explainCount: 0 });
  if (action.actionType === 'review_requested') {
    support.reviewChoices = [...(support.reviewChoices ?? []).filter(choice => choice.itemId !== action.itemId),
      { itemId: action.itemId, requested: action.payload.requested !== false, recordedAt: now }];
  }
  if (action.actionType === 'passage_listened') support.passageListenCount += 1;
  if (action.actionType === 'source_reviewed') {
    support.sourceReviewCount += 1;
    support.sourceReviews = [...(support.sourceReviews ?? []), { itemId: String(action.payload.sourceItemId ?? action.itemId), recordedAt: now }];
  }
  if (action.actionType === 'review_feedback') {
    support.reviewFeedback = [...(support.reviewFeedback ?? []), { helpful: action.payload.helpful === true, recordedAt: now }];
  }
  if (action.actionType === 'word_explained' || action.actionType === 'word_selected') {
    const word = String(action.payload.word);
    const entry = support.words.find(item => item.word === word) ?? { word, explainCount: 0, selected: false };
    if (!support.words.includes(entry)) support.words.push(entry);
    if (action.actionType === 'word_explained') { entry.explainCount += 1; support.explainCount += 1; }
    else { entry.selected = action.payload.selected !== false; entry.selectedAt = now; }
  }
  return { ...session, items, support, updatedAt: now, finishedAt: supportAction ? session.finishedAt : null,
    currentItemId: supportAction ? session.currentItemId : action.itemId,
    currentStep: supportAction ? session.currentStep : items.find(item => item.itemId === action.itemId)?.step ?? session.currentStep };
}

/** Serialized account-scoped saves; a failed request keeps its UUID for retry. */
export function useReadingLessonSession(lesson: ReadingLesson, userId: number | null) {
  const key = `${STORAGE_PREFIX}${userId ?? 'guest'}:${lesson.id}:${lesson.contentVersion}`;
  const [session, setSession] = useState<LearningSession | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const current = useRef<LearningSession | null>(null);
  const pending = useRef<LearningAction | null>(null);
  const restartId = useRef<string | null>(null);
  const restartScope = useRef<string[] | undefined>(undefined);
  const generation = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const persist = useCallback(() => {
    if (!current.current) return;
    try { sessionStorage.setItem(key, JSON.stringify({ session: current.current, pending: pending.current, restartId: restartId.current, restartScope: restartScope.current })); }
    catch { setError('Chưa lưu được tiến độ trên máy. Bạn hãy giữ trang này mở và thử lại.'); }
  }, [key]);
  const publish = useCallback((value: LearningSession, epoch: number) => {
    if (generation.current !== epoch) return;
    if (value.lessonId !== lesson.id || value.contentVersion !== lesson.contentVersion) throw new Error('Lượt luyện không khớp bài đọc. Bạn hãy mở lại bài.');
    current.current = value; setSession(value); persist();
  }, [lesson.id, lesson.contentVersion, persist]);

  useEffect(() => {
    const epoch = ++generation.current;
    current.current = null; pending.current = null; restartId.current = null; queue.current = Promise.resolve();
    async function load() {
      setReady(false); setError(null); setSession(null);
      const saved = readStored(key, lesson);
      let value = saved?.session ?? newSession(lesson);
      restartId.current = saved?.restartId ?? null;
      restartScope.current = saved?.restartScope;
      if (restartId.current) value = { ...newSession(lesson, restartScope.current), sessionId: restartId.current };
      try {
        if (userId !== null) {
          let remote: LearningSession | null = null;
          if (saved) {
            try { remote = await getLearningSession(saved.restartId ?? saved.session.sessionId); }
            catch (cause) { if (!(cause instanceof ApiError) || cause.status !== 404) throw cause; }
          }
          if (!saved?.restartId) remote ??= await getActiveLearningSession(lesson.id, lesson.contentVersion);
          if (generation.current !== epoch) return;
          if (!remote) {
            // Store the intended session UUID before create, to recover a lost response.
            current.current = value; persist();
            remote = await createLearningSession({ sessionId: value.sessionId, lessonId: lesson.id, contentVersion: lesson.contentVersion, reviewItemIds: value.reviewItemIds ?? undefined });
          }
          value = remote;
        }
        if (generation.current !== epoch) return;
        restartId.current = null; restartScope.current = undefined;
        pending.current = value.status !== 'completed' && saved?.session.sessionId === value.sessionId ? saved.pending : null;
        publish(value, epoch); setReady(true);
        if (pending.current) setError('Có kết quả chưa gửi xong. Bạn hãy bấm Thử lưu lại.');
      } catch {
        if (generation.current === epoch) setError('Chưa mở được lượt luyện. Bạn hãy kiểm tra kết nối rồi thử lại.');
      }
    }
    void load();
    return () => { generation.current += 1; };
  }, [key, lesson, userId, reload, persist, publish]);

  const enqueue = useCallback(<T,>(work: (epoch: number) => Promise<T>): Promise<T> => {
    const epoch = generation.current;
    const task = queue.current.catch(() => {}).then(async () => {
      if (generation.current !== epoch) throw new Error('Lượt luyện đã thay đổi.');
      setBusy(true); setError(null);
      try { return await work(epoch); }
      catch (cause) {
        if (generation.current === epoch) setError(cause instanceof Error ? cause.message : 'Chưa lưu được kết quả. Bạn hãy thử lại.');
        throw cause;
      } finally { if (generation.current === epoch) setBusy(false); }
    });
    queue.current = task;
    return task;
  }, []);

  const flush = useCallback(async (epoch: number) => {
    const action = pending.current;
    const active = current.current;
    if (!action || !active || userId === null) return;
    try {
      const response = await recordLearningAction(active.sessionId, action);
      if (generation.current !== epoch) return;
      pending.current = null; publish(response, epoch);
    } catch (cause) {
      if (generation.current !== epoch) return;
      if (cause instanceof ApiError && [404, 409, 422].includes(cause.status)) {
        const remote = await getLearningSession(active.sessionId);
        if (generation.current !== epoch) return;
        if (remote.status === 'completed') { pending.current = null; publish(remote, epoch); return; }
        if (cause.status !== 409) { pending.current = null; publish(remote, epoch); }
      }
      throw cause;
    }
  }, [userId, publish]);

  const record = useCallback((itemId: string, actionType: LearningActionType, payload: Record<string, unknown> = {}) => enqueue(async epoch => {
    const old = pending.current;
    const same = old?.itemId === itemId && old.actionType === actionType && JSON.stringify(old.payload) === JSON.stringify(payload);
    await flush(epoch);
    if (same) return current.current!;
    const active = current.current;
    if (!active || generation.current !== epoch) throw new Error('Bạn hãy mở lại lượt luyện.');
    if (active.status === 'completed' && !['review_requested', 'word_explained', 'word_selected', 'passage_listened', 'source_reviewed', 'review_feedback'].includes(actionType)) return active;
    const action: LearningAction = { actionId: crypto.randomUUID(), itemId, actionType, payload };
    if (userId === null) publish(guestAction(active, action, lesson), epoch);
    else { pending.current = action; persist(); await flush(epoch); }
    return current.current!;
  }), [enqueue, flush, lesson, persist, publish, userId]);

  const refresh = useCallback(() => enqueue(async epoch => {
    await flush(epoch);
    if (userId !== null && current.current) publish(await getLearningSession(current.current.sessionId), epoch);
  }), [enqueue, flush, publish, userId]);

  const complete = useCallback(() => enqueue(async epoch => {
    await flush(epoch);
    const active = current.current;
    if (!active) throw new Error('Chưa có lượt luyện để kết thúc.');
    if (userId !== null) publish(await completeLearningSession(active.sessionId), epoch);
    else {
      if (active.items.some(item => item.status !== 'skipped' && !item.latestResult)) throw new Error('Bạn hãy làm hoặc bỏ qua các mục còn lại.');
      const now = new Date().toISOString();
      publish({ ...active, status: learningProgress(active.items).isComplete ? 'completed' : 'in_progress', finishedAt: now, updatedAt: now }, epoch);
    }
  }), [enqueue, flush, publish, userId]);

  const restart = useCallback((reviewItemIds?: string[]) => enqueue(async epoch => {
    await flush(epoch);
    if (reviewItemIds && (!reviewItemIds.length || reviewItemIds.some(id => ![...lesson.sentences, ...lesson.questions].some(item => item.id === id)))) throw new Error('Bạn hãy chọn mục thuộc bài đọc để ôn.');
    const next = newSession(lesson, reviewItemIds);
    if (current.current) sessionStorage.setItem(`${key}:history:${current.current.sessionId}`, JSON.stringify({ session: current.current }));
    pending.current = null;
    if (userId === null) publish(next, epoch);
    else {
      restartId.current ??= next.sessionId;
      restartScope.current ??= reviewItemIds;
      persist();
      const response = await createLearningSession({ sessionId: restartId.current, lessonId: lesson.id, contentVersion: lesson.contentVersion, reviewItemIds: restartScope.current });
      if (generation.current !== epoch) return;
      restartId.current = null; restartScope.current = undefined; publish(response, epoch);
    }
  }), [enqueue, flush, key, lesson, persist, publish, userId]);

  const retry = () => {
    if (!ready) setReload(value => value + 1);
    else void refresh().catch(() => {});
  };
  return { session, ready, busy, error, record, refresh, complete, restart, retry };
}
