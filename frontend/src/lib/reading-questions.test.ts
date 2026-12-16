import { afterEach, describe, expect, it, vi } from 'vitest';
import { batchReadingQuestions, generateReadingQuestions, prepareReadingQuestions, type ReadingQuestionsInput } from './reading-questions';
import { createSession, emptySignals } from './reading-session';
import { selectReviewQuestions } from './reading-review';
import type { ReadingBlock } from './document';

const blocks: ReadingBlock[] = Array.from({ length: 15 }, (_, i) => ({
  id: 'p' + i, type: 'paragraph', text: `Đoạn ${i}: Lan chăm cây số ${i}. Lan ghi chiều cao của cây vào sổ.`,
}));
const plan = () => prepareReadingQuestions(blocks, createSession('doc', 'a'.repeat(64)));

function responseFor(input: ReadingQuestionsInput, omit: string[] = []) {
  return {
    documentId: input.documentId, contentVersion: input.contentVersion,
    questions: input.slots.filter(s => !omit.includes(s.slotId)).map(s => {
      const source = input.segments.find(p => p.id === s.segmentId)!;
      return {
        id: s.slotId, articleId: input.documentId, kind: s.kind, prompt: `Câu hỏi về ý ${s.slotId}?`,
        choices: ['a', 'b', 'c', 'd'].map(id => ({ id, text: `Lựa chọn ${id}` })),
        correctChoiceId: 'a', evidence: [{ segmentId: source.id, quote: source.text, start: source.start, end: source.start + source.text.length }],
        ...(s.phrase ? { askedPhrase: s.phrase } : {}),
        choiceFeedback: Object.fromEntries(['a', 'b', 'c', 'd'].map(id => [id, { hint: 'Xem thông tin trong đoạn.', explanation: `Giải thích ý ${s.slotId}, lựa chọn ${id}.` }])),
      };
    }),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('planning', () => {
  it('plans six without interactions, covers end of document, and bounds every batch', () => {
    const input = plan();
    expect(input.slots).toHaveLength(6);
    expect(new Set(input.slots.map(s => s.segmentId)).size).toBe(6);
    for (const batch of batchReadingQuestions(input)) {
      expect(batch.segments.length).toBeLessThanOrEqual(8);
      expect(batch.segments.reduce((n, s) => n + s.text.length, 0)).toBeLessThanOrEqual(8000);
      expect(batch.slots.every(s => batch.segments.some(p => p.id === s.segmentId))).toBe(true);
    }
    expect(JSON.stringify(input)).not.toContain('lookupRanges');
    expect(JSON.stringify(input)).not.toContain('visibleMs');
  });

  it('never plans a main idea slot', () => {
    const input = plan();
    expect(input.slots.every(s => s.kind === 'detail' || s.kind === 'inference' || s.kind === 'vocabulary_in_context')).toBe(true);
  });

  it('uses existing highlights first, in document order', () => {
    const session = createSession('doc', 'v');
    const input = prepareReadingQuestions(blocks, session, [{ segmentId: 'p10', start: 0, end: 4 }]);
    expect(input.slots.find(s => s.segmentId === 'p10')?.reason).toBe('marked');
    expect(new Set(input.slots.map(s => s.segmentId)).size).toBe(6);
  });

  it('treats lookups and listened segments as signals too', () => {
    const session = createSession('doc', 'v');
    session.segments.p2 = { ...emptySignals(), lookupRanges: [{ start: 0, end: 4 }] };
    session.segments.p5 = { ...emptySignals(), selectionListenCount: 1 };
    const input = prepareReadingQuestions(blocks, session);
    expect(input.slots.find(s => s.segmentId === 'p2')?.reason).toBe('lookup');
    expect(input.slots.find(s => s.segmentId === 'p5')?.reason).toBe('revisit');
    expect(new Set(input.slots.map(s => s.segmentId)).size).toBe(6);
  });

  it('maps long excerpts to exact UTF-16 positions', () => {
    const long: ReadingBlock[] = [{ id: 'long', type: 'paragraph', text: '😀 Em đọc sách. '.repeat(900) }];
    const input = prepareReadingQuestions(long, createSession('doc', 'v'), [{ segmentId: 'long', start: 9000, end: 9003 }]);
    for (const source of input.segments) expect(long[0].text.slice(source.start, source.start + source.text.length)).toBe(source.text);
    expect(input.partialSource).toBe(true);
  });

  it('fills the remaining slots with random un-signaled segments', () => {
    const session = createSession('doc', 'v');
    session.segments.p3 = { ...emptySignals(), userMarkedHardToRead: true };
    const input = prepareReadingQuestions(blocks, session);
    const ids = input.slots.map(s => s.segmentId);
    expect(ids).toContain('p3');
    expect(new Set(ids).size).toBe(6);
  });
});

describe('generation', () => {
  it('keeps all generated questions and targets the planned slot count', async () => {
    const input = plan();
    const fetch = vi.fn(async (_url, init) => new Response(JSON.stringify(responseFor(JSON.parse(init.body)))));
    vi.stubGlobal('fetch', fetch);
    const bank = await generateReadingQuestions(input, blocks, new AbortController().signal);
    expect(bank.questions).toHaveLength(input.slots.length);
    expect(selectReviewQuestions(bank, {}, blocks)).toHaveLength(input.slots.length);
    expect(bank.generation).toMatchObject({ actualCount: input.slots.length, missingCount: 0, status: 'ready' });
    for (const [, init] of fetch.mock.calls) {
      expect(JSON.parse(init.body)).toMatchObject({ consent: true, readingCompleted: true, targetCount: input.slots.length });
    }
  });

  it('only repairs missing slots', async () => {
    const requests: ReadingQuestionsInput[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url, init) => {
      const input = JSON.parse(init.body);
      requests.push(input);
      return new Response(JSON.stringify(responseFor(input, requests.length === 1 ? ['q2'] : [])));
    }));
    const bank = await generateReadingQuestions(plan(), blocks, new AbortController().signal);
    const repair = requests.at(-1)!;
    expect(repair.slots.map(s => s.slotId)).toEqual(['q2']);
    expect(repair.slots[0].segmentId).not.toBe(requests[0].slots.find(s => s.slotId === 'q2')?.segmentId);
    expect(bank.generation?.status).toBe('ready');
  });

  it('repairs a missing slot once, then stops', async () => {
    const requests: ReadingQuestionsInput[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url, init) => {
      requests.push(JSON.parse(init.body));
      return new Response(JSON.stringify(responseFor(JSON.parse(init.body), requests.length === 1 ? ['q2'] : [])));
    }));
    const bank = await generateReadingQuestions(plan(), blocks, new AbortController().signal);
    expect(requests).toHaveLength(2);
    expect(requests[1].slots.map(s => s.slotId)).toEqual(['q2']);
    expect(bank.generation).toMatchObject({ status: 'ready', actualCount: 6, missingCount: 0 });
  });

  it('rejects stale envelopes without retrying blindly', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ documentId: 'old', contentVersion: 'v', questions: [] })));
    vi.stubGlobal('fetch', fetch);
    const bank = await generateReadingQuestions(plan(), blocks, new AbortController().signal);
    expect(bank.questions).toHaveLength(0);
    expect(bank.generation?.error).toContain('không khớp');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('never calls the API after cancellation', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const controller = new AbortController();
    controller.abort();
    await expect(generateReadingQuestions(plan(), blocks, controller.signal)).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });
});
