import { apiFetch } from './api';
import type { DocumentHighlight, ReadingBlock } from './document';
import { emptySignals, isObservableBlock, type ReadingSession } from './reading-session';
import { validateBank, type QuestionBank, type ReviewQuestion, type ReviewQuestionKind, type ReviewSelectionReason } from './reading-review';

/** Nhiều tín hiệu (note, nghe, tra từ) thì làm 7 câu, ít thì 6 câu. */
export const QUESTION_TARGET_MAX = 7;
export const QUESTION_TARGET_MIN = 6;
/** Số đoạn có tín hiệu trở lên coi là "nhiều", đủ điều kiện làm bộ 7 câu. */
const SIGNAL_RICH_THRESHOLD = 4;
export const QUESTION_PROMPT_VERSION = 'reading_questions_v2';
export interface QuestionSource { id: string; text: string; start: number }
export interface QuestionTarget {
  slotId: string;
  segmentId: string;
  kind: ReviewQuestionKind;
  phrase?: string;
  reason: 'marked' | 'lookup' | 'revisit' | 'coverage';
}
export interface ReadingQuestionsInput {
  documentId: string;
  contentVersion: string;
  segments: QuestionSource[];
  slots: QuestionTarget[];
  partialSource: boolean;
}
export interface QuestionBatch extends ReadingQuestionsInput {
  targetCount: number;
  promptVersion: typeof QUESTION_PROMPT_VERSION;
  readingCompleted: true;
  consent: true;
  acceptedQuestionSummaries: Array<{ prompt: string; testedPoint: string }>;
}

// Preserve a continuous excerpt and its original UTF-16 offsets.
function excerpt(block: ReadingBlock, focus = 0): QuestionSource {
  const maxLength = 1000;
  let start = 0;
  if (focus >= maxLength) {
    start = [...new Intl.Segmenter('vi', { granularity: 'sentence' }).segment(block.text)]
      .findLast(s => s.index <= focus)?.index ?? 0;
    // A single long sentence still needs to include the selected range.
    if (focus - start >= maxLength) start = focus;
  }
  if (start > 0 && /[\uDC00-\uDFFF]/u.test(block.text[start])) start--;
  let text = block.text.slice(start, start + maxLength);
  if (start + text.length < block.text.length) {
    const end = [...text.matchAll(/[.!?…](?:\s|$)/gu)].at(-1);
    if (end && end.index > focus - start) text = text.slice(0, end.index + end[0].trimEnd().length);
    if (/[\uD800-\uDBFF]$/u.test(text)) text = text.slice(0, -1);
  }
  return { id: block.id, start, text };
}

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Ghép xen kẽ phần có tín hiệu và phần bù ngẫu nhiên để trộn đều hai nhóm. */
function interleave(signalIds: string[], fillerIds: string[]): string[] {
  const mixed: string[] = [];
  let signalIndex = 0;
  let fillerIndex = 0;
  while (signalIndex < signalIds.length || fillerIndex < fillerIds.length) {
    if (signalIndex < signalIds.length) mixed.push(signalIds[signalIndex++]);
    if (fillerIndex < fillerIds.length) mixed.push(fillerIds[fillerIndex++]);
  }
  return mixed;
}

export function prepareReadingQuestions(
  blocks: ReadingBlock[], session: ReadingSession, highlights: DocumentHighlight[] = [],
): ReadingQuestionsInput {
  const observable = blocks.filter(isObservableBlock);
  const signals = Object.fromEntries(observable.map(block => [block.id, {
    ...(session.segments[block.id] ?? emptySignals()),
    // This flag represents the existing document highlight, never a separate review mark.
    hasHighlight: highlights.some(h => h.segmentId === block.id && h.start >= 0 && h.end > h.start && h.end <= block.text.length),
  }]));
  const hasSignal = (id: string) => {
    const signal = signals[id];
    return Boolean(signal.hasHighlight || signal.lookupRanges.length || signal.selectionListenCount > 0
      || signal.userMarkedHardToRead);
  };
  const signalIds = observable.map(b => b.id).filter(hasSignal);
  const fillerIds = shuffled(observable.map(b => b.id).filter(id => !hasSignal(id)))
    .slice(0, Math.max(0, (signalIds.length >= SIGNAL_RICH_THRESHOLD ? QUESTION_TARGET_MAX : QUESTION_TARGET_MIN) - signalIds.length));
  const selected = interleave(signalIds, fillerIds);

  const fullFits = observable.length <= 8 && observable.reduce((n, b) => n + b.text.length, 0) <= 8000;
  const segments = observable.map(block => {
    if (fullFits) return { id: block.id, text: block.text, start: 0 };
    const focus = highlights.find(h => h.segmentId === block.id)?.start
      ?? signals[block.id].lookupRanges[0]?.start ?? 0;
    return excerpt(block, focus);
  }).filter(s => s.text.trim());
  const slots: QuestionTarget[] = selected.map((segmentId, index) => {
    const source = segments.find(s => s.id === segmentId);
    const signal = signals[segmentId];
    if (!source || !signal) return { slotId: 'q' + (index + 1), segmentId, kind: 'detail' as const, reason: 'coverage' as const };
    const range = signal.lookupRanges.find(r => r.start >= source.start && r.end <= source.start + source.text.length && r.end - r.start <= 120);
    const kind: ReviewQuestionKind = range ? 'vocabulary_in_context'
      : index % 3 === 2 ? 'inference' : 'detail';
    return {
      slotId: 'q' + (index + 1), segmentId, kind,
      ...(range ? { phrase: source.text.slice(range.start - source.start, range.end - source.start) } : {}),
      reason: signal.hasHighlight || signal.userMarkedHardToRead ? 'marked'
        : range ? 'lookup'
        : signal.selectionListenCount > 0 ? 'revisit' : 'coverage',
    };
  });
  return {
    documentId: session.documentId, contentVersion: session.contentVersion, segments, slots,
    // A long document's batch only has excerpts, even if later batches cover more.
    partialSource: !fullFits || blocks.some(b => b.type === 'snapshot' || b.type === 'table'),
  };
}

function sourceIdsFor(slot: QuestionTarget): string[] {
  return [slot.segmentId];
}

export function batchReadingQuestions(input: ReadingQuestionsInput, slots = input.slots): ReadingQuestionsInput[] {
  const batches: ReadingQuestionsInput[] = [];
  for (const slot of slots) {
    const needed = sourceIdsFor(slot);
    let current = batches.at(-1);
    const combined = [...new Set([...(current?.segments.map(s => s.id) ?? []), ...needed])];
    if (!current || combined.length > 8 || input.segments.filter(s => combined.includes(s.id)).reduce((n, s) => n + s.text.length, 0) > 8000) {
      current = { ...input, segments: [], slots: [] };
      batches.push(current);
    }
    const allowed = new Set([...current.segments.map(s => s.id), ...needed]);
    current.segments = input.segments.filter(s => allowed.has(s.id));
    current.slots.push(slot);
  }
  return batches;
}

const reasonFor = (slot: QuestionTarget): ReviewSelectionReason =>
  slot.reason === 'marked' ? 'marked_for_review' : slot.reason === 'coverage' ? 'default_review' : slot.reason;

function normalized(text: string): string {
  return text.normalize('NFC').toLocaleLowerCase('vi').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export async function generateReadingQuestions(
  input: ReadingQuestionsInput, blocks: ReadingBlock[], signal: AbortSignal, previous?: QuestionBank,
): Promise<QuestionBank> {
  const targetCount = input.slots.length;
  const accepted = new Map<string, ReviewQuestion>(
    previous?.contentVersion === input.contentVersion && previous.articleId === input.documentId
      ? previous.questions.map(q => [q.id, q]) : [],
  );
  let pending = input.slots.filter(s => !accepted.has(s.slotId));
  let serviceError = '';
  // Gọi một batch: gửi yêu cầu, kiểm tra và nhận từng câu hợp lệ vào `accepted`.
  const requestBatch = async (batch: ReadingQuestionsInput): Promise<void> => {
    const request: QuestionBatch = {
      ...batch, targetCount, promptVersion: QUESTION_PROMPT_VERSION,
      readingCompleted: true, consent: true,
      acceptedQuestionSummaries: [...accepted.values()].map(q => ({
        prompt: q.prompt, testedPoint: q.choiceFeedback[q.correctChoiceId]?.explanation ?? q.prompt,
      })),
    };
    const response = await apiFetch<{ documentId: string; contentVersion: string; questions: ReviewQuestion[] }>(
      '/assist/reading-questions', { method: 'POST', body: JSON.stringify(request), signal });
    signal.throwIfAborted();
    if (response.documentId !== input.documentId || response.contentVersion !== input.contentVersion || !Array.isArray(response.questions)) {
      throw new Error('Câu hỏi không khớp tài liệu. Hãy thử lại.');
    }
    for (const q of response.questions) {
      try {
        const slot = batch.slots.find(s => s.slotId === q.id);
        if (!slot || accepted.has(q.id) || q.articleId !== input.documentId || q.kind !== slot.kind
          || q.choices.length !== 4 || new Set(q.choices.map(c => c.id)).size !== 4
          || !['a', 'b', 'c', 'd'].every(id => q.choices.some(c => c.id === id) && q.choiceFeedback[id]?.hint && q.choiceFeedback[id]?.explanation)) continue;
        if (!q.evidence.every(e => {
          const source = batch.segments.find(s => s.id === e.segmentId);
          return source && e.start !== undefined && e.end !== undefined && e.start >= source.start
            && e.end <= source.start + source.text.length
            && source.text.slice(e.start - source.start, e.end - source.start) === e.quote;
        })) continue;
        if (!q.evidence.some(e => e.segmentId === slot.segmentId)) continue;
        if (slot.kind === 'vocabulary_in_context' && q.askedPhrase !== slot.phrase) continue;
        if (!validateBank({ articleId: input.documentId, contentVersion: input.contentVersion, questions: [q] }, blocks).questions.length) continue;
        if ([...accepted.values()].some(other => normalized(other.prompt) === normalized(q.prompt)
          || normalized(other.choiceFeedback[other.correctChoiceId]?.explanation ?? '') === normalized(q.choiceFeedback[q.correctChoiceId]?.explanation ?? ''))) continue;
        accepted.set(q.id, { ...q, selectionReason: reasonFor(slot) });
      } catch { /* A malformed individual question does not discard valid slots. */ }
    }
  };
  // Initial generation followed by at most two repairs, never a full regeneration.
  // Các batch trong cùng vòng độc lập nên chạy song song; vòng sửa lỗi vẫn tuần
  // tự vì cần danh sách câu đã nhận để tránh lặp ý.
  for (let round = 0; round < 3 && pending.length; round++) {
    signal.throwIfAborted();
    const outcomes = await Promise.allSettled(
      batchReadingQuestions(input, pending).map((batch) => requestBatch(batch)),
    );
    const failure = outcomes.find((outcome) => outcome.status === 'rejected');
    if (failure) {
      signal.throwIfAborted();
      const error = failure.reason;
      serviceError = error instanceof Error ? error.message : 'Không thể tạo câu hỏi.';
      // Network, auth, rate limit or invalid envelope: retain accepted slots, let the reader retry.
      return finishBank(input, accepted, serviceError);
    }
    const usedSegments = new Set([...accepted.values()].flatMap(q => q.evidence.map(e => e.segmentId)));
    const alternatives = input.segments.filter(s => !usedSegments.has(s.id) && !pending.some(p => p.segmentId === s.id));
    pending = pending.filter(s => !accepted.has(s.slotId)).map((slot, i) => {
      const source = alternatives[i % Math.max(1, alternatives.length)];
      return {
        slotId: slot.slotId, segmentId: source?.id ?? slot.segmentId,
        kind: 'detail', reason: source ? 'coverage' : slot.reason,
      };
    });
  }
  return finishBank(input, accepted, serviceError);
}

function finishBank(input: ReadingQuestionsInput, accepted: Map<string, ReviewQuestion>, error: string): QuestionBank {
  const targetCount = input.slots.length;
  const questions = input.slots.flatMap(slot => accepted.has(slot.slotId) ? [accepted.get(slot.slotId)!] : []);
  return {
    articleId: input.documentId, contentVersion: input.contentVersion, partialSource: input.partialSource, questions, sourcePlan: input,
    generation: {
      promptVersion: QUESTION_PROMPT_VERSION, targetCount,
      actualCount: questions.length, missingCount: targetCount - questions.length,
      status: questions.length === targetCount ? 'ready' : 'generation_incomplete',
      error,
    },
  };
}
