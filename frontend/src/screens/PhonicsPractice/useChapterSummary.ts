import { useEffect, useState } from 'react';
import { phonicsCurriculum } from '../../data/lessons/phonicsCurriculum';
import { calculateLessonStars, type LessonStars } from '../../data/lessons/phonicsWorlds';
import { getChapterLearningSummary, type LearningChapterSummary, type LearningItemResult, type LearningSession } from '../../lib/learning-results';
import { getWordPracticeCatalog } from '../../lib/word-reading';
import { learningProgress, mergeLearningItems } from '../../lib/learning-progress';
import { PHONICS_SESSION_PREFIX } from './usePhonicsLearningSession';
import { recentLearningRound } from '../../lib/learning-review';

interface ChapterProgressSnapshot {
  completedLessonIds: string[];
  derivedLessonStars: Record<string, LessonStars>;
  fetchedAt: number;
}

const CACHE_TTL_MS = 10_000;
const chapterProgressCache = new Map<string, ChapterProgressSnapshot>();
const chapterProgressInFlight = new Map<string, Promise<ChapterProgressSnapshot>>();

export function clearPhonicsChapterProgressCache() {
  chapterProgressCache.clear();
  chapterProgressInFlight.clear();
}

export function deriveLessonStarsFromChapterSummary(
  summary: LearningChapterSummary,
): Record<string, LessonStars> {
  const stars: Record<string, LessonStars> = {};
  for (const lesson of summary.lessons) {
    if (!lesson.progress.isComplete) continue;
    const scoredItems = lesson.items.filter((item) => item.step === 3 || item.step === 4);
    if (scoredItems.length === 0) continue;
    const correctCount = scoredItems.filter((item) => {
      const outcome = (item.firstResult ?? item.latestValidResult)?.outcome;
      return outcome === 'correct';
    }).length;
    stars[lesson.lessonId] = calculateLessonStars(correctCount, scoredItems.length);
  }
  return stars;
}

export function mergeLessonStars(
  derived: Record<string, LessonStars>,
  local: Record<string, LessonStars>,
): Record<string, LessonStars> {
  const merged: Record<string, LessonStars> = { ...derived };
  for (const [lessonId, stars] of Object.entries(local)) {
    const existing = merged[lessonId];
    merged[lessonId] = existing ? (Math.max(existing, stars) as LessonStars) : stars;
  }
  return merged;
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

function fetchAllChapterData(userId: number | null, revision: string): Promise<ChapterProgressSnapshot> {
  const cacheKey = `${userId ?? 'guest'}:${revision}`;
  if (userId !== null) {
    const cached = chapterProgressCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return Promise.resolve(cached);
    }
  }
  const existing = chapterProgressInFlight.get(cacheKey);
  if (existing) return existing;

  const request = Promise.allSettled(phonicsCurriculum.map(chapter => loadChapterSummary(chapter.id, userId)))
    .then(results => {
      const completedLessonIds: string[] = [];
      const derivedLessonStars: Record<string, LessonStars> = {};
      for (const result of results) {
        if (result.status !== 'fulfilled') continue;
        completedLessonIds.push(...result.value.completedLessonIds);
        Object.assign(derivedLessonStars, deriveLessonStarsFromChapterSummary(result.value));
      }
      const snapshot: ChapterProgressSnapshot = {
        completedLessonIds,
        derivedLessonStars,
        fetchedAt: Date.now(),
      };
      if (userId !== null) {
        chapterProgressCache.set(cacheKey, snapshot);
      }
      return snapshot;
    })
    .finally(() => {
      if (chapterProgressInFlight.get(cacheKey) === request) {
        chapterProgressInFlight.delete(cacheKey);
      }
    });
  chapterProgressInFlight.set(cacheKey, request);
  return request;
}

const EMPTY_STARS: Record<string, LessonStars> = {};
const EMPTY_IDS: string[] = [];

export function usePhonicsChapterData(userId: number | null, revision: string) {
  const [value, setValue] = useState<{ userId: number | null; data: ChapterProgressSnapshot } | null>(() => {
    if (userId === null) return null;
    const cached = chapterProgressCache.get(`${userId}:${revision}`);
    return cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS ? { userId, data: cached } : null;
  });
  useEffect(() => {
    let cancelled = false;
    void fetchAllChapterData(userId, revision).then(data => {
      if (!cancelled) setValue({ userId, data });
    });
    return () => { cancelled = true; };
  }, [userId, revision]);

  if (value?.userId !== userId) {
    return { completedLessonIds: EMPTY_IDS, derivedLessonStars: EMPTY_STARS };
  }
  return {
    completedLessonIds: value.data.completedLessonIds,
    derivedLessonStars: value.data.derivedLessonStars,
  };
}

/** Completion checkmarks reflect evidence for every chapter, independently of XP. */
export function usePhonicsChapterProgress(userId: number | null, revision: string) {
  return usePhonicsChapterData(userId, revision).completedLessonIds;
}
