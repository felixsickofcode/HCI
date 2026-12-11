import type { LearningActionType } from './learning-results';

export const READING_ACTIVITY_EVENT = 'lexiease:reading:activity';
export interface ReadingActivity { lessonId: string; userId: number | null; type: LearningActionType; word?: string; selected?: boolean }

export function recordReadingActivity(activity: ReadingActivity) {
  window.dispatchEvent(new CustomEvent<ReadingActivity>(READING_ACTIVITY_EVENT, { detail: activity }));
}
