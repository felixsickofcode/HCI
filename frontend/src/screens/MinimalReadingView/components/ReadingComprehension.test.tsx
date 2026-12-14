import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ReadingComprehension } from './ReadingComprehension';
import type { ReadingLesson } from '../../../lib/reading-lessons';
import type { LearningItemResult } from '../../../lib/learning-results';

const lesson: ReadingLesson = {
  id: 'reading:cat', title: 'Chú mèo', description: '', icon: 'pets', contentVersion: 'v1',
  sentences: [{ id: 'sentence:1', text: 'Lan có mèo.' }],
  questions: [{ id: 'question:1', prompt: 'Ai có mèo?', options: ['Lan', 'Nam'], answer: 'Lan', sourceSentenceId: 'sentence:1' }],
};

it('submits the selected answer and can open the exact source sentence', async () => {
  const onAction = vi.fn().mockResolvedValue(undefined);
  const onSource = vi.fn();
  render(<ReadingComprehension lesson={lesson} items={[]} busy={false} onAction={onAction} onSource={onSource} onComplete={vi.fn()} />);
  await userEvent.click(screen.getByRole('button', { name: 'Nam' }));
  await userEvent.click(screen.getByRole('button', { name: 'Kiểm tra đáp án' }));
  expect(onAction).toHaveBeenCalledWith('question:1', 'answer_submitted', { choice: 'Nam' });
  await userEvent.click(screen.getByRole('button', { name: 'Xem lại câu trong bài' }));
  expect(onSource).toHaveBeenCalledWith('sentence:1');
  expect(screen.getByText('Lan có mèo.')).toBeInTheDocument();
});

it('skips a question explicitly before completing the reading', async () => {
  const onAction = vi.fn().mockResolvedValue(undefined);
  const onComplete = vi.fn();
  render(<ReadingComprehension lesson={lesson} items={[]} busy={false} onAction={onAction} onSource={vi.fn()} onComplete={onComplete} />);
  await userEvent.click(screen.getByRole('button', { name: 'Bỏ qua câu hỏi' }));
  expect(onAction).toHaveBeenCalledWith('question:1', 'skipped');
  expect(onComplete).toHaveBeenCalledOnce();
});

it('restores the submitted choice and disables next for a changed unchecked answer', async () => {
  const items: LearningItemResult[] = [{ itemId: 'question:1', step: 4, kind: 'reading_question', target: 'Lan',
    status: 'completed', attemptCount: 1, listenCount: 0, automaticListenCount: 0, skipCount: 0,
    technicalErrorCount: 0, reviewRequested: false, firstResult: null, latestValidResult: null, lastError: null,
    updatedAt: '', latestResult: { actionId: 'answer', recordedAt: '', outcome: 'correct', answer: { choice: 'Lan' } } }];
  render(<ReadingComprehension lesson={lesson} items={items} busy={false} onAction={vi.fn()} onSource={vi.fn()} onComplete={vi.fn()} />);
  expect(screen.getByRole('button', { name: 'Lan' })).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(screen.getByRole('button', { name: 'Nam' }));
  expect(screen.getByRole('button', { name: 'Xem kết quả bài đọc' })).toBeDisabled();
  expect(screen.queryByText('Bạn đã chọn đúng. Bạn có thể tiếp tục.')).not.toBeInTheDocument();
});
