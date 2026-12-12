import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChapterResults } from './ChapterResults';
import type { LearningChapterSummary, LearningItemResult } from '../../../lib/learning-results';

const mismatch = { outcome: 'not_matched' as const, actionId: 'mismatch', recordedAt: '2026-12-11T00:00:00Z' };
const word: LearningItemResult = { itemId: 'step5:cà', step: 5, kind: 'word_reading', target: 'cà', status: 'completed',
  attemptCount: 1, listenCount: 0, automaticListenCount: 0, skipCount: 0, technicalErrorCount: 0, reviewRequested: false,
  firstResult: mismatch, latestResult: mismatch, latestValidResult: mismatch, lastError: null, updatedAt: '2026-12-11T00:00:00Z' };
const progress = { total: 1, completed: 0, remaining: 1, isComplete: false, missingItemIds: ['step5:cà'] };
const summary: LearningChapterSummary = { chapterId: 'chapter-1', isComplete: false, completedLessonIds: [],
  lessons: [{ lessonId: 'bai-01', contentVersion: 'one', items: [word], progress }] };

describe('chapter results', () => {
  beforeEach(() => sessionStorage.clear());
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
    expect(screen.getByRole('button', { name: 'Chọn phần muốn ôn' })).toBeDisabled();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Phần luyện Bài 1' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /cà/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Luyện 1 phần đã chọn' }));
    expect(onReview).toHaveBeenCalledWith([{ lessonId: 'bai-01', itemId: 'step5:cà', step: 5, target: 'cà' }]);
    fireEvent.click(screen.getByRole('checkbox', { name: /cà/ }));
    expect(screen.getByRole('button', { name: 'Chọn phần muốn ôn' })).toBeDisabled();
  });

  it('uses mục for mixed exercise types and resumes the first missing activity in the right lesson', () => {
    const onResume = vi.fn();
    const incorrect = { ...mismatch, outcome: 'incorrect' as const };
    const quiz = { ...word, itemId: 'step4:cá', step: 4, target: 'cá', kind: 'choice_answer', latestResult: incorrect, latestValidResult: incorrect };
    const unfinished = { ...word, itemId: 'step3:ca', step: 3, target: 'ca', status: 'not_started' as const, firstResult: null, latestResult: null, latestValidResult: null };
    render(<ChapterResults summary={{ ...summary, completedLessonIds: ['bai-01'], lessons: [
      { ...summary.lessons[0], items: [], progress: { ...progress, isComplete: true, completed: 1, remaining: 0 } },
      { ...summary.lessons[0], lessonId: 'bai-02', items: [unfinished, quiz, word] },
    ] }} onReview={vi.fn()} onContinue={vi.fn()} onResume={onResume} />);
    fireEvent.click(screen.getByRole('button', { name: 'Phần luyện Bài 2' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Bài 2, bước 5: cà' }));
    expect(screen.getByRole('button', { name: 'Luyện 1 phần đã chọn' })).toBeEnabled();
    expect(screen.queryByRole('checkbox', { name: /step3|bước 3/ })).not.toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('region', { name: 'Phần luyện Bài 2' })).getByRole('button', { name: 'Tiếp tục bài 2' }));
    expect(onResume).toHaveBeenCalledWith({ lessonId: 'bai-02', itemId: 'step3:ca', step: 3, target: 'ca' });
  });

  it('allows the next chapter when evidence is complete even if a word did not match', () => {
    const outcome = { outcome: 'not_matched' as const, actionId: 'one', recordedAt: '' };
    const validWord = { ...word, status: 'in_progress' as const, latestResult: outcome, latestValidResult: outcome };
    const onContinue = vi.fn();
    render(<ChapterResults summary={{ ...summary, isComplete: true, completedLessonIds: ['bai-01'], lessons: [
      { ...summary.lessons[0], items: [validWord], progress: { ...progress, completed: 1, remaining: 0, isComplete: true, missingItemIds: [] } },
    ] }} onReview={vi.fn()} onContinue={onContinue} onResume={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Phần luyện Bài 1' }));
    expect(screen.getByText('Chưa khớp · Nghe mẫu rồi đọc lại')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sang chương tiếp theo' }));
    expect(onContinue).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: /Tiếp tục bài/ })).not.toBeInTheDocument();
  });

  it('opens only one lesson and preserves selections from collapsed lessons', () => {
    const onReview = vi.fn();
    render(<ChapterResults summary={{ ...summary, lessons: [summary.lessons[0], { ...summary.lessons[0], lessonId: 'bai-02' }] }}
      onReview={onReview} onContinue={vi.fn()} onResume={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Phần luyện Bài 1' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Bài 1, bước 5: cà' }));
    fireEvent.click(screen.getByRole('button', { name: 'Phần luyện Bài 2' }));
    expect(screen.getByRole('button', { name: 'Phần luyện Bài 1' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('checkbox', { name: 'Bài 1, bước 5: cà' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Bài 2, bước 5: cà' }));
    fireEvent.click(screen.getByRole('button', { name: 'Luyện 2 phần đã chọn' }));
    expect(onReview.mock.calls[0][0].map((target: { lessonId: string }) => target.lessonId)).toEqual(['bai-01', 'bai-02']);
    fireEvent.click(screen.getByRole('button', { name: 'Phần luyện Bài 1' }));
    expect(screen.getByRole('checkbox', { name: 'Bài 1, bước 5: cà' })).toBeChecked();
  });

  it('defers only the current evidence and resolved work does not remain in review', () => {
    const props = { onReview: vi.fn(), onContinue: vi.fn(), onResume: vi.fn() };
    const view = render(<ChapterResults summary={summary} {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Phần luyện Bài 1' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /cà/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Để sau' }));
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chọn phần muốn ôn' })).toBeDisabled();
    const newer = { ...mismatch, actionId: 'new-evidence', recordedAt: '2026-12-12T00:00:00Z' };
    view.rerender(<ChapterResults summary={{ ...summary, lessons: [{ ...summary.lessons[0], items: [{ ...word, latestResult: newer, latestValidResult: newer }] }] }} {...props} />);
    expect(screen.getByRole('checkbox', { name: /cà/ })).toBeInTheDocument();
    const matched = { ...newer, outcome: 'matched' as const };
    view.rerender(<ChapterResults summary={{ ...summary, lessons: [{ ...summary.lessons[0], items: [{ ...word, reviewRequested: true,
      reviewUpdatedAt: '2026-12-11T00:00:00Z', latestResult: matched, latestValidResult: matched }] }] }} {...props} />);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});
