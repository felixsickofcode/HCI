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
    render(<ChapterResults summary={summary} onReview={vi.fn()} onContinue={vi.fn()} onResume={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Tiếp tục từ chỗ bạn đã học' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sang chương tiếp theo/ })).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Tiến độ chương 1' })).toHaveAttribute('aria-valuenow', '0');
    expect(screen.getByText('Đã bỏ qua, chưa tính là luyện đủ')).toBeInTheDocument();
  });
  it('lets children select a specific item and open only that review', () => {
    const second = { ...word, itemId: 'step5:cá', target: 'cá' };
    const onReview = vi.fn();
    render(<ChapterResults summary={{ ...summary, lessons: [{ ...summary.lessons[0], items: [word, second] }] }} onReview={onReview} onContinue={vi.fn()} onResume={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Luyện 0 từ đã chọn' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /cà/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Luyện 1 từ đã chọn' }));
    expect(onReview).toHaveBeenCalledWith([{ lessonId: 'bai-01', itemId: 'step5:cà', step: 5, target: 'cà' }]);
    fireEvent.click(screen.getByRole('checkbox', { name: /cà/ }));
    expect(screen.getByRole('button', { name: 'Luyện 0 từ đã chọn' })).toBeDisabled();
  });

  it('uses mục for mixed exercise types and resumes the first missing activity in the right lesson', () => {
    const onResume = vi.fn();
    const quiz = { ...word, itemId: 'step4:cá', step: 4, target: 'cá', kind: 'choice_answer' };
    render(<ChapterResults summary={{ ...summary, completedLessonIds: ['bai-01'], lessons: [
      { ...summary.lessons[0], items: [], progress: { ...progress, isComplete: true, completed: 1, remaining: 0 } },
      { ...summary.lessons[0], lessonId: 'bai-02', items: [quiz, word] },
    ] }} onReview={vi.fn()} onContinue={vi.fn()} onResume={onResume} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Bài 2, bước 5: cà' }));
    expect(screen.getByRole('button', { name: 'Luyện 1 mục đã chọn' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục bài 2' }));
    expect(onResume).toHaveBeenCalledWith({ lessonId: 'bai-02', itemId: 'step4:cá', step: 4, target: 'cá' });
  });

  it('allows the next chapter when evidence is complete even if a word did not match', () => {
    const outcome = { outcome: 'not_matched' as const, actionId: 'one', recordedAt: '' };
    const validWord = { ...word, status: 'in_progress' as const, latestResult: outcome, latestValidResult: outcome };
    const onContinue = vi.fn();
    render(<ChapterResults summary={{ ...summary, isComplete: true, completedLessonIds: ['bai-01'], lessons: [
      { ...summary.lessons[0], items: [validWord], progress: { ...progress, completed: 1, remaining: 0, isComplete: true, missingItemIds: [] } },
    ] }} onReview={vi.fn()} onContinue={onContinue} onResume={vi.fn()} />);
    expect(screen.getByText('Chưa khớp · Nghe mẫu rồi đọc lại')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sang chương tiếp theo' }));
    expect(onContinue).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: /Tiếp tục bài/ })).not.toBeInTheDocument();
  });
});
