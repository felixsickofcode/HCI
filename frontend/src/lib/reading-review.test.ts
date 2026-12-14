import { describe, expect, it } from 'vitest';
import type { ReadingBlock } from './document';
import { emptySignals, markSegment, recordLookup, recordRevisit, type SegmentSignals } from './reading-session';
import {
  advanceReview,
  beginRetry,
  confirmAnswer,
  currentQuestionState,
  explanationFor,
  hintFor,
  loadReviewRecord,
  persistReviewRecord,
  questionById,
  rankReviewSegments,
  recordSupport,
  restartReviewRecord,
  reviewSummary,
  sanitizeReviewRecord,
  segmentPriority,
  selectReviewQuestions,
  setChoice,
  skipCurrent,
  startReviewRecord,
  validateBank,
  validateQuestion,
  type QuestionBank,
  type ReviewQuestion,
} from './reading-review';
import type { SessionStorageLike } from './reading-session';
import { createSession, type ReadingSession } from './reading-session';

const S1 = 'Bioluminescence là hiện tượng phát sáng của sinh vật biển sâu.';
const S2 = 'Ánh sáng lạnh giúp chúng ngụy trang trong bóng tối.';
const S3 = 'Luciferin kết hợp với luciferase tạo ra phản ứng phát quang.';
const S4 = 'Phản ứng này giải phóng các photon lấp lánh dưới đáy biển.';
const S5 = 'Sứa lược dùng ánh sáng để thu hút bạn đời.';
const S6 = 'Tôm sâu thẳm dùng ánh sáng để đánh lạc hướng kẻ săn mồi.';
const S7 = 'Xanh lam và lục ngọc là hai gam màu chủ đạo.';
const S8 = 'Chúng có bước sóng ngắn nên xuyên qua khối nước dày đặc.';

const BLOCKS: ReadingBlock[] = [
  { id: 'block-1', type: 'paragraph', text: `${S1} ${S2}` },
  { id: 'block-2', type: 'paragraph', text: `${S3} ${S4}` },
  { id: 'block-3', type: 'paragraph', text: `${S5} ${S6}` },
  { id: 'block-4', type: 'paragraph', text: `${S7} ${S8}` },
];

const question = (overrides: Partial<ReviewQuestion>): ReviewQuestion => ({
  id: 'q',
  articleId: 'article-1',
  kind: 'detail',
  prompt: 'Đề bài?',
  choices: [
    { id: 'a', text: 'Lựa chọn A' },
    { id: 'b', text: 'Lựa chọn B' },
    { id: 'c', text: 'Lựa chọn C' },
  ],
  correctChoiceId: 'a',
  evidence: [{ segmentId: 'block-1', quote: S2 }],
  choiceFeedback: {
    a: { explanation: 'Đây là giải thích đúng.' },
    b: { hint: 'Bạn đã nhầm với gam màu.' },
    c: { hint: 'Chưa phải ý chính của đoạn.' },
  },
  ...overrides,
});

const BANK: QuestionBank = {
  articleId: 'article-1',
  contentVersion: 'v1',
  questions: [
    question({
      id: 'q-main',
      kind: 'main_idea',
      prompt: 'Ý chính của bài là gì?',
      evidence: [{ segmentId: 'block-1', quote: S1 }],
    }),
    question({
      id: 'q-vocab-b2',
      kind: 'vocabulary_in_context',
      prompt: 'Trong đoạn 2, "luciferase" là gì?',
      evidence: [{ segmentId: 'block-2', quote: S3 }],
      askedPhrase: 'luciferase',
      retryQuestionId: 'q-vocab-b2-retry',
    }),
    question({
      id: 'q-vocab-b2-retry',
      kind: 'vocabulary_in_context',
      prompt: 'Câu thử lại: "phát quang" nói lên điều gì?',
      evidence: [{ segmentId: 'block-2', quote: S3 }],
      askedPhrase: 'phát quang',
    }),
    question({
      id: 'q-detail-b2',
      kind: 'detail',
      prompt: 'Phản ứng phát quang giải phóng thứ gì?',
      evidence: [{ segmentId: 'block-2', quote: S4 }],
    }),
    question({
      id: 'q-detail-b4',
      kind: 'detail',
      prompt: 'Vì sao xanh lam và lục ngọc là hai gam màu chủ đạo?',
      evidence: [{ segmentId: 'block-4', quote: S8 }],
    }),
    question({
      id: 'q-infer-b2-b1',
      kind: 'inference',
      prompt: 'Ánh sáng lạnh có liên hệ thế nào với việc sinh vật ngụy trang?',
      evidence: [
        { segmentId: 'block-2', quote: S3 },
        { segmentId: 'block-1', quote: S2 },
      ],
    }),
    question({
      id: 'q-detail-b3',
      kind: 'detail',
      prompt: 'Sứa lược dùng ánh sáng để làm gì?',
      evidence: [{ segmentId: 'block-3', quote: S5 }],
    }),
  ],
};

const noSignals = (): Record<string, SegmentSignals> => ({});

describe('kiểm tra ngân hàng', () => {
  it('đạt chuẩn với câu đúng cấu trúc', () => {
    const result = validateBank(BANK, BLOCKS);
    expect(result.problems).toEqual([]);
    expect(result.questions).toHaveLength(BANK.questions.length);
  });

  it('từ chối trích dẫn lặp, nguồn biến mất và đáp án mơ hồ', () => {
    // "ản ứng" xuất hiện hai lần trong block-2.
    expect(
      validateQuestion(
        question({
          id: 'q-dup-quote',
          evidence: [{ segmentId: 'block-2', quote: 'ản ứng' }],
        }),
        BLOCKS,
      ),
    ).toContain('không tìm thấy đúng một lần');

    expect(
      validateQuestion(
        question({
          id: 'q-gone',
          evidence: [{ segmentId: 'block-99', quote: 'bất kỳ' }],
        }),
        BLOCKS,
      ),
    ).toContain('không còn trong bài');

    expect(
      validateQuestion(
        question({
          id: 'q-bad-answer',
          correctChoiceId: 'zz',
        }),
        BLOCKS,
      ),
    ).toContain('correctChoiceId');

    expect(
      validateQuestion(
        question({
          id: 'q-no-explain',
          choiceFeedback: { b: { hint: 'Gợi ý.' } },
        }),
        BLOCKS,
      ),
    ).toContain('Thiếu giải thích');

    expect(
      validateQuestion(
        question({
          id: 'q-dup-choice',
          choices: [
            { id: 'a', text: 'Giống nhau' },
            { id: 'b', text: 'Giống nhau' },
          ],
        }),
        BLOCKS,
      ),
    ).toContain('cùng nội dung');
  });

  it('câu thử lại phải có trong ngân hàng và cùng kỹ năng', () => {
    const missing: QuestionBank = {
      ...BANK,
      questions: [question({ id: 'q-x', kind: 'inference', retryQuestionId: 'khong-co' })],
    };
    expect(validateBank(missing, BLOCKS).problems[0]).toContain(
      'câu thử lại không có trong ngân hàng',
    );
    const wrongKind: QuestionBank = {
      ...BANK,
      questions: [
        question({ id: 'q-x', kind: 'inference', retryQuestionId: 'q-detail-b3' }),
        question({ id: 'q-detail-b3', kind: 'detail' }),
      ],
    };
    expect(validateBank(wrongKind, BLOCKS).problems[0]).toContain('không cùng kỹ năng');
  });

  it('cụm từ được hỏi phải nằm trong trích dẫn', () => {
    expect(
      validateQuestion(
        question({
          id: 'q-phrase',
          kind: 'vocabulary_in_context',
          askedPhrase: 'bước sóng',
          evidence: [{ segmentId: 'block-2', quote: S3 }],
        }),
        BLOCKS,
      ),
    ).toContain('Cụm từ được hỏi');
  });
});

describe('điểm ưu tiên và xếp hạng', () => {
  it('hai dấu dẫn đến hai nhánh: Khó đọc không tính điểm ưu tiên ôn', () => {
    const hardToRead = { ...emptySignals(), userMarkedHardToRead: true };
    const hardToUnderstand = { ...emptySignals(), hasHighlight: true };
    expect(segmentPriority(hardToRead)).toBe(0);
    expect(segmentPriority(hardToUnderstand)).toBe(4);
  });

  it('ví dụ trong kế hoạch: 2 vùng tra + 1 lượt quay lại = 4 điểm', () => {
    const signals: SegmentSignals = {
      ...emptySignals(),
      lookupRanges: [{ start: 0, end: 5 }, { start: 10, end: 15 }],
      userRevisitCount: 1,
    };
    expect(segmentPriority(signals)).toBe(4);
  });

  it('chỉ xếp hạng đoạn có dấu Khó hiểu hoặc từ hai vùng tra', () => {
    const segments: Record<string, SegmentSignals> = {
      'block-1': { ...emptySignals(), userMarkedHardToRead: true },
      'block-2': { ...emptySignals(), lookupRanges: [{ start: 0, end: 5 }, { start: 9, end: 12 }] },
      'block-3': { ...emptySignals(), lookupRanges: [{ start: 0, end: 5 }] },
      'block-4': { ...emptySignals(), hasHighlight: true },
    };
    const ranked = rankReviewSegments(segments, ['block-1', 'block-2', 'block-3', 'block-4']);
    expect(ranked.map((item) => item.segmentId)).toEqual(['block-4', 'block-2']);
  });

  it('bằng điểm ưu tiên dấu Khó hiểu, sau đó thứ tự nguồn', () => {
    const segments: Record<string, SegmentSignals> = {
      'block-2': { ...emptySignals(), hasHighlight: true },
      'block-3': { ...emptySignals(), hasHighlight: true },
      'block-4': {
        ...emptySignals(),
        lookupRanges: [{ start: 0, end: 5 }, { start: 9, end: 12 }],
        userRevisitCount: 1,
      },
    };
    const ranked = rankReviewSegments(segments, ['block-1', 'block-2', 'block-3', 'block-4']);
    expect(ranked.map((item) => item.segmentId)).toEqual(['block-2', 'block-3', 'block-4']);
  });

  it('gazeBonus mặc định bằng 0, chỉ bật khi có dữ liệu gaze tin cậy', () => {
    const signals: SegmentSignals = {
      ...emptySignals(),
      lookupRanges: [{ start: 0, end: 5 }],
      gaze: { observedMs: 5000, revisitCount: 1 },
    };
    expect(segmentPriority(signals)).toBe(0);
    expect(segmentPriority(signals, { gazeEnabled: true })).toBe(0);
  });
});

describe('chọn câu', () => {
  it('luôn có câu ý chính, không phụ thuộc tín hiệu', () => {
    const selected = selectReviewQuestions(BANK, noSignals(), BLOCKS);
    expect(selected[0]).toMatchObject({ questionId: 'q-main', reason: 'main_idea' });
  });

  it('ví dụ kế hoạch: đoạn 4 có dấu Khó hiểu đứng trước, đoạn 2 nhận câu từ vựng', () => {
    let session = createSession('doc-1', 'v1');
    // Đoạn 2: hai vùng tra (một vùng giao "luciferase") + một lượt quay lại.
    const luciferaseAt = S3.indexOf('luciferase');
    session = recordLookup(session, 'block-2', luciferaseAt, luciferaseAt + 10);
    session = recordLookup(session, 'block-2', 60, 70);
    session = recordRevisit(session, 'block-2', 'block-3');
    // Đoạn 4: dấu Khó hiểu.
    session = markSegment(session, 'block-4', 'highlight', true);
    // Đoạn 3: chỉ có dấu Khó đọc.
    session = markSegment(session, 'block-3', 'hardToRead', true);
    const selected = selectReviewQuestions(BANK, session.segments, BLOCKS);
    expect(selected).toHaveLength(3);
    expect(selected[0].questionId).toBe('q-main');
    expect(selected[1]).toEqual({
      questionId: 'q-detail-b4',
      segmentId: 'block-4',
      reason: 'marked_for_review',
    });
    expect(selected[2]).toEqual({
      questionId: 'q-vocab-b2',
      segmentId: 'block-2',
      reason: 'lookup',
    });
  });

  it('hai phiên với dấu ở hai đoạn khác nhau nhận câu thích ứng khác nhau', () => {
    let first = createSession('doc-1', 'v1');
    const luciferaseAt = S3.indexOf('luciferase');
    first = recordLookup(first, 'block-2', luciferaseAt, luciferaseAt + 10);
    first = recordLookup(first, 'block-2', 60, 70);
    let second = createSession('doc-1', 'v1');
    second = markSegment(second, 'block-4', 'highlight', true);

    const firstSelected = selectReviewQuestions(BANK, first.segments, BLOCKS);
    const secondSelected = selectReviewQuestions(BANK, second.segments, BLOCKS);
    expect(firstSelected[0].questionId).toBe('q-main');
    expect(secondSelected[0].questionId).toBe('q-main');
    expect(firstSelected.map((item) => item.questionId)).toContain('q-vocab-b2');
    expect(firstSelected.map((item) => item.questionId)).not.toContain('q-detail-b4');
    expect(secondSelected.map((item) => item.questionId)).toContain('q-detail-b4');
    expect(secondSelected.map((item) => item.questionId)).not.toContain('q-vocab-b2');
  });

  it('quay lại giữa hai đoạn có căn cứ chung ưu tiên câu nối ý', () => {
    let session = createSession('doc-1', 'v1');
    session = recordLookup(session, 'block-2', 0, 6);
    session = recordLookup(session, 'block-2', 70, 76);
    session = recordRevisit(session, 'block-2', 'block-1');
    const selected = selectReviewQuestions(BANK, session.segments, BLOCKS);
    expect(selected[1]).toEqual({
      questionId: 'q-infer-b2-b1',
      segmentId: 'block-2',
      reason: 'revisit',
    });
  });

  it('vùng tra không giao cụm từ được hỏi thì rơi sang câu cùng đoạn', () => {
    let session = createSession('doc-1', 'v1');
    session = recordLookup(session, 'block-2', 120, 130);
    session = recordLookup(session, 'block-2', 140, 150);
    const selected = selectReviewQuestions(BANK, session.segments, BLOCKS);
    expect(selected[1]).toEqual({
      questionId: 'q-detail-b2',
      segmentId: 'block-2',
      reason: 'lookup',
    });
  });

  it('thiếu tín hiệu điền bằng câu ôn mặc định, ưu tiên đoạn chưa có câu', () => {
    const selected = selectReviewQuestions(BANK, noSignals(), BLOCKS);
    expect(selected).toHaveLength(1);
    expect(selected[0]).toMatchObject({ questionId: 'q-main', reason: 'main_idea' });

  });

  it('có tín hiệu ở một đoạn thì không đôn thêm câu mặc định', () => {
    let session = createSession('doc-1', 'v1');
    session = markSegment(session, 'block-4', 'highlight', true);
    const selected = selectReviewQuestions(BANK, session.segments, BLOCKS);
    expect(selected).toHaveLength(2);
    expect(selected[1]).toMatchObject({ questionId: 'q-detail-b4', reason: 'marked_for_review' });
  });

  it('hai đoạn cùng có tín hiệu nhận mỗi đoạn một câu', () => {
    let session = createSession('doc-1', 'v1');
    const luciferaseAt = S3.indexOf('luciferase');
    session = recordLookup(session, 'block-2', luciferaseAt, luciferaseAt + 10);
    session = recordLookup(session, 'block-2', 60, 70);
    session = markSegment(session, 'block-4', 'highlight', true);
    const selected = selectReviewQuestions(BANK, session.segments, BLOCKS);
    expect(selected.slice(1).map((item) => item.segmentId).sort()).toEqual(['block-2', 'block-4']);
  });

  it('đoạn có tín hiệu nhưng ngân hàng thiếu câu cùng đoạn thì điền câu mặc định', () => {
    const sparse: QuestionBank = {
      articleId: 'article-1',
      contentVersion: 'v1',
      questions: [
        question({ id: 'q-main-2', kind: 'main_idea', evidence: [{ segmentId: 'block-1', quote: S1 }] }),
        question({ id: 'q-only-b3', evidence: [{ segmentId: 'block-3', quote: S5 }] }),
      ],
    };
    let session = createSession('doc-1', 'v1');
    session = markSegment(session, 'block-4', 'highlight', true);
    const selected = selectReviewQuestions(sparse, session.segments, BLOCKS);
    expect(selected).toHaveLength(1);
    expect(selected[0].questionId).toBe('q-main-2');
  });

  it('câu bị loại khỏi ngân hàng không được chọn', () => {
    const broken: QuestionBank = {
      ...BANK,
      questions: [
        ...BANK.questions,
        question({ id: 'q-bad', evidence: [{ segmentId: 'block-1', quote: 'không có trong bài' }] }),
      ],
    };
    const selected = selectReviewQuestions(broken, noSignals(), BLOCKS);
    expect(selected.map((item) => item.questionId)).not.toContain('q-bad');
  });

  it('câu thử lại tương đương không bị đem ra hỏi thường khi còn lựa chọn khác', () => {
    let session = createSession('doc-1', 'v1');
    // Hai vùng tra không giao "luciferase" hay "phát quang": câu từ vựng không khớp,
    // câu cùng đoạn phải tránh câu thử lại q-vocab-b2-retry.
    session = recordLookup(session, 'block-2', 120, 130);
    session = recordLookup(session, 'block-2', 140, 150);
    const selected = selectReviewQuestions(BANK, session.segments, BLOCKS);
    expect(selected.map((item) => item.questionId)).toContain('q-detail-b2');
    expect(selected.map((item) => item.questionId)).not.toContain('q-vocab-b2-retry');
  });
});

describe('luồng làm bài và phản hồi', () => {
  const record = () => {
    const selected = [
      { questionId: 'q-main', segmentId: 'block-1', reason: 'main_idea' as const },
      { questionId: 'q-vocab-b2', segmentId: 'block-2', reason: 'lookup' as const },
      { questionId: 'q-detail-b4', segmentId: 'block-4', reason: 'marked_for_review' as const },
    ];
    return startReviewRecord(BANK, selected, 1000);
  };

  it('chọn đáp án, kiểm tra và ghi đúng một kết quả lần đầu', () => {
    let review = record();
    expect(currentQuestionState(review, BANK)?.phase).toBe('answering');
    review = setChoice(review, 'b');
    const wrong = confirmAnswer(review, BANK, 'b');
    expect(wrong?.correct).toBe(false);
    expect(wrong?.record.attempts).toHaveLength(1);
    expect(wrong?.record.attempts[0]).toMatchObject({
      questionId: 'q-main',
      stage: 'first',
      choiceId: 'b',
      result: 'incorrect',
    });
    // Kiểm tra lại không ghi thêm lần làm.
    const again = confirmAnswer(wrong!.record, BANK, 'a');
    expect(again).toBeNull();
    expect(wrong!.record.attempts).toHaveLength(1);
    expect(currentQuestionState(wrong!.record, BANK)?.phase).toBe('checked');
  });

  it('trả lời đúng hiện giải thích và cho sang câu tiếp', () => {
    let review = record();
    review = setChoice(review, 'a');
    const right = confirmAnswer(review, BANK, 'a')!;
    expect(right.correct).toBe(true);
    expect(currentQuestionState(right.record, BANK)?.phase).toBe('checked');
    review = advanceReview(right.record);
    expect(review.currentIndex).toBe(1);
    expect(currentQuestionState(review, BANK)?.phase).toBe('answering');
  });

  it('trả lời sai: gợi ý theo lựa chọn, một lần thử lại bằng câu tương đương', () => {
    let review = record();
    review = setChoice(review, 'b');
    review = confirmAnswer(review, BANK, 'b')!.record;
    expect(hintFor(questionById(BANK, 'q-main')!, 'b')).toBe('Bạn đã nhầm với gam màu.');
    // Câu ý chính không có câu tương đương → thử lại chính câu đó.
    review = recordSupport(review, 'view_source');
    review = beginRetry(review, BANK);
    const state = currentQuestionState(review, BANK)!;
    expect(state.phase).toBe('retrying');
    expect(review.pendingRetry).toMatchObject({
      questionId: 'q-main',
      originQuestionId: 'q-main',
      sameQuestion: true,
    });
    review = confirmAnswer(review, BANK, 'a')!.record;
    expect(review.attempts[1].supportUsed).toEqual(['view_source']);
    review = advanceReview(review);

    // Câu từ vựng có câu tương đương.
    review = setChoice(review, 'b');
    review = confirmAnswer(review, BANK, 'b')!.record;
    review = beginRetry(review, BANK);
    expect(review.pendingRetry).toMatchObject({
      questionId: 'q-vocab-b2-retry',
      originQuestionId: 'q-vocab-b2',
      sameQuestion: false,
    });
    expect(review.equivalentRetryUsed).toBe(true);
    // Gọi beginRetry lần nữa khi đang thử lại: không đổi trạng thái.
    const stable = beginRetry(review, BANK);
    expect(stable.pendingRetry).toEqual(review.pendingRetry);
    review = confirmAnswer(review, BANK, 'a')!.record;
    expect(currentQuestionState(review, BANK)).toMatchObject({
      question: { id: 'q-vocab-b2-retry' },
      phase: 'checked',
    });
    expect(beginRetry(review, BANK)).toBe(review);
    review = advanceReview(review);

    // Lượt sai thứ hai trong cùng lượt ôn không còn câu tương đương mới.
    review = setChoice(review, 'b');
    review = confirmAnswer(review, BANK, 'b')!.record;
    review = beginRetry(review, BANK);
    expect(review.pendingRetry).toMatchObject({
      questionId: review.questions[review.currentIndex].questionId,
      sameQuestion: true,
    });
  });

  it('thử lại đúng được tính là làm được sau gợi ý', () => {
    let review = record();
    // Câu 1: sai lần đầu, đúng khi thử lại.
    review = setChoice(review, 'b');
    review = confirmAnswer(review, BANK, 'b')!.record;
    review = beginRetry(review, BANK);
    review = setChoice(review, 'a');
    review = confirmAnswer(review, BANK, 'a')!.record;
    review = advanceReview(review);
    // Câu 2 và 3: đúng ngay.
    review = confirmAnswer(review, BANK, 'a')!.record;
    review = advanceReview(review);
    review = confirmAnswer(review, BANK, 'a')!.record;
    review = advanceReview(review);
    const summary = reviewSummary(review, BANK);
    expect(summary.understoodFirst.map((item) => item.questionId)).toEqual(
      review.questions.slice(1).map((item) => item.questionId),
    );
    expect(summary.understoodAfterSupport.map((item) => item.questionId)).toEqual(['q-main']);
    expect(summary.needReview).toHaveLength(0);
  });

  it('bỏ qua khi chưa trả lời lưu kết quả skipped riêng', () => {
    let review = record();
    review = skipCurrent(review, BANK);
    expect(review.attempts).toHaveLength(1);
    expect(review.attempts[0]).toMatchObject({ questionId: 'q-main', stage: 'first', result: 'skipped' });
    const summary = reviewSummary(review, BANK);
    expect(summary.needReview.map((item) => item.questionId)).toContain('q-main');
  });

  it('bỏ qua câu thử lại lưu skipped ở pha thử lại, đã trả lời thì không ghi thêm', () => {
    let review = record();
    review = setChoice(review, 'b');
    review = confirmAnswer(review, BANK, 'b')!.record;
    // Đã có kết quả lần đầu: bỏ qua lúc này không ghi thêm lần làm.
    const noOp = skipCurrent(review, BANK);
    expect(noOp.attempts).toHaveLength(1);
    expect(noOp.attempts[0].result).toBe('incorrect');
    // Bỏ qua ở pha thử lại ghi skipped gắn mã câu gốc.
    review = beginRetry(review, BANK);
    review = skipCurrent(review, BANK);
    expect(review.attempts.at(-1)).toMatchObject({
      questionId: 'q-main',
      originQuestionId: 'q-main',
      stage: 'retry',
      result: 'skipped',
    });
  });

  it('hỗ trợ đã dùng được ghi cùng kết quả', () => {
    let review = record();
    review = { ...review, supportUsed: ['listen_question', 'view_source'] };
    review = confirmAnswer(review, BANK, 'a')!.record;
    expect(review.attempts[0].supportUsed).toEqual(['listen_question', 'view_source']);
    expect(review.supportUsed).toEqual([]);
  });

  it('kết thúc lượt sau câu cuối cùng', () => {
    let review = record();
    review = confirmAnswer(review, BANK, 'a')!.record;
    review = advanceReview(review);
    review = confirmAnswer(review, BANK, 'a')!.record;
    review = advanceReview(review);
    review = confirmAnswer(review, BANK, 'a')!.record;
    review = advanceReview(review);
    expect(review.status).toBe('finished');
    expect(currentQuestionState(review, BANK)?.phase).toBe('summary');
  });

  it('Ôn lại từ đầu tạo lượt mới', () => {
    let review = record();
    review = confirmAnswer(review, BANK, 'b')!.record;
    const fresh = restartReviewRecord(BANK, noSignals(), BLOCKS, {}, 2000);
    expect(fresh.reviewId).not.toBe(review.reviewId);
    expect(fresh.attempts).toHaveLength(0);
    expect(fresh.startedAt).toBe(2000);
    expect(fresh.questions[0].questionId).toBe('q-main');
  });

  it('tóm tắt tách phần đã hiểu, làm được sau gợi ý và đoạn nên xem lại', () => {
    let review = record();
    // Câu 1 đúng ngay.
    review = confirmAnswer(review, BANK, 'a')!.record;
    review = advanceReview(review);
    // Câu 2 sai rồi bỏ qua ở pha thử lại.
    review = setChoice(review, 'b');
    review = confirmAnswer(review, BANK, 'b')!.record;
    review = beginRetry(review, BANK);
    review = skipCurrent(review, BANK);
    review = advanceReview(review);
    // Câu 3 sai ở lần đầu, đúng ở lần thử lại.
    review = setChoice(review, 'b');
    review = confirmAnswer(review, BANK, 'b')!.record;
    review = beginRetry(review, BANK);
    review = setChoice(review, 'a');
    review = confirmAnswer(review, BANK, 'a')!.record;
    review = advanceReview(review);
    const summary = reviewSummary(review, BANK);
    expect(summary.understoodFirst.map((item) => item.questionId)).toEqual(['q-main']);
    expect(summary.understoodAfterSupport.map((item) => item.questionId)).toEqual(['q-detail-b4']);
    expect(summary.needReview.map((item) => item.questionId)).toEqual(['q-vocab-b2']);
    // Đoạn có dấu Khó đọc được gợi ý hỗ trợ tiếp cận chữ.
    const withMarks = reviewSummary(review, BANK, {
      'block-3': { ...emptySignals(), userMarkedHardToRead: true },
    });
    expect(withMarks.hardToReadSegments).toEqual([{ segmentId: 'block-3' }]);
  });

  it('giải thích mặc định khi phương án thiếu giải thích riêng', () => {
    expect(hintFor(questionById(BANK, 'q-main')!, null)).toContain('đọc lại câu nguồn');
    const bare = question({ id: 'bare', choiceFeedback: {} });
    expect(explanationFor(bare)).toContain('Lựa chọn A');
  });
});

describe('lưu và khôi phục lượt ôn', () => {
  const storage = (): SessionStorageLike => {
    const map = new Map<string, string>();
    return {
      getItem: (key) => map.get(key) ?? null,
      setItem: (key, value) => {
        map.set(key, value);
      },
      removeItem: (key) => {
        map.delete(key);
      },
    };
  };

  const fixtureSession = createSession('doc-1', 'v1');
  const session = (): ReadingSession => fixtureSession;

  it('khôi phục tiếp tục câu hiện tại', () => {
    const store = storage();
    let review = startReviewRecord(BANK, selectReviewQuestions(BANK, noSignals(), BLOCKS));
    review = confirmAnswer(review, BANK, 'b')!.record;
    persistReviewRecord(store, session(), review, 'user-1');
    const restored = loadReviewRecord(store, BANK, 'doc-1', session());
    expect(restored).toEqual(review);
  });

  it('từ chối bản ghi sai ngân hàng hoặc sai phiên bản', () => {
    const store = storage();
    const review = startReviewRecord(BANK, selectReviewQuestions(BANK, noSignals(), BLOCKS));
    persistReviewRecord(store, session(), review, null);
    const otherVersion = { ...session(), contentVersion: 'v2' };
    expect(loadReviewRecord(store, BANK, 'doc-1', otherVersion)).toBeNull();
    expect(loadReviewRecord(store, BANK, 'doc-2', session())).toBeNull();
  });

  it('bản ghi hỏng cấu trúc trả null', () => {
    const store = storage();
    const review = startReviewRecord(BANK, selectReviewQuestions(BANK, noSignals(), BLOCKS));
    persistReviewRecord(store, session(), review, null);
    const raw = JSON.parse(store.getItem('lexiease:reading-review:session:v1')!) as {
      review: Record<string, unknown>;
    };
    raw.review.attempts = 'hỏng';
    store.setItem('lexiease:reading-review:session:v1', JSON.stringify(raw));
    expect(
      sanitizeReviewRecord(
        JSON.parse(store.getItem('lexiease:reading-review:session:v1')!).review,
        BANK,
        'doc-1',
        session(),
      ),
    ).toBeNull();
  });
});
