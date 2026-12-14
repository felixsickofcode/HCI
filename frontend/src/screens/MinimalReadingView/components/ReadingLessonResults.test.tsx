import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadingLessonResults } from './ReadingLessonResults';
import type { LearningItemResult } from '../../../lib/learning-results';
import type { ReadingLesson } from '../../../lib/reading-lessons';

const lesson: ReadingLesson = { id: 'reading:cat', contentVersion: 'one', title: 'Mèo', description: '', icon: 'pets',
  sentences: [{ id: 's1', text: 'Lan có mèo.' }], questions: [{ id: 'q1', prompt: 'Ai có mèo?', answer: 'Lan', options: ['Lan', 'Nam'], sourceSentenceId: 's1' }] };
const result = (outcome: 'matched' | 'unclear' | 'incorrect', id: string) => ({ outcome, actionId: id, recordedAt: `2026-12-12T00:00:0${id}Z` });
const sentence: LearningItemResult = { itemId: 's1', target: 'Lan có mèo.', step: 5, kind: 'sentence_reading',
  status: 'completed', attemptCount: 2, listenCount: 0, automaticListenCount: 0, skipCount: 0, technicalErrorCount: 0,
  reviewRequested: false, firstResult: result('matched', '1'), latestValidResult: result('matched', '1'), latestResult: result('unclear', '2'),
  lastError: null, updatedAt: '2026-12-12T00:00:02Z' };
const props = () => ({ lesson, items: [sentence], busy: false, onSource: vi.fn(), onReview: vi.fn(), onWord: vi.fn(), onRestart: vi.fn(), onFeedback: vi.fn() });

describe('reading result feedback', () => {
  beforeEach(() => sessionStorage.clear());
  it('opens the exact source, selected question and saved word without grading support use', () => {
    const question = { ...sentence, itemId: 'q1', target: 'Lan', step: 4, kind: 'reading_question',
      latestResult: result('incorrect', '2'), latestValidResult: result('incorrect', '2') };
    const options = props();
    render(<MemoryRouter><ReadingLessonResults {...options} items={[question]} support={{ words: [{ word: 'mèo', explainCount: 2, selected: true }],
      explainCount: 2, passageListenCount: 1, sourceReviewCount: 1 }} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /Xem lại đoạn cho câu hỏi 1/ }));
    expect(options.onSource).toHaveBeenCalledWith('s1', 'q1');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Câu hỏi 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Luyện 1 mục đã chọn' }));
    expect(options.onReview).toHaveBeenCalledWith(['q1']);
    fireEvent.click(screen.getByRole('button', { name: 'Xem nghĩa: mèo' }));
    expect(options.onWord).toHaveBeenCalledWith('mèo');
    expect(screen.getByText(/giải nghĩa 2 lần/)).toBeInTheDocument();
  });
  it('keeps completion evidence while not counting the latest unclear sentence twice', () => {
    render(<MemoryRouter><ReadingLessonResults {...props()} /></MemoryRouter>);
    const spoken = screen.getByRole('heading', { name: 'Đọc thành tiếng' }).parentElement!;
    expect(within(spoken).getByText('1 / 1')).toBeInTheDocument();
    expect(within(spoken).getByText('Nội dung nhận dạng khớp').nextElementSibling).toHaveTextContent('0 câu');
    expect(within(spoken).getByText('Máy chưa nghe rõ').nextElementSibling).toHaveTextContent('1 câu');
  });
  it('offers continuation for skipped-only work and a separate review for an incorrect answer', () => {
    const skipped = { ...sentence, status: 'skipped' as const, latestResult: null, latestValidResult: null, firstResult: null };
    const question = { ...sentence, itemId: 'q1', step: 4, kind: 'reading_question', latestResult: result('incorrect', '2'), latestValidResult: result('incorrect', '2') };
    const options = props();
    render(<MemoryRouter><ReadingLessonResults {...options} items={[skipped, question]} /></MemoryRouter>);
    expect(screen.queryByRole('checkbox', { name: 'Câu đọc 1' })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Câu hỏi 1' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục phần còn lại' }));
    expect(options.onReview).toHaveBeenCalledWith(['s1']);
  });
  it('only acknowledges a suggestion response after it saves, retaining retry after failure', async () => {
    let reject!: (reason: Error) => void;
    const onFeedback = vi.fn(() => new Promise<void>((_, fail) => { reject = fail; }));
    render(<MemoryRouter><ReadingLessonResults {...props()} onFeedback={onFeedback} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Có ích' }));
    expect(screen.queryByText('Cảm ơn bạn đã góp ý.')).not.toBeInTheDocument();
    await act(async () => reject(new Error('offline')));
    expect(screen.getByRole('alert')).toHaveTextContent('Chưa lưu được góp ý');
    expect(screen.getByRole('button', { name: 'Có ích' })).toBeEnabled();
  });
});
