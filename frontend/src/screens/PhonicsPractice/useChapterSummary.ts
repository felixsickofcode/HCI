import { useEffect, useState } from 'react';
import { phonicsCurriculum } from '../../data/lessons/phonicsCurriculum';
import { getChapterLearningSummary, type LearningChapterSummary, type LearningItemResult, type LearningSession } from '../../lib/learning-results';
import { getWordPracticeCatalog } from '../../lib/word-reading';
import { learningProgress, mergeLearningItems } from '../../lib/learning-progress';
import { PHONICS_SESSION_PREFIX } from './usePhonicsLearningSession';
import { recentLearningRound } from '../../lib/learning-review';

const CACHE_TTL_MS = 10_000;
const chapterProgressCache = new Map<string, { ids: string[]; fetchedAt: number }>();
const chapterProgressInFlight = new Map<string, Promise<string[]>>();

export function clearPhonicsChapterProgressCache() {
  chapterProgressCache.clear();
  chapterProgressInFlight.clear();
}

export async function loadChapterSummary(chapterId: string, userId: number | null): Promise<LearningChapterSummary> {
  if (userId !== null) return getChapterLearningSummary(chapterId);
  const chapter = phonicsCurriculum.find(item => item.id === chapterId)!;
  const catalogs = await Promise.all(chapter.lessons.map(lesson => getWordPracticeCatalog(lesson.id)));
  const sessions = new Map<string, LearningSession>();
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index)!;
    if (!key.startsWith(`${PHONICS_SESSION_PREFIX}guest:`) || key.endsWith(':draft')) continue;
    try {
      const session = JSON.parse(localStorage.getItem(key) ?? 'null')?.session as LearningSession | undefined;
      if (session?.sessionId && Array.isArray(session.items)) sessions.set(session.sessionId, session);
    } catch { /* Ignore unusable local snapshots. */ }
  }
  const lessons = catalogs.map(catalog => {
    const definitions: LearningItemResult[] = [...(catalog.learningItems ?? []),
      ...catalog.items.filter(word => !catalog.learningItems?.some(item => item.id === word.id)).map((word, index) => ({ id: word.id, index, step: 5, kind: 'word_reading' })),
    ].map(item => ({
      itemId: item.id, step: item.step, kind: item.kind, target: item.id.split(':').slice(item.step === 1 ? 2 : 1).join(':'),
      status: 'not_started', attemptCount: 0, listenCount: 0, automaticListenCount: 0, skipCount: 0,
      technicalErrorCount: 0, reviewRequested: false, firstResult: null, latestResult: null, latestValidResult: null,
      lastError: null, updatedAt: '',
    }));
    const rounds = [...sessions.values()].filter(session => session.lessonId === catalog.lessonId && session.contentVersion === catalog.contentVersion)
      .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
    const items = mergeLearningItems(definitions, rounds.map(round => round.items));
    return { lessonId: catalog.lessonId, contentVersion: catalog.contentVersion, items, progress: learningProgress(items),
      recentRound: recentLearningRound(rounds) };
  });
  const completedLessonIds = lessons.filter(lesson => lesson.progress.isComplete).map(lesson => lesson.lessonId);
  return { chapterId, isComplete: completedLessonIds.length === lessons.length, completedLessonIds, lessons,
    recentRound: recentLearningRound(lessons.flatMap(lesson => lesson.recentRound ? [lesson.recentRound] : [])) };
}

function fetchAllCompletedLessonIds(userId: number | null, revision: string): Promise<string[]> {
  const cacheKey = `${userId ?? 'guest'}:${revision}`;
  if (userId !== null) {
    const cached = chapterProgressCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return Promise.resolve(cached.ids);
    }
  }
  const existing = chapterProgressInFlight.get(cacheKey);
  if (existing) return existing;

  const request = Promise.allSettled(phonicsCurriculum.map(chapter => loadChapterSummary(chapter.id, userId)))
    .then(results => {
      const ids = results.flatMap(result => result.status === 'fulfilled' ? result.value.completedLessonIds : []);
      if (userId !== null) {
        chapterProgressCache.set(cacheKey, { ids, fetchedAt: Date.now() });
      }
      return ids;
    })
    .finally(() => {
      if (chapterProgressInFlight.get(cacheKey) === request) {
        chapterProgressInFlight.delete(cacheKey);
      }
    });
  chapterProgressInFlight.set(cacheKey, request);
  return request;
}

/** Completion checkmarks reflect evidence for every chapter, independently of XP. */
export function usePhonicsChapterProgress(userId: number | null, revision: string) {
  const [value, setValue] = useState<{ userId: number | null; ids: string[] } | null>(() => {
    if (userId === null) return null;
    const cached = chapterProgressCache.get(`${userId}:${revision}`);
    return cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS ? { userId, ids: cached.ids } : null;
  });
  useEffect(() => {
    let cancelled = false;
    void fetchAllCompletedLessonIds(userId, revision).then(ids => {
      if (!cancelled) setValue({ userId, ids });
    });
    return () => { cancelled = true; };
  }, [userId, revision]);
  return value?.userId === userId ? value.ids : [];
}
