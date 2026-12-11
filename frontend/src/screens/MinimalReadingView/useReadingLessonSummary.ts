import { useEffect, useState } from 'react';
import { getLessonLearningSummary, type LearningLessonSummary, type LearningSession, type LearningSupport } from '../../lib/learning-results';
import { learningProgress, mergeLearningItems } from '../../lib/learning-progress';
import type { ReadingLesson } from '../../lib/reading-lessons';
import { newSession } from './useReadingLessonSession';
import { recentLearningRound } from '../../lib/learning-review';

export function useReadingLessonSummary(lesson: ReadingLesson, session: LearningSession | null, userId: number | null) {
  const [value, setValue] = useState<LearningLessonSummary | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!session?.finishedAt) return;
    let cancelled = false;
    async function load() {
      if (userId !== null) return getLessonLearningSummary(lesson.id);
      const prefix = `lexiease:reading:session:guest:${lesson.id}:${lesson.contentVersion}`;
      const rounds = new Map<string, LearningSession>();
      for (let index = 0; index < sessionStorage.length; index++) {
        const key = sessionStorage.key(index)!;
        if (key !== prefix && !key.startsWith(`${prefix}:history:`)) continue;
        try {
          const round = JSON.parse(sessionStorage.getItem(key) ?? 'null')?.session as LearningSession | undefined;
          if (round?.lessonId === lesson.id && round.contentVersion === lesson.contentVersion) rounds.set(round.sessionId, round);
        } catch { /* Ignore unusable local history. */ }
      }
      rounds.set(session!.sessionId, session!);
      const ordered = [...rounds.values()].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
      const items = mergeLearningItems(newSession(lesson).items, ordered.map(round => round.items.map(item => {
        const sourceCreatedOldFlag = item.reviewRequested && !round.support?.reviewChoices?.some(choice => choice.itemId === item.itemId)
          && round.support?.sourceReviews?.some(source => source.itemId === item.itemId && source.recordedAt === item.reviewUpdatedAt);
        return sourceCreatedOldFlag ? { ...item, reviewRequested: false, reviewUpdatedAt: null } : item;
      })));
      const support: LearningSupport = { words: [], explainCount: 0, passageListenCount: 0, sourceReviewCount: 0 };
      for (const round of ordered) {
        support.sourceReviews = [...(support.sourceReviews ?? []), ...(round.support?.sourceReviews ?? [])];
        support.reviewFeedback = [...(support.reviewFeedback ?? []), ...(round.support?.reviewFeedback ?? [])];
        support.explainCount += round.support?.explainCount ?? 0;
        support.passageListenCount += round.support?.passageListenCount ?? 0;
        support.sourceReviewCount += round.support?.sourceReviewCount ?? 0;
        for (const word of round.support?.words ?? []) {
          const existing = support.words.find(item => item.word === word.word);
          if (existing) {
            existing.explainCount += word.explainCount;
            if (word.selectedAt && word.selectedAt >= (existing.selectedAt ?? '')) { existing.selected = word.selected; existing.selectedAt = word.selectedAt; }
          }
          else support.words.push({ ...word });
        }
      }
      return { lessonId: lesson.id, contentVersion: lesson.contentVersion, items, progress: learningProgress(items), support,
        recentRound: recentLearningRound(ordered) };
    }
    void load().then(result => { if (!cancelled) { setValue(result); setError(''); } }).catch(() => {
      if (!cancelled) setError('Chưa tổng hợp được kết quả bài đọc. Bạn hãy thử tải lại.');
    });
    return () => { cancelled = true; };
  }, [lesson, session, userId, retry]);
  return { value, error, retry: () => setRetry(count => count + 1) };
}
