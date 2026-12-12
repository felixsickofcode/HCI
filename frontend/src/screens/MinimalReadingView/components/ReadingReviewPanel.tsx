import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../../components/common';
import {
  currentQuestionState,
  explanationFor,
  hintFor,
  questionById,
} from '../../../lib/reading-review';
import type {
  ReviewQuestionKind,
  ReviewSelectionReason,
} from '../../../lib/reading-review';
import type { ReadingReviewApi } from '../useReadingReview';

export interface ReadingReviewPanelProps {
  review: ReadingReviewApi;
  speechSupported: boolean;
  /** Đọc câu hỏi và các lựa chọn; trả về true khi lệnh phát được chấp nhận. */
  onListenQuestion: (parts: Array<{ id: string; text: string }>) => boolean;
  /** Cuộn về câu nguồn trong pha ôn và tô sáng câu trích. */
  onViewSource: (segmentId: string, quote: string, start?: number, end?: number) => void;
  onContinueReading: () => void;
  /** Nghe nguyên đoạn (gợi ý cho đoạn khó đọc trong tóm tắt). */
  onListenSegment: (segmentId: string) => boolean;
  /** Số thứ tự đoạn trong bài, để gắn nhãn "Đoạn n". */
  segmentNumberOf: (segmentId: string | null) => number | null;
}

const KIND_LABELS: Record<ReviewQuestionKind, string> = {
  main_idea: 'Ý chính',
  vocabulary_in_context: 'Nghĩa từ trong bài',
  detail: 'Chi tiết',
  inference: 'Suy luận',
};

const REASON_LABELS: Record<ReviewSelectionReason, string> = {
  main_idea: 'Câu ý chính',
  lookup: 'Từ bạn đã tra ở đoạn này',
  marked_for_review: 'Phần bạn đã đánh dấu',
  revisit: 'Đoạn bạn đã quay lại đọc',
  gaze_supported: 'Đoạn bạn nhìn lại nhiều',
  default_review: 'Câu hỏi bổ sung',
};

const CHOICE_LABELS = ['A', 'B', 'C', 'D', 'E'];

function EvidenceList({
  question,
  onViewSource,
}: {
  question: { evidence: Array<{ segmentId: string; quote: string; start?: number; end?: number }> };
  onViewSource: (segmentId: string, quote: string, start?: number, end?: number) => void;
}) {
  if (!question.evidence.length) return null;
  return (
    <div className="space-y-2">
      {question.evidence.map((item) => (
        <div
          key={`${item.segmentId}-${item.quote.slice(0, 24)}`}
          className="rounded-card border border-outline-variant bg-surface-container-lowest p-3"
        >
          <p className="m-0 font-body text-sm leading-relaxed text-on-surface">
            “{item.quote}”
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon="article"
            iconPosition="left"
            className="mt-2"
            onClick={() => onViewSource(item.segmentId, item.quote, item.start, item.end)}
          >
            Xem câu nguồn
          </Button>
        </div>
      ))}
    </div>
  );
}

function Notice({
  tone,
  title,
  children,
}: {
  tone: 'correct' | 'incorrect' | 'neutral';
  title: string;
  children?: React.ReactNode;
}) {
  const palette =
    tone === 'correct'
      ? 'bg-success-container text-on-success-container'
      : tone === 'incorrect'
      ? 'bg-tertiary-fixed text-on-tertiary-fixed'
        : 'bg-surface-container text-on-surface';
  return (
    <div role="status" className={`rounded-card p-3.5 ${palette}`}>
      <p className="m-0 font-label text-sm font-strong">{title}</p>
      {children ? <div className="mt-1.5 space-y-2">{children}</div> : null}
    </div>
  );
}

/**
 * Bảng ôn đọc hiểu thích ứng: từng câu theo bộ đã chốt, phản hồi theo lựa
 * chọn, một lần thử lại tương đương và điều hướng về câu nguồn trong bài.
 */
export const ReadingReviewPanel: React.FC<ReadingReviewPanelProps> = ({
  review,
  speechSupported,
  onListenQuestion,
  onViewSource,
  onContinueReading,
  onListenSegment,
  segmentNumberOf,
}) => {
  // Trạng thái "đã bấm Xem giải thích" ghi theo mã câu đang làm: đổi câu thì
  // tự đặt lại, không cần effect.
  const [revealedByQuestion, setRevealedByQuestion] = useState<Record<string, boolean>>({});
  const record = review.record;
  const bank = review.bank;
  const state = record && bank ? currentQuestionState(record, bank) : null;
  const selection = record?.questions[record.currentIndex] ?? null;
  const question = state?.question ?? null;
  const revealKey = record && question ? `${record.reviewId}:${question.id}` : null;
  const revealedExplanation = revealKey
    ? !!revealedByQuestion[revealKey]
    : false;

  if (review.status === 'reading') {
    return <div className="space-y-4 font-body text-base leading-relaxed text-on-surface">
      <p>Khi đọc xong, bạn có thể xác nhận để nhận câu hỏi.</p>
      <Button type="button" disabled={!review.scope?.segments.length} onClick={review.confirmReading}>Tôi đã đọc xong</Button>
      <Button type="button" variant="secondary" onClick={onContinueReading}>Tiếp tục đọc</Button>
    </div>;
  }

  if (review.status === 'partial') {
    const count = bank?.questions.length ?? 0;
    return <div className="space-y-4 font-body text-base leading-relaxed text-on-surface">
      <p role="status">Đã tạo được {count}/10 câu có căn cứ.</p>
      <p>{bank?.generation?.error || 'Chưa tạo đủ các câu hỏi khác nhau từ phần nguồn này. Bạn có thể thử bổ sung hoặc tiếp tục đọc.'}</p>
      {count > 0 && <Button type="button" onClick={review.beginOrResume}>Trả lời {count} câu</Button>}
      <Button type="button" variant="secondary" onClick={() => void review.generate()}>Thử bổ sung</Button>
      <Button type="button" variant="secondary" onClick={onContinueReading}>Tiếp tục đọc</Button>
    </div>;
  }

  if (review.status !== 'ready') {
    return (
      <div aria-busy={review.status === 'loading'} className="space-y-4 font-body text-base leading-relaxed text-on-surface">
        <h3 className="text-base font-strong">Bạn có muốn trả lời câu hỏi về bài đọc không?</h3>
        <p>Bộ câu hỏi gồm 10 câu. Những phần bạn đánh dấu hoặc tra từ được ưu tiên; các câu còn lại lấy từ những đoạn khác.</p>
        {!review.scope?.segments.length ? <p role="status">Chưa có đoạn chữ để tạo câu hỏi. Hãy dán văn bản hoặc mở tài liệu có chữ.</p> : <>
          <p>{review.scope.partialSource ? 'Câu hỏi dựa trên phần văn bản đã xử lý.' : 'Câu hỏi dựa trên toàn bộ phần chữ của tài liệu.'} Phần chữ trong phạm vi dưới đây có thể được gửi tới dịch vụ AI để tạo câu hỏi.</p>
          <details>
            <summary className="min-h-11 cursor-pointer font-emphasis">Xem phạm vi chữ sẽ gửi</summary>
            <div className="mt-2 max-h-64 space-y-4 overflow-y-auto rounded-card border border-outline-variant p-3">
              {review.scope.segments.map((s) => <p key={s.id} className="whitespace-pre-wrap">{s.text}</p>)}
            </div>
          </details>
          {review.error && <p role="alert" className="rounded-card bg-error-container p-3 text-on-error-container">{review.error}</p>}
          {review.status === 'loading' && <p role="status">Đang tạo và kiểm tra 10 câu hỏi từ tài liệu…</p>}
          {review.signedIn ? <Button type="button" disabled={review.status === 'loading'} onClick={() => void review.generate()}>
            {review.status === 'loading' ? 'Đang tạo câu hỏi…' : 'Có, trả lời câu hỏi'}
          </Button> : <Link to="/login" state={{ from: '/reading' }} className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-on-primary">Đăng nhập để trả lời câu hỏi</Link>}
        </>}
        <Button type="button" variant="secondary" onClick={() => { review.cancelGeneration(); onContinueReading(); }}>
          {review.status === 'loading' ? 'Hủy và tiếp tục đọc' : 'Để sau'}
        </Button>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="space-y-4">
        <div className="rounded-card border border-outline-variant bg-surface-container-lowest p-4">
          <p className="m-0 font-body text-sm leading-relaxed text-on-surface">
            Bộ gồm {bank?.questions.length ?? 0} câu hỏi. Sau mỗi câu, bạn có thể
            xem lại câu nguồn trong bài.
          </p>
        </div>
        <Button type="button" variant="primary" onClick={review.beginOrResume}>
          Bắt đầu trả lời
        </Button>
      </div>
    );
  }

  if (record.status === 'finished' || !state || !selection || !question) {
    const summary = review.summary;
    return (
      <div className="space-y-4">
        <h3 className="m-0 font-headline text-base font-strong text-on-surface">
          Hoàn thành câu hỏi
        </h3>
        {summary && (
          <div className="space-y-3">
            <Notice tone="neutral" title={`Bạn làm đúng ngay ${summary.understoodFirst.length}/${summary.total} câu.`}>
              <p className="m-0 font-body text-sm leading-relaxed">
                Làm được sau gợi ý: {summary.understoodAfterSupport.length} câu.
              </p>
            </Notice>
            {summary.needReview.length > 0 && (
              <div className="space-y-2">
                <p className="m-0 font-label text-sm font-strong text-on-surface">
                  Đoạn nên xem lại
                </p>
                {summary.needReview.map((item) => {
                  const origin = bank
                    ? questionById(bank, item.questionId)?.evidence[0]
                    : undefined;
                  const segmentNumber = segmentNumberOf(item.segmentId ?? origin?.segmentId ?? null);
                  return (
                    <div
                      key={item.questionId}
                      className="rounded-card border border-outline-variant bg-surface-container-lowest p-3"
                    >
                      <p className="m-0 font-body text-sm leading-relaxed text-on-surface">
                        {segmentNumber !== null ? `Đoạn ${segmentNumber}: ` : ''}
                        {item.prompt}
                      </p>
                      {origin && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          icon="article"
                          iconPosition="left"
                          className="mt-2"
                          onClick={() => onViewSource(origin.segmentId, origin.quote)}
                        >
                          Xem câu nguồn
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {summary.hardToReadSegments.length > 0 && (
              <div className="space-y-2">
                <p className="m-0 font-label text-sm font-strong text-on-surface">
                  Hỗ trợ tiếp cận chữ
                </p>
                {summary.hardToReadSegments.map((item) => (
                  <div
                    key={item.segmentId}
                    className="flex flex-wrap items-center gap-2 rounded-card border border-outline-variant bg-surface-container-lowest p-3"
                  >
                    <p className="m-0 font-body text-sm leading-relaxed text-on-surface">
                      Đoạn {segmentNumberOf(item.segmentId) ?? ''} được đánh dấu khó đọc. Gợi ý:
                      nghe nguyên đoạn hoặc bật thước đọc.
                    </p>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      icon="volume_up"
                      iconPosition="left"
                      disabled={!speechSupported}
                      onClick={() => onListenSegment(item.segmentId)}
                    >
                      Nghe nguyên đoạn
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        <Button type="button" variant="primary" onClick={review.restart}>
          Tạo bộ câu hỏi mới
        </Button>
        <Button type="button" variant="secondary" onClick={onContinueReading}>Tiếp tục đọc</Button>
      </div>
    );
  }

  const attempt = state.lastAttempt;
  const phase = state.phase;
  const choiceExplanation = attempt?.choiceId && question.choiceFeedback[attempt.choiceId]?.explanation;
  const segmentNumber = segmentNumberOf(selection.segmentId);
  const listenQuestion = () => {
    const parts = [
      { id: `${question.id}-prompt`, text: question.prompt },
      ...question.choices.map((choice) => ({
        id: `${question.id}-${choice.id}`,
        text: `${choice.text}`,
      })),
    ];
    if (onListenQuestion(parts)) review.recordSupportUsed('listen_question');
  };

  return (
    <div className="space-y-4">
      <Button type="button" variant="secondary" onClick={onContinueReading}>Tiếp tục đọc</Button>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-label text-sm font-strong text-on-surface">
          Câu {record.currentIndex + 1}/{record.questions.length}
        </span>
        <span className="rounded-control bg-surface-container-high px-2 py-0.5 font-label text-sm text-on-surface">
          {question.kind === 'main_idea' && bank?.partialSource ? 'Ý chính phần văn bản đã xử lý' : KIND_LABELS[question.kind]}
        </span>
        {segmentNumber !== null && (
          <span className="font-label text-sm text-on-surface-variant">Đoạn {segmentNumber}</span>
        )}
      </div>

      <p className="m-0 font-label text-sm text-on-surface-variant">
        {REASON_LABELS[selection.reason]}
      </p>

      {phase === 'retrying' && (
        <Notice tone="neutral" title={record.pendingRetry?.sameQuestion ? 'Thử lại câu này' : 'Câu thử lại tương đương'}>
          <p className="m-0 font-body text-sm leading-relaxed">
            {record.pendingRetry?.sameQuestion
              ? 'Đọc lại và chọn đáp án một lần nữa.'
              : 'Cùng kỹ năng với câu vừa làm, trên dữ kiện khác.'}
          </p>
        </Notice>
      )}

      <div className="space-y-2">
        <p className="m-0 font-body text-base leading-relaxed text-on-surface">
          {question.prompt}
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon="volume_up"
          iconPosition="left"
          disabled={!speechSupported}
          onClick={listenQuestion}
        >
          Nghe câu hỏi
        </Button>
      </div>

      <fieldset disabled={phase === 'checked'} className="m-0 space-y-2 border-0 p-0">
        <legend className="sr-only">Chọn đáp án</legend>
        {question.choices.map((choice, index) => {
          const checked = record.currentChoiceId === choice.id;
          return (
            <label
              key={choice.id}
              className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-card border px-3 py-2 transition-colors ${
                checked
                  ? 'border-primary bg-primary-container text-on-primary-container'
                  : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low'
              }`}
            >
              <input
                type="radio"
                name={`${record.reviewId}-${state.originQuestionId}`}
                className="h-4 w-4 accent-[rgb(var(--c-primary))]"
                checked={checked}
                onChange={() => review.selectChoice(choice.id)}
              />
              <span className="font-label text-sm font-strong">
                {CHOICE_LABELS[index]}
              </span>
              <span className="font-body text-sm leading-relaxed">{choice.text}</span>
            </label>
          );
        })}
      </fieldset>

      {(phase === 'answering' || phase === 'retrying') && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="primary"
            disabled={!record.currentChoiceId}
            onClick={() => record.currentChoiceId && review.confirmChoice(record.currentChoiceId)}
          >
            Kiểm tra
          </Button>
          <Button type="button" variant="ghost" onClick={review.skip}>
            Bỏ qua câu này
          </Button>
        </div>
      )}

      {phase === 'checked' && attempt && (
        <div className="space-y-3">
          {attempt.result === 'correct' && (
            <Notice tone="correct" title="Chính xác!">
              <p className="m-0 font-body text-sm leading-relaxed">
                {explanationFor(question)}
              </p>
            </Notice>
          )}
          {attempt.result === 'skipped' && (
            <Notice tone="neutral" title="Bạn đã bỏ qua câu này.">
              <p className="m-0 font-body text-sm leading-relaxed">
                {explanationFor(question)}
              </p>
            </Notice>
          )}
          {attempt.result === 'incorrect' && attempt.stage === 'first' && !revealedExplanation && (
            <Notice tone="incorrect" title="Chưa đúng.">
              <p className="m-0 font-body text-sm leading-relaxed">
                {hintFor(question, attempt.choiceId ?? null)}
              </p>
            </Notice>
          )}
          {attempt.result === 'incorrect' && (revealedExplanation || attempt.stage === 'retry') && (
            <Notice tone="neutral" title="Đáp án và giải thích">
              {choiceExplanation && <p className="m-0 font-body text-sm leading-relaxed">{choiceExplanation}</p>}
              <p className="m-0 font-body text-sm leading-relaxed">
                {explanationFor(question)}
              </p>
            </Notice>
          )}
          {question.evidence.length > 0 && (
            <EvidenceList question={question} onViewSource={onViewSource} />
          )}
          {attempt.result === 'incorrect' && attempt.stage === 'first' && !revealedExplanation && (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="primary" onClick={review.retry}>
                Thử lại
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  if (revealKey) setRevealedByQuestion((current) => ({ ...current, [revealKey]: true }));
                }}
              >
                Xem giải thích
              </Button>
            </div>
          )}
          {(attempt.result === 'correct' ||
            attempt.result === 'skipped' ||
            (attempt.result === 'incorrect' &&
              (revealedExplanation || attempt.stage === 'retry'))) && (
            <Button type="button" variant="primary" onClick={review.next}>
              {record.currentIndex + 1 >= record.questions.length
                ? 'Hoàn thành câu hỏi'
                : 'Câu tiếp theo'}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
