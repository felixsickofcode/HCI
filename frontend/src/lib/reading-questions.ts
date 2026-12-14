import { apiFetch } from './api';
import type { DocumentHighlight, ReadingBlock } from './document';
import { emptySignals, isObservableBlock, type ReadingSession } from './reading-session';
import { rankReviewSegments, validateBank, type QuestionBank, type ReviewQuestion, type ReviewQuestionKind, type ReviewSelectionReason } from './reading-review';

export const QUESTION_TARGET_COUNT = 10;
export const QUESTION_PROMPT_VERSION = 'reading_questions_v2';
export interface QuestionSource { id: string; text: string; start: number }
export interface QuestionTarget {
  slotId: string;
  segmentId: string;
  kind: ReviewQuestionKind;
  phrase?: string;
  relatedSegmentId?: string;
  reason: 'main_idea' | 'marked' | 'lookup' | 'revisit' | 'coverage';
}
export interface ReadingQuestionsInput {
  documentId: string;
  contentVersion: string;
  segments: QuestionSource[];
  slots: QuestionTarget[];
  partialSource: boolean;
}
export interface QuestionBatch extends ReadingQuestionsInput {
  targetCount: 10;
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

function spreadIds(ids: string[], count: number): string[] {
  if (count <= 0 || !ids.length) return [];
  if (count === 1) return [ids[Math.floor(ids.length / 2)]];
  if (ids.length <= count) return ids;
  return Array.from({ length: count }, (_, i) => ids[Math.round(i * (ids.length - 1) / (count - 1))]);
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
  const ids = observable.map(b => b.id);
  const ranked = rankReviewSegments(signals, ids);
  ranked.sort((a, b) => Number(signals[b.segmentId].hasHighlight) - Number(signals[a.segmentId].hasHighlight)
    || b.score - a.score || a.sourceOrder - b.sourceOrder);
  const selected = ranked.slice(0, 9).map(r => r.segmentId);
  for (const id of [...spreadIds(ids.filter(id => !selected.includes(id)), 9 - selected.length), ...ids]) {
    if (selected.length >= 9) break;
    if (!selected.includes(id)) selected.push(id);
  }
  const fullFits = observable.length <= 8 && observable.reduce((n, b) => n + b.text.length, 0) <= 8000;
  const segments = observable.map(block => {
    if (fullFits) return { id: block.id, text: block.text, start: 0 };
    const focus = highlights.find(h => h.segmentId === block.id)?.start
      ?? signals[block.id].lookupRanges[0]?.start ?? 0;
    return excerpt(block, focus);
  }).filter(s => s.text.trim());
  const slots: QuestionTarget[] = [];
  if (segments.length) {
    slots.push({ slotId: 'q1', segmentId: segments[0].id, kind: 'main_idea', reason: 'main_idea' });
    for (let i = 0; i < 9; i++) {
      const segmentId = selected[i % selected.length];
      const source = segments.find(s => s.id === segmentId);
      if (!source) continue;
      const signal = signals[segmentId];
      const range = signal.lookupRanges.find(r => r.start >= source.start && r.end <= source.start + source.text.length && r.end - r.start <= 120);
      const markedRange = highlights.find(h => h.segmentId === segmentId && h.start >= source.start && h.end <= source.start + source.text.length && h.end - h.start <= 120);
      const phraseRange = range ?? markedRange;
      const related = signal.lastRevisitFrom && segments.some(s => s.id === signal.lastRevisitFrom) ? signal.lastRevisitFrom : undefined;
      const first = i < selected.length;
      slots.push({
        slotId: 'q' + (i + 2), segmentId,
        kind: first && phraseRange ? 'vocabulary_in_context' : first && related ? 'inference' : i % 3 === 2 ? 'inference' : 'detail',
        ...(first && phraseRange ? { phrase: source.text.slice(phraseRange.start - source.start, phraseRange.end - source.start) } : {}),
        ...(first && !phraseRange && related ? { relatedSegmentId: related } : {}),
        reason: signal.hasHighlight ? 'marked' : range ? 'lookup' : related ? 'revisit' : 'coverage',
      });
    }
  }
  return {
    documentId: session.documentId, contentVersion: session.contentVersion, segments, slots,
    // A long document's main-idea batch only has excerpts, even if later batches cover more.
    partialSource: !fullFits || blocks.some(b => b.type === 'snapshot' || b.type === 'table'),
  };
}

function sourceIdsFor(slot: QuestionTarget, input: ReadingQuestionsInput): string[] {
  if (slot.kind === 'main_idea') return spreadIds(input.segments.map(s => s.id), Math.min(8, input.segments.length));
  return [slot.segmentId, ...(slot.relatedSegmentId ? [slot.relatedSegmentId] : [])];
}

export function batchReadingQuestions(input: ReadingQuestionsInput, slots = input.slots): ReadingQuestionsInput[] {
  const batches: ReadingQuestionsInput[] = [];
  for (const slot of slots) {
    const needed = sourceIdsFor(slot, input);
    let current = batches.at(-1);
    const combined = [...new Set([...(current?.segments.map(s => s.id) ?? []), ...needed])];
    if (!current || combined.length > 8 || input.segments.filter(s => combined.includes(s.id)).reduce((n, s) => n + s.text.length, 0) > 8000) {
      current = { ...input, segments: [], slots: [] };
      batches.push(current);
    }
    const allowed = new Set([...current.segments.map(s => s.id), ...needed]);
    current.segments = input.segments.filter(s => allowed.has(s.id));
    // Main idea's anchor must belong to its actual source batch.
    current.slots.push(slot.kind === 'main_idea' ? { ...slot, segmentId: current.segments[0].id } : slot);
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
  const accepted = new Map<string, ReviewQuestion>(
    previous?.contentVersion === input.contentVersion && previous.articleId === input.documentId
      ? previous.questions.map(q => [q.id, q]) : [],
  );
  let pending = input.slots.filter(s => !accepted.has(s.slotId));
  let serviceError = '';
  // Initial generation followed by at most two repairs, never a full regeneration.
  for (let round = 0; round < 3 && pending.length; round++) {
    for (const batch of batchReadingQuestions(input, pending)) {
      signal.throwIfAborted();
      const request: QuestionBatch = {
        ...batch, targetCount: 10, promptVersion: QUESTION_PROMPT_VERSION,
        readingCompleted: true, consent: true,
        acceptedQuestionSummaries: [...accepted.values()].map(q => ({
          prompt: q.prompt, testedPoint: q.choiceFeedback[q.correctChoiceId]?.explanation ?? q.prompt,
        })),
      };
      try {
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
            if (slot.kind !== 'main_idea' && !q.evidence.some(e => e.segmentId === slot.segmentId)) continue;
            if (slot.relatedSegmentId && !q.evidence.some(e => e.segmentId === slot.relatedSegmentId)) continue;
            if (slot.kind === 'vocabulary_in_context' && q.askedPhrase !== slot.phrase) continue;
            if (!validateBank({ articleId: input.documentId, contentVersion: input.contentVersion, questions: [q] }, blocks).questions.length) continue;
            if ([...accepted.values()].some(other => normalized(other.prompt) === normalized(q.prompt)
              || normalized(other.choiceFeedback[other.correctChoiceId]?.explanation ?? '') === normalized(q.choiceFeedback[q.correctChoiceId]?.explanation ?? ''))) continue;
            accepted.set(q.id, { ...q, selectionReason: reasonFor(slot) });
          } catch { /* A malformed individual question does not discard valid slots. */ }
        }
      } catch (error) {
        signal.throwIfAborted();
        serviceError = error instanceof Error ? error.message : 'Không thể tạo câu hỏi.';
        // Network, auth, rate limit or invalid envelope: retain accepted slots, let the reader retry.
        return finishBank(input, accepted, serviceError);
      }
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
  const questions = input.slots.flatMap(slot => accepted.has(slot.slotId) ? [accepted.get(slot.slotId)!] : []);
  return {
    articleId: input.documentId, contentVersion: input.contentVersion, partialSource: input.partialSource, questions, sourcePlan: input,
    generation: {
      promptVersion: QUESTION_PROMPT_VERSION, targetCount: 10,
      actualCount: questions.length, missingCount: 10 - questions.length,
      status: questions.length === 10 ? 'ready' : 'generation_incomplete',
      error,
    },
  };
}
