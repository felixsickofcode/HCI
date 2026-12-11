import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { PhonicsSelectedReview } from './PhonicsSelectedReview';
import type { LearningAction, LearningItemResult, LearningSession } from '../../../lib/learning-results';

const state = vi.hoisted(() => ({ offline: false, rounds: new Map<string, LearningSession>(), tick: 0 }));
const stamp = () => new Date(2026, 11, 11, 0, 0, ++state.tick).toISOString();
vi.mock('../../../hooks/usePhonicsAudio', () => ({ usePhonicsAudio: () => ({ playAudio: vi.fn(), stop: () => {}, isPlaying: false, activeUrl: null }) }));
vi.mock('../../../lib/word-reading', () => ({ getWordPracticeCatalog: async () => ({ lessonId: 'bai-01', chapterId: 'chapter-1', contentVersion: 'review-v1',
  items: [], learningItems: [{ id: 'step4:cá', step: 4, kind: 'quiz', index: 0 }] }) }));
vi.mock('../../../lib/learning-results', () => ({
  getActiveLearningSession: async () => null,
  createLearningSession: async (input: { sessionId: string }) => {
    if (state.rounds.has(input.sessionId)) return structuredClone(state.rounds.get(input.sessionId));
    const item: LearningItemResult = { itemId: 'step4:cá', step: 4, target: 'cá', kind: 'choice_answer', status: 'not_started', attemptCount: 0,
      listenCount: 0, automaticListenCount: 0, skipCount: 0, technicalErrorCount: 0, reviewRequested: false, firstResult: null,
      latestResult: null, latestValidResult: null, lastError: null, updatedAt: stamp() };
    const session: LearningSession = { sessionId: input.sessionId, lessonId: 'bai-01', chapterId: 'chapter-1', contentVersion: 'review-v1', status: 'in_progress',
      currentStep: 4, currentItemId: item.itemId, startedAt: stamp(), updatedAt: stamp(), finishedAt: null, items: [item], reviewItemIds: [item.itemId] };
    state.rounds.set(input.sessionId, session); return structuredClone(session);
  },
  recordLearningAction: async (id: string, action: LearningAction) => {
    if (state.offline) throw new Error('offline');
    const session = state.rounds.get(id)!;
    session.updatedAt = stamp();
    if (action.actionType === 'answer_submitted') {
      const item = session.items[0];
      const outcome = { outcome: 'correct' as const, actionId: action.actionId, recordedAt: stamp(), answer: { choice: 'cá' } };
      item.firstResult ??= outcome; item.latestResult = outcome; item.latestValidResult = outcome; item.attemptCount = 1;
    }
    return structuredClone(session);
  },
  getLearningSession: async (id: string) => structuredClone(state.rounds.get(id)),
  completeLearningSession: async (id: string) => ({ ...state.rounds.get(id), status: 'completed', finishedAt: stamp() }),
}));

beforeEach(() => { localStorage.clear(); state.rounds.clear(); state.offline = false; state.tick = 0; });

it('recovers an unsent scoped review after leaving and reopening the selected item', async () => {
  const items = [{ lessonId: 'bai-01', itemId: 'step4:cá', step: 4, target: 'cá' }];
  const user = { id: 7, email: 'test@example.test', fullName: 'An', isActive: true, createdAt: '' };
  const first = render(<PhonicsSelectedReview items={items} user={user} onDone={() => {}} />);
  await screen.findByRole('button', { name: /^Lựa chọn \d: cá$/ });
  state.offline = true;
  fireEvent.click(screen.getByRole('button', { name: /^Lựa chọn \d: cá$/ }));
  await waitFor(() => expect(screen.getByRole('button', { name: /Thử lưu lại/ })).toBeInTheDocument());
  first.unmount();
  state.offline = false;
  render(<PhonicsSelectedReview items={items} user={user} onDone={() => {}} />);
  await waitFor(() => expect(screen.getByRole('button', { name: /Lựa chọn \d: cá, đúng rồi/ })).toBeInTheDocument());
  expect(state.rounds.size).toBe(1);
  await waitFor(() => expect([...state.rounds.values()][0].items[0].attemptCount).toBe(1));
});
