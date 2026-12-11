import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChapterResults } from './ChapterResults';
import type { LearningChapterSummary, LearningItemResult } from '../../../lib/learning-results';

const word: LearningItemResult = { itemId: 'step5:cà', step: 5, kind: 'word_reading', target: 'cà', status: 'skipped',
  attemptCount: 0, listenCount: 0, automaticListenCount: 0, skipCount: 1, technicalErrorCount: 0, reviewRequested: false,
  firstResult: null, latestResult: null, latestValidResult: null, lastError: null, updatedAt: '2026-12-11T00:00:00Z' };
const progress = { total: 1, completed: 0, remaining: 1, isComplete: false, missingItemIds: ['step5:cà'] };
const summary: LearningChapterSummary = { chapterId: 'chapter-1', isComplete: false, completedLessonIds: [],
  lessons: [{ lessonId: 'bai-01', contentVersion: 'one', items: [word], progress }] };

describe('chapter results', () => {
  it('shows missing work without announcing completion or offering next chapter', () => {
    render(<ChapterResults summary={summary} onReview={vi.fn()} onContinue={vi.fn()} />);
    expect(screen.getByText(/Chương này còn phần chưa hoàn thành/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sang chương tiếp theo/ })).toBeDisabled();
    expect(screen.getByText(/từ đã bỏ qua, chưa tính là luyện đủ/)).toBeInTheDocument();
  });
  it('lets children select a specific item and open only that review', () => {
    const second = { ...word, itemId: 'step5:cá', target: 'cá' };
    const onReview = vi.fn();
    render(<ChapterResults summary={{ ...summary, lessons: [{ ...summary.lessons[0], items: [word, second] }] }} onReview={onReview} onContinue={vi.fn()} />);
    fireEvent.click(screen.getByRole('checkbox', { name: /cà/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Ôn lại phần đã chọn' }));
    expect(onReview).toHaveBeenCalledWith([{ lessonId: 'bai-01', itemId: 'step5:cà', step: 5, target: 'cà' }]);
  });
});
