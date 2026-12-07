import { apiFetch } from './api';
export type FeedbackKind = 'experience' | 'bug' | 'suggestion';
export type FeedbackFeature = 'reading' | 'upload' | 'speech' | 'explanation' | 'summary' | 'vocabulary' | 'phonics' | 'achievement' | 'account' | 'other';
export interface FeedbackInput {
  kind: FeedbackKind;
  feature: FeedbackFeature;
  message: string;
  easeRating?: number;
  steps?: string;
  expectedResult?: string;
  benefit?: string;
  replyEmail?: string;
}
export interface FeedbackReceipt { id: number; createdAt: string }
export const submitFeedback = (input: FeedbackInput) => apiFetch<FeedbackReceipt>('/feedback', { method: 'POST', body: JSON.stringify(input) });
