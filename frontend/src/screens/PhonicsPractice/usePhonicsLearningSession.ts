import { useCallback, useEffect, useRef, useState } from 'react';
import type { AuthUser } from '../../lib/api';
import {
  completeLearningSession, createLearningSession, getActiveLearningSession,
  recordLearningAction, getLearningSession, type LearningAction, type LearningActionType,
  type LearningItemResult, type LearningOutcomeRecord, type LearningSession,
} from '../../lib/learning-results';
import { getWordPracticeCatalog } from '../../lib/word-reading';
import type { Bai01Lesson } from '../../types/phonics';
import type { WordPracticeCatalog } from '../../types/word-reading';
import { learningProgress } from '../../lib/learning-progress';
import { resolveReviewIntent } from '../../lib/learning-review';

export const PHONICS_SESSION_PREFIX = 'lexiease:phonics:learning-session:';

interface StoredSession {
  session: LearningSession;
  catalog: WordPracticeCatalog;
  pending: LearningAction[];
}

function readStored(key: string): StoredSession | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? 'null') as StoredSession | null;
    return parsed?.session?.sessionId && Array.isArray(parsed.pending) && parsed.catalog?.items ? parsed : null;
  } catch { return null; }
}

function readDraft(key: string): LearningAction[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(`${key}:draft`) ?? '[]');
    return Array.isArray(value) ? value.filter((item): item is LearningAction => Boolean(item && typeof item.actionId === 'string' && typeof item.itemId === 'string' && typeof item.actionType === 'string' && item.payload && typeof item.payload === 'object')) : [];
  } catch { return []; }
}

const MAX_HISTORY_SNAPSHOTS = 5;

function saveHistorySnapshot(baseKey: string, sessionId: string, snapshot: StoredSession): void {
  const prefix = `${baseKey}:history:`;
  try {
    localStorage.setItem(`${prefix}${sessionId}`, JSON.stringify(snapshot));
    const historyKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) historyKeys.push(k);
    }
    if (historyKeys.length > MAX_HISTORY_SNAPSHOTS) {
      for (const oldKey of historyKeys.slice(0, historyKeys.length - MAX_HISTORY_SNAPSHOTS)) {
        localStorage.removeItem(oldKey);
      }
    }
  } catch {
    // ignore storage quota errors
  }
}

function makeItem(itemId: string, lesson: Bai01Lesson, now: string, definition?: { step: number; kind: string }): LearningItemResult {
  const step = definition?.step ?? Number(itemId.match(/^step(\d):/)?.[1] ?? 1);
  const kind = definition?.kind ?? (step === 1 ? itemId.split(':')[1] : { 2: 'blending_example', 3: 'blend_answer', 4: 'choice_answer', 5: 'word_reading' }[step]) ?? 'unknown';
  const target = kind === 'tone'
    ? lesson.step1.tones.find((tone) => `step1:tone:${tone.name}` === itemId)?.example ?? itemId.split(':').at(-1)!
    : itemId.split(':').slice(step === 1 ? 2 : 1).join(':');
  return {
    itemId, step, kind, target, status: 'not_started', attemptCount: 0, listenCount: 0, automaticListenCount: 0,
    skipCount: 0, technicalErrorCount: 0, reviewRequested: false,
    firstResult: null, latestResult: null, latestValidResult: null, lastError: null, updatedAt: now,
  };
}

function makeSession(lesson: Bai01Lesson, catalog: WordPracticeCatalog): LearningSession {
  const now = new Date().toISOString();
  const definitions = [
    ...(catalog.learningItems ?? []),
    ...catalog.items.filter((word) => !catalog.learningItems?.some((item) => item.id === word.id))
      .map((item, index) => ({ ...item, index, step: 5, kind: 'word_reading' })),
  ];
  return {
    sessionId: crypto.randomUUID(), lessonId: lesson.id, chapterId: catalog.chapterId,
    contentVersion: catalog.contentVersion, status: 'in_progress', currentStep: 1,
    currentItemId: null, startedAt: now, updatedAt: now, finishedAt: null,
    items: definitions.map((definition) => makeItem(definition.id, lesson, now, definition)),
  };
}

function applyAction(session: LearningSession, action: LearningAction, lesson: Bai01Lesson): LearningSession {
  const step = Number(action.itemId.match(/^step(\d):/)?.[1] ?? 1);
  const existing = session.items.find((item) => item.itemId === action.itemId);
  const now = new Date().toISOString();
  const item: LearningItemResult = existing ? { ...existing } : makeItem(action.itemId, lesson, now);
  item.updatedAt = now;
  if (action.actionType === 'viewed' && item.status === 'not_started') item.status = 'viewed';
  if (action.actionType === 'listened') {
    if (action.payload.automatic) item.automaticListenCount += 1;
    else item.listenCount += 1;
    if (step <= 2) item.status = 'completed';
  }
  if ((action.actionType === 'viewed' && step === 1)
    || (action.actionType === 'listened' && step <= 2 && !action.payload.automatic)) resolveReviewIntent(item, now);
  if (action.actionType === 'skipped') { item.skipCount += 1; item.status = 'skipped'; }
  if (action.actionType === 'review_requested') { item.reviewRequested = action.payload.requested !== false; item.reviewUpdatedAt = now; }
  if (action.actionType === 'technical_error') {
    item.technicalErrorCount += 1;
    item.lastError = { code: String(action.payload.code ?? 'unknown'), recordedAt: now };
  }
  if (action.actionType === 'answer_submitted') {
    const target = step === 3 ? lesson.step3.items.find((value) => `step3:${value.word}` === action.itemId) : undefined;
    const correct = step === 3
      ? Boolean(target && target.consonant === action.payload.consonant && target.vowel === action.payload.vowel && target.tone === (action.payload.tone ?? null))
      : action.payload.choice === item.target;
    const outcome: LearningOutcomeRecord = {
      actionId: action.actionId, recordedAt: now, outcome: correct ? 'correct' : 'incorrect',
      answer: action.payload as Record<string, string | null>,
    };
    item.attemptCount += 1;
    item.firstResult ??= outcome;
    item.firstValidResult ??= outcome;
    item.latestResult = outcome;
    item.latestValidResult = outcome;
    item.status = correct ? 'completed' : 'in_progress';
    if (correct) resolveReviewIntent(item, now);
  }
  return {
    ...session, updatedAt: now, finishedAt: null,
    ...(action.actionType === 'checkpoint' ? { currentStep: step, currentItemId: action.itemId } : {}),
    items: [...session.items.filter((value) => value.itemId !== item.itemId), item],
  };
}

// Server timestamps include microseconds and may use different UTC offsets.
// Keep this independent from optimistic client updatedAt values.
function serverTimestamp(value: string): number {
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds)) return 0;
  const fractional = value.match(/\.(\d+)/)?.[1] ?? '';
  return milliseconds * 1000 + Number(fractional.padEnd(6, '0').slice(3, 6));
}

function mergePendingRefresh(remote: LearningSession, optimistic: LearningSession, actions: LearningAction[]): LearningSession {
  const pendingIds = new Set(actions.map(action => action.itemId));
  const items = new Map(remote.items.map(item => [item.itemId, item]));
  for (const local of optimistic.items) {
    if (!pendingIds.has(local.itemId)) continue;
    const canonical = items.get(local.itemId);
    if (!canonical) { items.set(local.itemId, local); continue; }
    const itemActions = actions.filter(action => action.itemId === local.itemId);
    const hasPendingAnswer = itemActions.some(action => action.actionType === 'answer_submitted' && action.actionId === local.latestResult?.actionId);
    const lastActivity = itemActions.filter(action => ['skipped', 'answer_submitted', 'viewed', 'listened'].includes(action.actionType)).at(-1);
    items.set(local.itemId, {
      ...canonical,
      // A refresh may already contain an in-flight action whose response has not
      // arrived. Adding its count again would invent another attempt/listen.
      attemptCount: Math.max(canonical.attemptCount, local.attemptCount),
      listenCount: Math.max(canonical.listenCount, local.listenCount),
      automaticListenCount: Math.max(canonical.automaticListenCount, local.automaticListenCount),
      skipCount: Math.max(canonical.skipCount, local.skipCount),
      technicalErrorCount: Math.max(canonical.technicalErrorCount, local.technicalErrorCount),
      firstResult: canonical.firstResult ?? local.firstResult,
      firstValidResult: canonical.firstValidResult ?? local.firstValidResult,
      ...(hasPendingAnswer ? { latestResult: local.latestResult, latestValidResult: local.latestValidResult } : {}),
      ...(lastActivity?.actionType === 'skipped' || hasPendingAnswer || canonical.status === 'not_started'
        ? { status: local.status } : {}),
      ...(itemActions.some(action => ['review_requested', 'answer_submitted', 'viewed', 'listened'].includes(action.actionType))
        ? { reviewRequested: local.reviewRequested, reviewUpdatedAt: local.reviewUpdatedAt } : {}),
      ...(itemActions.some(action => action.actionType === 'technical_error') ? { lastError: local.lastError } : {}),
    });
  }
  return { ...remote, items: [...items.values()] };
}

/** One durable queue per learner and lesson; server results remain the account's source of truth. */
export function usePhonicsLearningSession(user: AuthUser | null, lesson: Bai01Lesson, enabled = true, review?: { itemIds: string[]; runId: string }) {
  const key = `${PHONICS_SESSION_PREFIX}${user?.id ?? 'guest'}:${lesson.id}${review ? `:review:${review.runId}` : ''}`;
  const [reviewIds] = useState(review?.itemIds);
  const userId = user?.id ?? null;
  const [initialStored] = useState(() => readStored(key));
  const storedRef = useRef<StoredSession | null>(initialStored);
  const [session, setSession] = useState<LearningSession | null>(initialStored?.session ?? null);
  const [catalog, setCatalog] = useState<WordPracticeCatalog | null>(initialStored?.catalog ?? null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const mounted = useRef(true);
  const pending = useRef<LearningAction[]>(initialStored?.pending ?? []);
  const [initialDraft] = useState(() => readDraft(key));
  const beforeReady = useRef<LearningAction[]>(initialDraft);
  const flushing = useRef<Promise<void> | null>(null);
  const readyRef = useRef(false);
  const generationRef = useRef(0);
  const lastServerTimestamp = useRef(0);
  const refreshSequence = useRef(0);
  const interacted = useRef(false);
  const lastCursor = useRef('');
  const viewed = useRef(new Set<string>());
  const lessonRef = useRef(lesson);
  const userRef = useRef(user);
  useEffect(() => { lessonRef.current = lesson; userRef.current = user; }, [lesson, user]);

  const publish = useCallback((next: StoredSession) => {
    storedRef.current = next;
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { if (mounted.current) setError('Không lưu được tiến độ trên máy. Hãy kiểm tra dung lượng trình duyệt.'); }
    if (mounted.current) setSession(next.session);
  }, [key]);

  const persistDraft = useCallback(() => {
    try {
      if (beforeReady.current.length) localStorage.setItem(`${key}:draft`, JSON.stringify(beforeReady.current));
      else localStorage.removeItem(`${key}:draft`);
    } catch { if (mounted.current) setError('Không lưu được tiến độ trên máy. Hãy kiểm tra dung lượng trình duyệt.'); }
  }, [key]);

  const flush = useCallback((): Promise<void> => {
    if (flushing.current) return flushing.current;
    if (!userRef.current || !readyRef.current || !storedRef.current) return Promise.resolve();
    const generation = generationRef.current;
    const run = async () => {
      while (pending.current.length && mounted.current && generation === generationRef.current) {
        const action = pending.current[0];
        try {
          const remote = await recordLearningAction(storedRef.current!.session.sessionId, action);
          if (!mounted.current || generation !== generationRef.current) return;
          pending.current = pending.current.filter((value) => value.actionId !== action.actionId);
          const timestamp = serverTimestamp(remote.updatedAt);
          const optimistic = timestamp < lastServerTimestamp.current
            ? storedRef.current!.session
            : pending.current.reduce((value, queued) => applyAction(value, queued, lessonRef.current), remote);
          lastServerTimestamp.current = Math.max(lastServerTimestamp.current, timestamp);
          publish({ ...storedRef.current!, session: optimistic, pending: [...pending.current] });
          if (mounted.current) setError(null);
        } catch {
          if (mounted.current) setError('Tiến độ đang được giữ trên máy. Bấm Thử lưu lại khi có kết nối.');
          break;
        }
      }
    };
    const promise = run();
    flushing.current = promise;
    void promise.finally(() => { if (flushing.current === promise) flushing.current = null; });
    return promise;
  }, [publish]);

  useEffect(() => {
    mounted.current = true;
    readyRef.current = false;
    const generation = ++generationRef.current;
    const controller = new AbortController();
    const load = async () => {
      try {
        const fullCatalog = await getWordPracticeCatalog(lesson.id, controller.signal);
        const nextCatalog = reviewIds ? { ...fullCatalog,
          items: fullCatalog.items.filter(item => reviewIds.includes(item.id)),
          learningItems: fullCatalog.learningItems?.filter(item => reviewIds.includes(item.id)),
        } : fullCatalog;
        if (controller.signal.aborted) return;
        setCatalog(nextCatalog);
        let cached = storedRef.current?.catalog.contentVersion === nextCatalog.contentVersion ? storedRef.current : null;
        if (reviewIds && cached?.session.finishedAt && !cached.pending.length) {
          saveHistorySnapshot(key, cached.session.sessionId, cached);
          cached = null;
        }
        if (!cached && storedRef.current) {
          saveHistorySnapshot(key, storedRef.current.session.sessionId, storedRef.current);
        }
        let next = cached?.session ?? { ...makeSession(lessonRef.current, nextCatalog), reviewItemIds: reviewIds };
        if (userId !== null) {
          if (cached) {
            // Re-open this exact UUID before considering another tab's active session.
            next = await createLearningSession({ sessionId: cached.session.sessionId, lessonId: lesson.id, contentVersion: nextCatalog.contentVersion, reviewItemIds: reviewIds });
          } else {
            const active = reviewIds ? null : await getActiveLearningSession(lesson.id, nextCatalog.contentVersion);
            if (controller.signal.aborted) return;
            next = active ?? await createLearningSession({ sessionId: next.sessionId, lessonId: lesson.id, contentVersion: nextCatalog.contentVersion, reviewItemIds: reviewIds });
          }
        }
        if (controller.signal.aborted || generation !== generationRef.current) return;
        if (userId !== null) lastServerTimestamp.current = serverTimestamp(next.updatedAt);
        const sameSession = cached?.session.sessionId === next.sessionId;
        const queued = next.status === 'completed' ? [] : [...(userId !== null && sameSession ? cached!.pending : []), ...beforeReady.current];
        // Guest snapshots already include earlier actions; only apply new draft actions once.
        const optimistic = queued.reduce((value, action) => applyAction(value, action, lessonRef.current), next);
        pending.current = userId !== null ? queued : [];
        beforeReady.current = [];
        publish({ session: optimistic, catalog: nextCatalog, pending: [...pending.current] });
        persistDraft();
        viewed.current = new Set(optimistic.items.filter((item) => item.status !== 'not_started').map((item) => item.itemId));
        readyRef.current = true;
        setReady(true);
        setError(null);
        void flush();
      } catch (cause) {
        if (controller.signal.aborted) return;
        if (userId === null && storedRef.current) {
          const next = beforeReady.current.reduce((value, action) => applyAction(value, action, lessonRef.current), storedRef.current.session);
          beforeReady.current = [];
          publish({ ...storedRef.current, session: next, pending: [] });
          persistDraft();
          readyRef.current = true; setReady(true);
        }
        setError(cause instanceof Error ? cause.message : 'Chưa tải được phần luyện từ. Hãy thử lại.');
      }
    };
    if (enabled) void load();
    const retryOnOnline = () => { if (readyRef.current) void flush(); else setLoadAttempt((value) => value + 1); };
    window.addEventListener('online', retryOnOnline);
    return () => {
      mounted.current = false;
      readyRef.current = false;
      generationRef.current += 1;
      flushing.current = null;
      controller.abort();
      window.removeEventListener('online', retryOnOnline);
    };
  }, [enabled, flush, key, lesson.id, loadAttempt, persistDraft, publish, userId, reviewIds]);

  const recordAction = useCallback((itemId: string, actionType: LearningActionType, payload: Record<string, unknown> = {}) => {
    if (storedRef.current?.session.status === 'completed') return Promise.resolve();
    if (actionType === 'viewed' && viewed.current.has(itemId)) return Promise.resolve();
    if (actionType === 'viewed') viewed.current.add(itemId);
    if (actionType !== 'viewed' && actionType !== 'checkpoint') interacted.current = true;
    const action: LearningAction = { actionId: crypto.randomUUID(), itemId, actionType, payload };
    if (!readyRef.current || !storedRef.current) { beforeReady.current.push(action); persistDraft(); return Promise.resolve(); }
    const next = applyAction(storedRef.current.session, action, lessonRef.current);
    if (userRef.current) pending.current.push(action);
    publish({ ...storedRef.current, session: next, pending: [...pending.current] });
    return flush();
  }, [flush, persistDraft, publish]);

  const recordCursor = useCallback((itemId: string) => {
    if (lastCursor.current === itemId || storedRef.current?.session.status === 'completed') return;
    lastCursor.current = itemId;
    void recordAction(itemId, 'checkpoint');
  }, [recordAction]);

  const complete = useCallback(async () => {
    if (!storedRef.current || !readyRef.current) throw new Error('Chưa lưu được lượt học. Hãy thử tải lại phần luyện từ.');
    await flush();
    if (userRef.current && pending.current.length) throw new Error('Chưa đồng bộ hết kết quả. Hãy bấm Thử lưu lại rồi kết thúc bài.');
    if (!userRef.current && storedRef.current.catalog.items.some((word) => !['completed', 'skipped'].includes(storedRef.current!.session.items.find((item) => item.itemId === word.id)?.status ?? 'not_started'))) {
      throw new Error('Bạn hãy luyện hoặc bỏ qua từng từ trước khi kết thúc bài.');
    }
    const next = userRef.current
      ? await completeLearningSession(storedRef.current.session.sessionId)
      : { ...storedRef.current.session, status: learningProgress(storedRef.current.session.items).isComplete ? 'completed' as const : 'in_progress' as const, finishedAt: new Date().toISOString() };
    if (userRef.current) lastServerTimestamp.current = Math.max(lastServerTimestamp.current, serverTimestamp(next.updatedAt));
    publish({ ...storedRef.current, session: next });
    return next;
  }, [flush, publish]);

  const restart = useCallback(async () => {
    if (!catalog) return;
    await flush();
    if (userRef.current && pending.current.length) throw new Error('Hãy lưu kết quả đang chờ trước khi học lại.');
    let next: LearningSession = { ...makeSession(lessonRef.current, catalog), reviewItemIds: reviewIds };
    if (userRef.current) next = await createLearningSession({ sessionId: next.sessionId, lessonId: lesson.id, contentVersion: catalog.contentVersion, reviewItemIds: reviewIds });
    if (storedRef.current) saveHistorySnapshot(key, storedRef.current.session.sessionId, storedRef.current);
    pending.current = [];
    viewed.current.clear();
    lastCursor.current = '';
    interacted.current = false;
    lastServerTimestamp.current = userRef.current ? serverTimestamp(next.updatedAt) : 0;
    refreshSequence.current += 1;
    publish({ session: next, catalog, pending: [] });
  }, [catalog, flush, key, lesson.id, publish, reviewIds]);

  const refresh = useCallback(async () => {
    if (!userRef.current || !readyRef.current || !storedRef.current) return;
    const generation = generationRef.current;
    const sequence = ++refreshSequence.current;
    const id = storedRef.current.session.sessionId;
    const remote = await getLearningSession(id);
    if (!mounted.current || generation !== generationRef.current || storedRef.current?.session.sessionId !== id || sequence !== refreshSequence.current) return;
    const timestamp = serverTimestamp(remote.updatedAt);
    if (timestamp < lastServerTimestamp.current) return;
    lastServerTimestamp.current = timestamp;
    const next = mergePendingRefresh(remote, storedRef.current.session, pending.current);
    publish({ ...storedRef.current, session: { ...next, currentStep: storedRef.current.session.currentStep, currentItemId: storedRef.current.session.currentItemId }, pending: [...pending.current] });
  }, [publish]);

  const retry = useCallback(() => {
    if (readyRef.current) void flush();
    else setLoadAttempt((value) => value + 1);
  }, [flush]);

  const markInteracted = useCallback(() => { interacted.current = true; }, []);
  return { session, sessionId: session?.sessionId ?? null, catalog, ready, error, recordAction, recordCursor, complete, restart, retry, refresh, interacted, markInteracted };
}
