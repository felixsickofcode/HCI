import { apiFetch } from './api';

export type LearningActionType =
  | 'viewed'
  | 'listened'
  | 'answer_submitted'
  | 'skipped'
  | 'review_requested'
  | 'technical_error'
  | 'checkpoint';

export type LearningOutcome = 'correct' | 'incorrect' | 'matched' | 'not_matched' | 'unclear';

export interface LearningOutcomeRecord {
  outcome: LearningOutcome;
  actionId: string;
  recordedAt: string;
  answer?: Record<string, string | null>;
  transcript?: string;
  provider?: string;
  model?: string;
  reason?: string;
}

export interface LearningItemResult {
  itemId: string;
  step: number;
  kind: string;
  target: string;
  status: 'not_started' | 'viewed' | 'in_progress' | 'completed' | 'skipped';
  attemptCount: number;
  listenCount: number;
  automaticListenCount: number;
  skipCount: number;
  technicalErrorCount: number;
  reviewRequested: boolean;
  firstResult: LearningOutcomeRecord | null;
  latestResult: LearningOutcomeRecord | null;
  latestValidResult: LearningOutcomeRecord | null;
  lastError: { code: string; recordedAt: string } | null;
  updatedAt: string;
}

export interface LearningSession {
  sessionId: string;
  lessonId: string;
  chapterId: string;
  contentVersion: string;
  status: 'in_progress' | 'completed' | 'abandoned';
  currentStep: number;
  currentItemId: string | null;
  startedAt: string;
  updatedAt: string;
  finishedAt: string | null;
  items: LearningItemResult[];
}

export interface LearningAction {
  actionId: string;
  itemId: string;
  actionType: LearningActionType;
  payload: Record<string, unknown>;
}

export interface LearningSessionCreate {
  sessionId: string;
  lessonId: string;
  contentVersion: string;
}

export const createLearningSession = (payload: LearningSessionCreate) =>
  apiFetch<LearningSession>('/me/learning-sessions', { method: 'POST', body: JSON.stringify(payload) });

export const getActiveLearningSession = (lessonId: string, contentVersion?: string) => {
  const query = new URLSearchParams({ lessonId });
  if (contentVersion) query.set('contentVersion', contentVersion);
  return apiFetch<LearningSession | null>(`/me/learning-sessions?${query.toString()}`);
};

export const getLearningSession = (sessionId: string) =>
  apiFetch<LearningSession>(`/me/learning-sessions/${encodeURIComponent(sessionId)}`);

export const recordLearningAction = (sessionId: string, action: LearningAction) =>
  apiFetch<LearningSession>(`/me/learning-sessions/${encodeURIComponent(sessionId)}/actions`, {
    method: 'POST', body: JSON.stringify(action),
  });

export const completeLearningSession = (sessionId: string) =>
  apiFetch<LearningSession>(`/me/learning-sessions/${encodeURIComponent(sessionId)}/complete`, { method: 'POST' });
