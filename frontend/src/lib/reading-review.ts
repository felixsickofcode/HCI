import type { ReadingBlock } from './document';
import type { ReadingQuestionsInput } from './reading-questions';
import {
  loadSessionEnvelope,
  saveSessionEnvelope,
  distinctLookupCount,
  observableSegmentIds,
  type ReadingSession,
  type SegmentSignals,
  type SessionStorageLike,
} from './reading-session';

/**
 * Luật ôn đọc hiểu thích ứng (mốc 2): kiểm tra ngân hàng câu, chấm điểm ưu
 * tiên theo đoạn, chọn câu và máy trạng thái một lượt ôn. Thuần logic.
 */

export type ReviewQuestionKind =
  | 'main_idea'
  | 'vocabulary_in_context'
  | 'detail'
  | 'inference';

export type ReviewSupport = 'listen_question' | 'view_source';

export type ReviewSelectionReason =
  | 'main_idea'
  | 'lookup'
  | 'marked_for_review'
  | 'revisit'
  | 'gaze_supported'
  | 'default_review';

export interface ReviewChoice {
  id: string;
  text: string;
}

export interface ReviewEvidence {
  segmentId: string;
  /** Câu trích nguyên văn, phải gặp đúng một lần trong block. */
  quote: string;
  start?: number;
  end?: number;
}

export interface ReviewChoiceFeedback {
  /** Gợi ý bước đầu cho lựa chọn này. */
  hint?: string;
  /** Giải thích cho lựa chọn này. */
  explanation?: string;
}

export interface ReviewQuestion {
  id: string;
  articleId: string;
  kind: ReviewQuestionKind;
  prompt: string;
  choices: ReviewChoice[];
  correctChoiceId: string;
  evidence: ReviewEvidence[];
  /** Cụm từ được hỏi (câu nghĩa từ trong ngữ cảnh), nằm trong căn cứ đầu tiên. */
  askedPhrase?: string;
  /** Tra theo choiceId; phương án thiếu giải thích riêng dùng gợi ý mặc định. */
  choiceFeedback: Record<string, ReviewChoiceFeedback>;
  /** Câu tương đương đã soạn trước, cùng kỹ năng trên dữ kiện khác. */
  retryQuestionId?: string;
  selectionReason?: ReviewSelectionReason;
}

export interface QuestionBank {
  articleId: string;
  /** Phiên bản nội dung của bài đã duyệt; sai phiên bản thì không dùng được bộ câu. */
  contentVersion: string;
  questions: ReviewQuestion[];
  partialSource?: boolean;
  sourcePlan?: ReadingQuestionsInput;
  generation?: {
    promptVersion: 'reading_questions_v2';
    targetCount: number;
    actualCount: number;
    missingCount: number;
    status: 'ready' | 'generation_incomplete';
    error: string;
  };
}

export function resolveEvidenceRange(text: string, evidence: ReviewEvidence): { start: number; end: number } | null {
  if (evidence.start !== undefined || evidence.end !== undefined) {
    const { start, end } = evidence;
    return Number.isInteger(start) && Number.isInteger(end) && start! >= 0 && end! > start! &&
      text.slice(start, end) === evidence.quote ? { start: start!, end: end! } : null;
  }
  return resolveUniqueRange(text, evidence.quote);
}

// --- Kiểm tra ngân hàng ----------------------------------------------------

const CHOICE_ID_RE = /^[a-z][a-z0-9_-]*$/;

/** Vị trí của một trích dẫn/trong block, yêu cầu xuất hiện đúng một lần. */
export function resolveUniqueRange(
  blockText: string,
  quote: string,
): { start: number; end: number } | null {
  const start = blockText.indexOf(quote);
  if (start < 0) return null;
  if (blockText.indexOf(quote, start + 1) >= 0) return null;
  return { start, end: start + quote.length };
}

/**
 * Lỗi khiến một câu bị loại khỏi bộ chọn: đề rỗng, lựa chọn trùng, đáp án mơ
 * hồ, nguồn biến mất hoặc trích dẫn lặp. Trả về chuỗi mô tả lỗi hoặc null.
 */
export function validateQuestion(
  question: ReviewQuestion,
  blocks: ReadingBlock[],
): string | null {
  if (!question.id) return 'Thiếu mã câu.';
  if (!question.prompt.trim()) return 'Đề bài rỗng.';
  const texts = question.choices.map((choice) => choice.text.trim().normalize('NFC').toLocaleLowerCase('vi'));
  if (question.choices.length < 2) return 'Cần ít nhất hai lựa chọn.';
  if (new Set(question.choices.map((choice) => choice.id)).size !== question.choices.length) {
    return 'Mã lựa chọn bị trùng.';
  }
  if (question.choices.some((choice) => !CHOICE_ID_RE.test(choice.id) || !choice.text.trim())) {
    return 'Lựa chọn thiếu mã hợp lệ hoặc nội dung.';
  }
  if (new Set(texts).size !== texts.length) return 'Hai lựa chọn cùng nội dung.';
  if (!question.choices.some((choice) => choice.id === question.correctChoiceId)) {
    return 'correctChoiceId không trùng lựa chọn nào.';
  }
  if (question.evidence.length === 0) return 'Câu không có căn cứ.';
  for (const item of question.evidence) {
    const block = blocks.find((candidate) => candidate.id === item.segmentId);
    if (!block || !block.text.trim()) return `Nguồn ${item.segmentId} không còn trong bài.`;
    if (!resolveEvidenceRange(block.text, item)) {
      return `Trích dẫn ở ${item.segmentId} không tìm thấy đúng một lần.`;
    }
  }
  if (question.askedPhrase) {
    const primary = question.evidence[0];
    const block = blocks.find((candidate) => candidate.id === primary.segmentId);
    const range = block ? resolveEvidenceRange(block.text, primary) : null;
    const inQuote = primary.quote.includes(question.askedPhrase);
    if (!range || !inQuote) {
      return 'Cụm từ được hỏi phải nằm trong trích dẫn được định vị ở đoạn nguồn.';
    }
  }
  if (question.choiceFeedback[question.correctChoiceId]?.explanation === undefined) {
    return 'Thiếu giải thích cho đáp án đúng.';
  }
  return null;
}

export interface ValidatedBank {
  questions: ReviewQuestion[];
  problems: string[];
}

/** Lọc bộ câu đạt chuẩn; từ chối câu sai phiên bản, nguồn biến mất hoặc đáp án mơ hồ. */
export function validateBank(bank: QuestionBank, blocks: ReadingBlock[]): ValidatedBank {
  const problems: string[] = [];
  const seen = new Set<string>();
  const questions: ReviewQuestion[] = [];
  for (const question of bank.questions) {
    if (seen.has(question.id)) {
      problems.push(`${question.id}: mã câu bị trùng.`);
      continue;
    }
    seen.add(question.id);
    const problem = validateQuestion(question, blocks);
    if (problem) {
      problems.push(`${question.id}: ${problem}`);
      continue;
    }
    questions.push(question);
  }
  for (const question of questions) {
    if (question.retryQuestionId) {
      const retry = questions.find((candidate) => candidate.id === question.retryQuestionId);
      if (!retry) problems.push(`${question.id}: câu thử lại không có trong ngân hàng.`);
      else if (retry.kind !== question.kind) {
        problems.push(`${question.id}: câu thử lại không cùng kỹ năng.`);
      }
    }
  }
  return { questions, problems };
}

// --- Điểm ưu tiên và xếp hạng ----------------------------------------------

export interface SegmentRankOptions {
  /** Mốc 3: bật khi dùng dữ liệu gaze đã kiểm chứng; mặc định 0 điểm gaze. */
  gazeEnabled?: boolean;
}

/**
 * Điểm ưu tiên ôn của một đoạn:
 * 4 × Khó hiểu + 3 × (≥2 vùng tra khác nhau) + 1 × (≥1 lượt tự quay lại) + gazeBonus.
 */
export function segmentPriority(signals: SegmentSignals, options: SegmentRankOptions = {}): number {
  let score = 0;
  if (signals.hasHighlight) score += 4;
  if (distinctLookupCount(signals) >= 2) score += 3;
  else if (distinctLookupCount(signals) === 1) score += 2;
  const eligible = signals.hasHighlight || distinctLookupCount(signals) >= 2 ||
    (distinctLookupCount(signals) === 1 && signals.userRevisitCount >= 1);
  if (!eligible) return 0;
  if (signals.userRevisitCount >= 1) score += 1;
  if (options.gazeEnabled && (signals.gaze?.revisitCount ?? 0) >= 1) {
    const hasInteraction =
      signals.userMarkedHardToRead ||
      signals.hasHighlight ||
      distinctLookupCount(signals) >= 1 ||
      signals.userRevisitCount >= 1 ||
      signals.selectionListenCount >= 1;
    if (hasInteraction) score += 1;
  }
  return score;
}

export interface RankedSegment {
  segmentId: string;
  score: number;
  hardToUnderstand: boolean;
  sourceOrder: number;
  reasons: string[];
}

/**
 * Xếp hạng các đoạn có dấu Khó hiểu hoặc có ít nhất hai vùng tra khác nhau.
 * Bằng điểm: đoạn có dấu Khó hiểu đứng trước, sau đó theo thứ tự nguồn.
 */
export function rankReviewSegments(
  segments: Record<string, SegmentSignals>,
  segmentIds: string[],
  options: SegmentRankOptions = {},
): RankedSegment[] {
  const ranked: RankedSegment[] = [];
  segmentIds.forEach((segmentId, sourceOrder) => {
    const signals = segments[segmentId];
    if (!signals) return;
    const eligible =
      signals.hasHighlight || distinctLookupCount(signals) >= 2 ||
      (distinctLookupCount(signals) === 1 && signals.userRevisitCount >= 1);
    if (!eligible) return;
    ranked.push({
      segmentId,
      score: segmentPriority(signals, options),
      hardToUnderstand: signals.hasHighlight,
      sourceOrder,
      reasons: [
        ...(signals.hasHighlight ? ['đã đánh dấu'] : []),
        ...(distinctLookupCount(signals) >= 2 ? ['tra nhiều vùng'] : []),
        ...(distinctLookupCount(signals) === 1 && signals.userRevisitCount >= 1 ? ['tra từ và quay lại'] : []),
      ],
    });
  });
  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.hardToUnderstand !== b.hardToUnderstand) {
      return a.hardToUnderstand ? -1 : 1;
    }
    return a.sourceOrder - b.sourceOrder;
  });
  return ranked;
}

// --- Chọn câu --------------------------------------------------------------

export interface SelectedReviewQuestion {
  questionId: string;
  /** Đoạn ưu tiên của câu; câu ý chính có thể không gắn đoạn tín hiệu. */
  segmentId: string | null;
  reason: ReviewSelectionReason;
}

export interface SelectQuestionsOptions extends SegmentRankOptions {
  /** Số câu thích ứng tối đa (mặc định 2). */
  maxAdaptive?: number;
}

const evidenceSegmentIds = (question: ReviewQuestion): Set<string> =>
  new Set(question.evidence.map((item) => item.segmentId));

function lookupTouchesPhrase(
  question: ReviewQuestion,
  blocks: ReadingBlock[],
  signals: SegmentSignals,
): boolean {
  if (!question.askedPhrase) return false;
  const primary = question.evidence[0];
  const block = blocks.find((candidate) => candidate.id === primary.segmentId);
  if (!block) return false;
  const phraseRange = resolveUniqueRange(block.text, question.askedPhrase);
  if (!phraseRange) return false;
  return signals.lookupRanges.some(
    (range) => range.start < phraseRange.end && range.end > phraseRange.start,
  );
}

/**
 * Chọn bộ câu cho một lượt ôn: một câu ý chính đã duyệt và tối đa hai câu
 * thích ứng theo tín hiệu theo đoạn, phân bổ sang hai đoạn khi có thể.
 */
export function selectReviewQuestions(
  bank: QuestionBank,
  segments: Record<string, SegmentSignals>,
  blocks: ReadingBlock[],
  options: SelectQuestionsOptions = {},
): SelectedReviewQuestion[] {
  if (bank.generation?.promptVersion === 'reading_questions_v2') {
    return validateBank(bank, blocks).questions.slice(0, 10).map(question => ({
      questionId: question.id,
      segmentId: question.evidence[0]?.segmentId ?? null,
      reason: question.selectionReason ?? (question.kind === 'main_idea' ? 'main_idea' : 'default_review'),
    }));
  }
  const maxAdaptive = options.maxAdaptive ?? 2;
  const validated = validateBank(bank, blocks).questions;
  const segmentIds = observableSegmentIds(blocks);
  const selected: SelectedReviewQuestion[] = [];
  const used = new Set<string>();

  const ranked = rankReviewSegments(segments, segmentIds, options);

  const primarySegment = (question: ReviewQuestion): string => {
    for (const item of ranked) {
      if (evidenceSegmentIds(question).has(item.segmentId)) return item.segmentId;
    }
    return question.evidence[0]?.segmentId ?? '';
  };

  // 1. Câu ý chính làm câu chung, không phụ thuộc điểm đoạn.
  const mainIdea = validated.find((question) => question.kind === 'main_idea' && !used.has(question.id));
  if (mainIdea) {
    used.add(mainIdea.id);
    selected.push({
      questionId: mainIdea.id,
      segmentId: primarySegment(mainIdea) || null,
      reason: 'main_idea',
    });
  }

  const available = () => validated.filter((question) => !used.has(question.id));

  // Câu thử lại tương đương giữ cho lần thử sau; chỉ dùng làm câu thường khi
  // ngân hàng không còn lựa chọn khác.
  const retryTargets = new Set(
    validated.flatMap((question) => (question.retryQuestionId ? [question.retryQuestionId] : [])),
  );
  const preferNotRetry = (questions: ReviewQuestion[]): ReviewQuestion[] =>
    questions.sort((a, b) => {
      const aRetry = retryTargets.has(a.id) ? 1 : 0;
      const bRetry = retryTargets.has(b.id) ? 1 : 0;
      if (aRetry !== bRetry) return aRetry - bRetry;
      return bank.questions.indexOf(a) - bank.questions.indexOf(b);
    });

  const pickForSegment = (
    segmentId: string,
  ): { question: ReviewQuestion; reason: ReviewSelectionReason } | null => {
    const signals = segments[segmentId];
    if (!signals) return null;
    const touches = (question: ReviewQuestion) => evidenceSegmentIds(question).has(segmentId);
    const gazeSupported = Boolean(options.gazeEnabled && (signals.gaze?.revisitCount ?? 0) >= 1);
    const signalReason: ReviewSelectionReason = gazeSupported
      ? 'gaze_supported'
      : signals.hasHighlight
        ? 'marked_for_review'
        : 'lookup';

    // Hai vùng tra khác nhau: ưu tiên câu nghĩa từ trong ngữ cảnh khi vùng tra
    // giao với cụm từ được hỏi.
    if (distinctLookupCount(signals) >= 1) {
      const vocabulary = preferNotRetry(
        available().filter(
          (question) =>
            question.kind === 'vocabulary_in_context' &&
            touches(question) &&
            lookupTouchesPhrase(question, blocks, signals),
        ),
      )[0];
      if (vocabulary) return { question: vocabulary, reason: signalReason };
    }
    // Quay lại giữa hai đoạn có căn cứ chung: ưu tiên câu nối ý.
    if (signals.userRevisitCount >= 1 && signals.lastRevisitFrom) {
      const fromSegmentId = signals.lastRevisitFrom;
      const connective = preferNotRetry(
        available().filter(
          (question) =>
            question.kind === 'inference' &&
            touches(question) &&
            evidenceSegmentIds(question).has(fromSegmentId),
        ),
      )[0];
      if (connective) return { question: connective, reason: 'revisit' };
    }
    // Dấu Khó hiểu: câu chi tiết hoặc suy luận đã duyệt.
    if (signals.hasHighlight) {
      const detail = preferNotRetry(
        available().filter(
          (question) =>
            (question.kind === 'detail' || question.kind === 'inference') && touches(question),
        ),
      )[0];
      if (detail) return { question: detail, reason: signalReason };
    }
    // Thiếu loại ưu tiên: dùng câu cùng đoạn, rồi câu ôn mặc định. Câu từ vựng
    // không khớp vùng tra chỉ dùng khi không còn câu khác.
    const fallback = preferNotRetry(
      available().filter((question) => question.kind !== 'main_idea' && touches(question)),
    ).sort((a, b) => {
      const aVocab = a.kind === 'vocabulary_in_context' ? 1 : 0;
      const bVocab = b.kind === 'vocabulary_in_context' ? 1 : 0;
      return aVocab - bVocab;
    })[0];
    if (fallback) return { question: fallback, reason: signalReason };
    return null;
  };

  // 2–4. Mỗi đoạn xếp hạng nhận tối đa một câu, phân bổ sang hai đoạn khi có thể.
  for (const item of ranked) {
    if (selected.filter((item) => item.reason !== 'main_idea').length >= maxAdaptive) break;
    const pick = pickForSegment(item.segmentId);
    if (!pick) continue;
    used.add(pick.question.id);
    selected.push({
      questionId: pick.question.id,
      segmentId: pick.reason === 'default_review' ? primarySegment(pick.question) : item.segmentId,
      reason: pick.reason,
    });
  }

  // Thiếu tín hiệu: điền nốt bằng câu ôn mặc định đã duyệt, ưu tiên đoạn chưa có câu.

  return selected;
}

// --- Lượt ôn: ghi kết quả từng lần làm -------------------------------------

export type ReviewStage = 'first' | 'retry';
export type ReviewResult = 'correct' | 'incorrect' | 'skipped';
export type ReviewStatus = 'active' | 'finished';

export interface ReviewAttempt {
  questionId: string;
  /** Mã câu gốc khi thử lại bằng câu tương đương. */
  originQuestionId?: string;
  stage: ReviewStage;
  choiceId?: string;
  result: ReviewResult;
  supportUsed: ReviewSupport[];
}

export interface PendingRetry {
  questionId: string;
  originQuestionId: string;
  /** Thử lại chính câu đó khi thiếu câu tương đương. */
  sameQuestion: boolean;
}

export interface ReviewRecord {
  reviewId: string;
  articleId: string;
  contentVersion: string;
  questions: SelectedReviewQuestion[];
  attempts: ReviewAttempt[];
  currentIndex: number;
  currentChoiceId: string | null;
  pendingRetry: PendingRetry | null;
  equivalentRetryUsed: boolean;
  supportUsed: ReviewSupport[];
  status: ReviewStatus;
  startedAt: number;
}

const newReviewId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `review-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function startReviewRecord(
  bank: QuestionBank,
  selected: SelectedReviewQuestion[],
  startedAt = Date.now(),
): ReviewRecord {
  return {
    reviewId: newReviewId(),
    articleId: bank.articleId,
    contentVersion: bank.contentVersion,
    questions: selected,
    attempts: [],
    currentIndex: 0,
    currentChoiceId: null,
    pendingRetry: null,
    equivalentRetryUsed: false,
    supportUsed: [],
    status: 'active',
    startedAt,
  };
}

/** Tạo lượt mới khi người học muốn làm lại từ đầu. */
export function restartReviewRecord(
  bank: QuestionBank,
  segments: Record<string, SegmentSignals>,
  blocks: ReadingBlock[],
  options: SelectQuestionsOptions = {},
  startedAt = Date.now(),
): ReviewRecord {
  return startReviewRecord(
    bank,
    selectReviewQuestions(bank, segments, blocks, options),
    startedAt,
  );
}

export function questionById(bank: QuestionBank, questionId: string): ReviewQuestion | null {
  return bank.questions.find((question) => question.id === questionId) ?? null;
}

export function currentSelection(record: ReviewRecord): SelectedReviewQuestion | null {
  return record.questions[record.currentIndex] ?? null;
}

/** Câu đang hiển thị: câu thử lại nếu có, nếu không là câu hiện tại của lượt. */
export function displayQuestion(record: ReviewRecord, bank: QuestionBank): ReviewQuestion | null {
  if (record.pendingRetry) return questionById(bank, record.pendingRetry.questionId);
  const selection = currentSelection(record);
  return selection ? questionById(bank, selection.questionId) : null;
}

export type ReviewPhase = 'answering' | 'checked' | 'retrying' | 'summary';

export interface CurrentQuestionState {
  question: ReviewQuestion;
  phase: ReviewPhase;
  /** Lần làm gần nhất của câu gốc hiện tại (kể cả thử lại). */
  lastAttempt: ReviewAttempt | null;
  originQuestionId: string;
}

export function currentQuestionState(
  record: ReviewRecord,
  bank: QuestionBank,
): CurrentQuestionState | null {
  const selection = currentSelection(record);
  if (!selection) return null;
  if (record.status === 'finished') {
    const question = questionById(bank, selection.questionId);
    return question ? { question, phase: 'summary', lastAttempt: null, originQuestionId: question.id } : null;
  }
  const originQuestionId = selection.questionId;
  const lastAttempt =
    [...record.attempts]
      .reverse()
      .find((attempt) => (attempt.originQuestionId ?? attempt.questionId) === originQuestionId) ??
    null;
  const questionId = record.pendingRetry?.questionId ?? lastAttempt?.questionId ?? originQuestionId;
  const question = questionById(bank, questionId);
  if (!question) return null;
  const phase: ReviewPhase = record.pendingRetry
    ? 'retrying'
    : lastAttempt
      ? 'checked'
      : 'answering';
  return { question, phase, lastAttempt, originQuestionId };
}

export function setChoice(record: ReviewRecord, choiceId: string | null): ReviewRecord {
  return { ...record, currentChoiceId: choiceId };
}

export function recordSupport(record: ReviewRecord, support: ReviewSupport): ReviewRecord {
  if (record.supportUsed.includes(support)) return record;
  return { ...record, supportUsed: [...record.supportUsed, support] };
}

export interface ConfirmResult {
  record: ReviewRecord;
  correct: boolean;
}

/** Xác nhận đáp án: ghi đúng một lần làm cho câu đang hiển thị. */
export function confirmAnswer(
  record: ReviewRecord,
  bank: QuestionBank,
  choiceId: string,
): ConfirmResult | null {
  const question = displayQuestion(record, bank);
  const selection = currentSelection(record);
  if (!question || !selection || record.status === 'finished') return null;
  if (!question.choices.some((choice) => choice.id === choiceId)) return null;
  // Chốt lựa chọn đầu tiên đúng một lần: sau khi đã kiểm tra thì không ghi thêm
  // lần làm thứ hai cho cùng một pha.
  if (
    !record.pendingRetry &&
    record.attempts.some(
      (attempt) => (attempt.originQuestionId ?? attempt.questionId) === selection.questionId,
    )
  ) {
    return null;
  }
  const pending = record.pendingRetry;
  const attempt: ReviewAttempt = {
    questionId: question.id,
    ...(pending ? { originQuestionId: pending.originQuestionId } : {}),
    stage: pending ? 'retry' : 'first',
    choiceId,
    result: choiceId === question.correctChoiceId ? 'correct' : 'incorrect',
    supportUsed: record.supportUsed,
  };
  return {
    record: {
      ...record,
      attempts: [...record.attempts, attempt],
      currentChoiceId: choiceId,
      pendingRetry: null,
      supportUsed: [],
    },
    correct: attempt.result === 'correct',
  };
}

/**
 * Cho một lần thử lại: ưu tiên câu tương đương trong ngân hàng (một câu
 * tương đương thêm tối đa mỗi lượt ôn), thiếu thì thử lại chính câu đó.
 */
export function beginRetry(record: ReviewRecord, bank: QuestionBank): ReviewRecord {
  const selection = currentSelection(record);
  if (!selection || record.status === 'finished' || record.pendingRetry) return record;
  const lastAttempt = currentQuestionState(record, bank)?.lastAttempt;
  if (lastAttempt?.stage !== 'first' || lastAttempt.result !== 'incorrect') return record;
  const origin = questionById(bank, selection.questionId);
  if (!origin) return record;
  const retryId = origin.retryQuestionId;
  const retryQuestion = retryId ? questionById(bank, retryId) : null;
  if (!record.equivalentRetryUsed && retryQuestion && retryQuestion.id !== origin.id) {
    return {
      ...record,
      pendingRetry: {
        questionId: retryQuestion.id,
        originQuestionId: origin.id,
        sameQuestion: false,
      },
      equivalentRetryUsed: true,
      currentChoiceId: null,
    };
  }
  return {
    ...record,
    pendingRetry: { questionId: origin.id, originQuestionId: origin.id, sameQuestion: true },
    currentChoiceId: null,
  };
}

/** Bỏ qua câu đang hiển thị, lưu kết quả `skipped` riêng. */
export function skipCurrent(record: ReviewRecord, bank: QuestionBank): ReviewRecord {
  const question = displayQuestion(record, bank);
  if (!question || record.status === 'finished') return record;
  const pending = record.pendingRetry;
  if (
    !pending &&
    record.attempts.some(
      (attempt) => (attempt.originQuestionId ?? attempt.questionId) === question.id,
    )
  ) {
    // Câu đã có kết quả lần đầu: bỏ qua lúc này không ghi thêm lần làm.
    return record;
  }
  const attempt: ReviewAttempt = {
    questionId: question.id,
    ...(pending ? { originQuestionId: pending.originQuestionId } : {}),
    stage: pending ? 'retry' : 'first',
    result: 'skipped',
    supportUsed: record.supportUsed,
  };
  return {
    ...record,
    attempts: [...record.attempts, attempt],
    pendingRetry: null,
    supportUsed: [],
  };
}

/** Chuyển sang câu tiếp theo; hết câu thì kết thúc lượt ôn. */
export function advanceReview(record: ReviewRecord): ReviewRecord {
  if (record.status === 'finished') return record;
  if (record.currentIndex + 1 >= record.questions.length) {
    return { ...record, status: 'finished', pendingRetry: null, currentChoiceId: null };
  }
  return {
    ...record,
    currentIndex: record.currentIndex + 1,
    currentChoiceId: null,
    pendingRetry: null,
    supportUsed: [],
  };
}

// --- Phản hồi --------------------------------------------------------------

export const DEFAULT_HINT =
  'Hãy đọc lại câu nguồn ở dưới rồi cân nhắc lại lựa chọn của mình.';

/** Gợi ý bước đầu theo lựa chọn của người học. */
export function hintFor(question: ReviewQuestion, choiceId: string | null): string {
  if (!choiceId) return DEFAULT_HINT;
  return question.choiceFeedback[choiceId]?.hint ?? DEFAULT_HINT;
}

/** Giải thích cho đáp án đúng; thiếu giải thích riêng thì dùng dạng chung. */
export function explanationFor(question: ReviewQuestion): string {
  const explanation = question.choiceFeedback[question.correctChoiceId]?.explanation;
  if (explanation) return explanation;
  const correct = question.choices.find((choice) => choice.id === question.correctChoiceId);
  return correct ? `Đáp án phù hợp nhất là “${correct.text}”.` : '';
}

// --- Tóm tắt cuối lượt -----------------------------------------------------

export interface ReviewSummary {
  total: number;
  /** Câu làm đúng ngay lần đầu. */
  understoodFirst: Array<{ questionId: string; prompt: string; segmentId: string | null }>;
  /** Câu làm được sau gợi ý (đúng ở lần thử lại). */
  understoodAfterSupport: Array<{ questionId: string; prompt: string; segmentId: string | null }>;
  /** Câu còn sai sau hỗ trợ hoặc bị bỏ qua: đoạn nên xem lại. */
  needReview: Array<{ questionId: string; prompt: string; segmentId: string | null }>;
  /** Đoạn có dấu Khó đọc: gợi ý hỗ trợ tiếp cận chữ, không phải câu hỏi. */
  hardToReadSegments: Array<{ segmentId: string }>;
}

export function reviewSummary(
  record: ReviewRecord,
  bank: QuestionBank,
  segments: Record<string, SegmentSignals> = {},
): ReviewSummary {
  const summary: ReviewSummary = {
    total: record.questions.length,
    understoodFirst: [],
    understoodAfterSupport: [],
    needReview: [],
    hardToReadSegments: [],
  };
  const describe = (questionId: string, segmentId: string | null) => {
    const question = questionById(bank, questionId);
    return {
      questionId,
      prompt: question?.prompt ?? questionId,
      segmentId,
    };
  };
  const segmentOf = (questionId: string): string | null => {
    const found = record.questions.find((item) => item.questionId === questionId);
    return found?.segmentId ?? questionById(bank, questionId)?.evidence[0]?.segmentId ?? null;
  };
  for (const selection of record.questions) {
    const attempts = record.attempts.filter(
      (attempt) => (attempt.originQuestionId ?? attempt.questionId) === selection.questionId,
    );
    const first = attempts.find((attempt) => attempt.stage === 'first');
    const retry = attempts.find((attempt) => attempt.stage === 'retry');
    const entry = describe(selection.questionId, selection.segmentId);
    if (first?.result === 'correct') {
      summary.understoodFirst.push(entry);
    } else if (retry?.result === 'correct') {
      summary.understoodAfterSupport.push(entry);
    } else {
      summary.needReview.push({
        ...entry,
        segmentId: entry.segmentId ?? segmentOf(selection.questionId),
      });
    }
  }
  for (const [segmentId, signals] of Object.entries(segments)) {
    if (signals.userMarkedHardToRead) summary.hardToReadSegments.push({ segmentId });
  }
  return summary;
}

// --- Lưu/khôi phục tiến độ lượt ôn ------------------------------------------

const SUPPORT_VALUES: ReviewSupport[] = ['listen_question', 'view_source'];
const RESULTS: ReviewResult[] = ['correct', 'incorrect', 'skipped'];
const STAGES: ReviewStage[] = ['first', 'retry'];
const REASONS: ReviewSelectionReason[] = [
  'main_idea',
  'lookup',
  'marked_for_review',
  'revisit',
  'gaze_supported',
  'default_review',
];

/** Khôi phục tiến độ lượt ôn; trả null khi không khớp ngân hàng hoặc hỏng cấu trúc. */
export function sanitizeReviewRecord(
  raw: unknown,
  bank: QuestionBank,
  documentId: string,
  session: ReadingSession,
): ReviewRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  if (record.articleId !== bank.articleId) return null;
  if (record.contentVersion !== bank.contentVersion) return null;
  if (session.documentId !== documentId || session.contentVersion !== bank.contentVersion) {
    return null;
  }
  if (typeof record.reviewId !== 'string' || !record.reviewId) return null;
  if (!Array.isArray(record.questions) || record.questions.length === 0) return null;
  const questions: SelectedReviewQuestion[] = [];
  for (const item of record.questions) {
    if (!item || typeof item !== 'object') return null;
    const entry = item as Record<string, unknown>;
    if (typeof entry.questionId !== 'string' || !questionById(bank, entry.questionId)) return null;
    if (typeof entry.reason !== 'string' || !REASONS.includes(entry.reason as ReviewSelectionReason)) {
      return null;
    }
    if (entry.segmentId !== null && typeof entry.segmentId !== 'string') return null;
    questions.push({
      questionId: entry.questionId,
      segmentId: (entry.segmentId as string | null) ?? null,
      reason: entry.reason as ReviewSelectionReason,
    });
  }
  const currentIndex = record.currentIndex;
  if (
    typeof currentIndex !== 'number' ||
    !Number.isInteger(currentIndex) ||
    currentIndex < 0 ||
    currentIndex >= questions.length
  ) {
    return null;
  }
  if (!Array.isArray(record.attempts)) return null;
  const attempts: ReviewAttempt[] = [];
  for (const item of record.attempts) {
    if (!item || typeof item !== 'object') return null;
    const attempt = item as Record<string, unknown>;
    if (typeof attempt.questionId !== 'string' || !questionById(bank, attempt.questionId)) return null;
    if (attempt.originQuestionId !== undefined) {
      if (typeof attempt.originQuestionId !== 'string' || !questionById(bank, attempt.originQuestionId)) {
        return null;
      }
    }
    if (attempt.stage !== 'first' && attempt.stage !== 'retry') return null;
    if (attempt.result !== 'correct' && attempt.result !== 'incorrect' && attempt.result !== 'skipped') {
      return null;
    }
    if (attempt.choiceId !== undefined && typeof attempt.choiceId !== 'string') return null;
    const support = Array.isArray(attempt.supportUsed)
      ? attempt.supportUsed.filter(
          (value): value is ReviewSupport =>
            typeof value === 'string' && SUPPORT_VALUES.includes(value as ReviewSupport),
        )
      : [];
    attempts.push({
      questionId: attempt.questionId,
      ...(attempt.originQuestionId !== undefined
        ? { originQuestionId: attempt.originQuestionId as string }
        : {}),
      stage: attempt.stage as ReviewStage,
      ...(attempt.choiceId !== undefined ? { choiceId: attempt.choiceId as string } : {}),
      result: attempt.result as ReviewResult,
      supportUsed: support,
    });
  }
  let pendingRetry: PendingRetry | null = null;
  if (record.pendingRetry && typeof record.pendingRetry === 'object') {
    const pending = record.pendingRetry as Record<string, unknown>;
    if (
      typeof pending.questionId !== 'string' ||
      !questionById(bank, pending.questionId) ||
      typeof pending.originQuestionId !== 'string' ||
      !questionById(bank, pending.originQuestionId) ||
      typeof pending.sameQuestion !== 'boolean'
    ) {
      return null;
    }
    pendingRetry = {
      questionId: pending.questionId,
      originQuestionId: pending.originQuestionId,
      sameQuestion: pending.sameQuestion,
    };
  }
  if (
    (record.currentChoiceId !== null && typeof record.currentChoiceId !== 'string') ||
    typeof record.equivalentRetryUsed !== 'boolean' ||
    (record.status !== 'active' && record.status !== 'finished') ||
    typeof record.startedAt !== 'number'
  ) {
    return null;
  }
  const supportUsed = Array.isArray(record.supportUsed)
    ? record.supportUsed.filter(
        (value): value is ReviewSupport =>
          typeof value === 'string' && SUPPORT_VALUES.includes(value as ReviewSupport),
      )
    : [];
  return {
    reviewId: record.reviewId,
    articleId: bank.articleId,
    contentVersion: bank.contentVersion,
    questions,
    attempts,
    currentIndex,
    currentChoiceId: record.currentChoiceId as string | null,
    pendingRetry,
    equivalentRetryUsed: record.equivalentRetryUsed as boolean,
    supportUsed,
    status: record.status as ReviewStatus,
    startedAt: record.startedAt as number,
  };
}

/** Ghi tiến độ lượt ôn vào cùng khóa phiên đọc; storage lỗi thì bỏ qua. */
export function persistReviewRecord(
  storage: SessionStorageLike,
  session: ReadingSession,
  record: ReviewRecord | null,
  userId: string | number | null,
  bank?: QuestionBank,
): void {
  const previous = loadSessionEnvelope(storage);
  saveSessionEnvelope(storage, {
    schemaVersion: 1,
    userId,
    session,
    review: record,
    questionBank: bank,
    ...(previous?.session.sessionId === session.sessionId && previous.userId === userId
      ? { questionConsent: previous.questionConsent } : {}),
  });
}

export function loadReviewRecord(
  storage: SessionStorageLike,
  bank: QuestionBank,
  documentId: string,
  session: ReadingSession,
): ReviewRecord | null {
  const envelope = loadSessionEnvelope(storage);
  if (envelope?.session.sessionId !== session.sessionId) return null;
  return sanitizeReviewRecord(envelope.review, bank, documentId, session);
}

export const REVIEW_SUPPORTS = SUPPORT_VALUES;
export const REVIEW_STAGES = STAGES;
export const REVIEW_RESULTS = RESULTS;
