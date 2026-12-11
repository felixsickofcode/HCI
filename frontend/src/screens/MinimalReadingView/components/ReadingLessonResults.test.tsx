import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { ReadingLessonResults } from './ReadingLessonResults';
import type { LearningItemResult } from '../../../lib/learning-results';
import type { ReadingLesson } from '../../../lib/reading-lessons';

const lesson: ReadingLesson = { id: 'reading:cat', title: 'Mèo', description: '', icon: 'pets', contentVersion: 'v1',
  sentences: [{ id: 's1', text: 'Lan có mèo.' }], questions: [{ id: 'q1', prompt: 'Ai có mèo?', options: ['Lan', 'Nam'], answer: 'Lan', sourceSentenceId: 's1' }] };
const result: LearningItemResult = { itemId: 'q1', step: 4, kind: 'reading_question', target: 'Lan', status: 'in_progress',
  attemptCount: 1, listenCount: 0, automaticListenCount: 0, skipCount: 0, technicalErrorCount: 0, reviewRequested: true,
  firstResult: null, latestResult: { outcome: 'incorrect', actionId: 'a', recordedAt: '' }, latestValidResult: { outcome: 'incorrect', actionId: 'a', recordedAt: '' }, lastError: null, updatedAt: '' };

it('offers source and precise question review without making tool use a low ability score', () => {
  const source = vi.fn(); const review = vi.fn(); const word = vi.fn();
  render(<MemoryRouter><ReadingLessonResults lesson={lesson} items={[result]} support={{ words: [{ word: 'mèo', explainCount: 2, selected: true }], explainCount: 2, passageListenCount: 1, sourceReviewCount: 1 }}
    busy={false} onSource={source} onReview={review} onWord={word} onRestart={vi.fn()} onFeedback={vi.fn()} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: /Xem lại đoạn cho câu hỏi 1/ }));
  expect(source).toHaveBeenCalledWith('s1', 'q1');
  fireEvent.click(screen.getByRole('checkbox', { name: /Câu hỏi 1/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Ôn lại phần đã chọn' }));
  expect(review).toHaveBeenCalledWith(['q1']);
  fireEvent.click(screen.getByRole('button', { name: 'Xem nghĩa: mèo' }));
  expect(word).toHaveBeenCalledWith('mèo');
  expect(screen.getByText(/giải nghĩa 2 lần/)).toBeInTheDocument();
});
