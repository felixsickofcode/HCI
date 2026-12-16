import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../../components/common';
import type { ReadingReviewApi } from '../useReadingReview';
import type { ReviewQuestion } from '../../../lib/reading-review';

export interface ReadingReviewPanelProps {
  review: ReadingReviewApi;
  /** Cuộn về câu nguồn trong pha ôn và tô sáng câu trích. */
  onViewSource: (segmentId: string, quote: string, start?: number, end?: number) => void;
  onContinueReading: () => void;
}

const CHOICE_LABELS = ['A', 'B', 'C', 'D'];

function explanationFor(question: ReviewQuestion): string {
  return question.choiceFeedback[question.correctChoiceId]?.explanation ?? '';
}

/**
 * Bảng câu hỏi tối giản: mở tab là hỏi người đọc sẵn sàng chưa, bấm nút chọn
 * thì hiện ngay màu đúng/sai kèm giải thích và câu nguồn.
 */
export const ReadingReviewPanel: React.FC<ReadingReviewPanelProps> = ({
  review,
  onViewSource,
  onContinueReading,
}) => {
  const record = review.record;
  const bank = review.bank;
  const selection = record?.questions[record.currentIndex] ?? null;
  const question = selection && bank
    ? bank.questions.find((item) => item.id === selection.questionId) ?? null
    : null;
  const attempt = record && selection
    ? record.attempts.find((item) => item.questionId === selection.questionId) ?? null
    : null;

  if (review.status === 'loading') {
    return (
      <p aria-busy="true" role="status" className="font-body text-base leading-relaxed text-on-surface">
        Đang tạo câu hỏi…
      </p>
    );
  }

  // Màn đầu của tab: hỏi người đọc đã sẵn sàng trả lời chưa.
  if (!record) {
    const readyCount = bank?.questions.length ?? 0;
    return (
      <div className="space-y-4 font-body text-base leading-relaxed text-on-surface">
        <h2 className="m-0 text-base font-strong">Sẵn sàng trả lời câu hỏi chưa?</h2>
        <p className="m-0">Bộ gồm vài câu ngắn về bài vừa đọc, có giải thích sau mỗi câu.</p>
        {review.error && <p role="alert" className="m-0 text-sm text-error">{review.error}</p>}
        {!review.signedIn ? (
          <Link to="/login" state={{ from: '/reading' }} className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-on-primary">
            Đăng nhập để trả lời câu hỏi
          </Link>
        ) : readyCount > 0 ? (
          <Button type="button" onClick={review.beginOrResume}>Trả lời {readyCount} câu</Button>
        ) : (
          <Button type="button" onClick={() => void review.generate()}>Bắt đầu</Button>
        )}
        <Button type="button" variant="secondary" onClick={onContinueReading}>Tiếp tục đọc</Button>
      </div>
    );
  }

  // Hết bộ câu: dòng tổng kết gọn và cách quay về bài đọc.
  if (record.status === 'finished' || !question || !selection) {
    const total = record.questions.length;
    const correctFirst = record.attempts.filter((item) => item.result === 'correct').length;
    return (
      <div className="space-y-4 font-body text-base leading-relaxed text-on-surface">
        <h2 className="m-0 text-base font-strong">Hoàn thành câu hỏi</h2>
        <p role="status" className="m-0">Bạn trả lời đúng ngay {correctFirst}/{total} câu.</p>
        <Button type="button" onClick={review.restart}>Làm lại</Button>
        <Button type="button" variant="secondary" onClick={onContinueReading}>Tiếp tục đọc</Button>
      </div>
    );
  }

  const checked = attempt !== null;
  const correctIndex = question.choices.findIndex((choice) => choice.id === question.correctChoiceId);
  const correctLabel = correctIndex >= 0 ? CHOICE_LABELS[correctIndex] : '';
  return (
    <div className="space-y-4">
      <p className="m-0 font-label text-sm font-strong text-on-surface">
        Câu {record.currentIndex + 1}/{record.questions.length}
      </p>

      <p className="m-0 font-body text-base leading-relaxed text-on-surface">{question.prompt}</p>

      <fieldset disabled={checked} className="m-0 space-y-2 border-0 p-0">
        <legend className="sr-only">Chọn đáp án</legend>
        {question.choices.map((choice, index) => {
          const isCorrect = choice.id === question.correctChoiceId;
          const chosen = attempt?.choiceId === choice.id;
          const tone = checked && isCorrect
            ? 'border-success bg-success-container text-on-success-container'
            : checked && chosen
              ? 'border-error bg-error-container text-on-error-container'
              : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low';
          return (
            <label
              key={choice.id}
              className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-card border px-3 py-2 transition-colors ${tone}`}
            >
              <input
                type="radio"
                name={`question-${question.id}`}
                className="h-4 w-4 accent-[rgb(var(--c-primary))]"
                checked={chosen}
                onChange={() => review.confirmChoice(choice.id)}
              />
              <span className="font-label text-sm font-strong">{CHOICE_LABELS[index]}</span>
              <span className="font-body text-sm leading-relaxed">{choice.text}</span>
            </label>
          );
        })}
      </fieldset>

      {checked && attempt && (
        <div className="space-y-3">
          <p
            role="status"
            className={`m-0 font-label text-sm font-strong ${attempt.result === 'correct' ? 'text-success' : 'text-error'}`}
          >
            {attempt.result === 'correct' ? 'Chính xác.' : `Chưa đúng. Đáp án đúng là ${correctLabel}.`}
          </p>
          <p className="m-0 font-body text-sm leading-relaxed text-on-surface">
            {explanationFor(question)}
          </p>
          {question.evidence.length > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon="article"
              iconPosition="left"
              onClick={() => {
                const source = question.evidence[0];
                onViewSource(source.segmentId, source.quote, source.start, source.end);
              }}
            >
              Xem câu nguồn
            </Button>
          )}
          <Button type="button" onClick={review.next}>
            {record.currentIndex + 1 >= record.questions.length ? 'Hoàn thành' : 'Câu tiếp theo'}
          </Button>
        </div>
      )}
    </div>
  );
};
