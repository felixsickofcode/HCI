import { afterEach, describe, expect, it, vi } from 'vitest';
import { batchReadingQuestions, generateReadingQuestions, prepareReadingQuestions, type ReadingQuestionsInput } from './reading-questions';
import { createSession, emptySignals, mergeLookupRange, recordLookup } from './reading-session';
import { rankReviewSegments, resolveEvidenceRange, selectReviewQuestions } from './reading-review';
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

describe('milestone 1 signals', () => {
  it('merges overlap but keeps adjacent ranges and retry status distinct', () => {
    expect(mergeLookupRange([{ start: 0, end: 5 }], 5, 8).ranges).toHaveLength(2);
    expect(mergeLookupRange([{ start: 0, end: 5 }, { start: 8, end: 12 }], 3, 10).ranges).toEqual([{ start: 0, end: 12 }]);
    let session = recordLookup(createSession('doc', 'v'), 'p', 0, 4, 'failed');
    session = recordLookup(session, 'p', 0, 4, 'received');
    expect(session.segments.p.lookupRanges).toHaveLength(1);
    expect(session.segments.p.lookupResults?.[0].status).toBe('received');
  });

  it('uses actual highlight/lookup combinations, never time or TTS alone', () => {
    const signals = {
      a: { ...emptySignals(), lookupRanges: [{ start: 0, end: 4 }], userRevisitCount: 5 },
      b: { ...emptySignals(), visibleMs: 100000, selectionListenCount: 8, userRevisitCount: 9 },
      c: { ...emptySignals(), hasHighlight: true },
    };
    expect(rankReviewSegments(signals, ['a', 'b', 'c']).map(s => [s.segmentId, s.score])).toEqual([['c', 4], ['a', 3]]);
    expect(resolveEvidenceRange('😀 Em học. Em học.', { segmentId: 'p', quote: 'Em học.', start: 11, end: 18 })).toEqual({ start: 11, end: 18 });
  });
});

describe('10-question planning and generation', () => {
  it('plans ten without interactions, covers end of document, and bounds every batch', () => {
    const input = plan();
    expect(input.slots).toHaveLength(10);
    expect(input.slots.some(s => s.segmentId === 'p14')).toBe(true);
    for (const batch of batchReadingQuestions(input)) {
      expect(batch.segments.length).toBeLessThanOrEqual(8);
      expect(batch.segments.reduce((n, s) => n + s.text.length, 0)).toBeLessThanOrEqual(8000);
      expect(batch.slots.every(s => batch.segments.some(p => p.id === s.segmentId))).toBe(true);
    }
    expect(JSON.stringify(input)).not.toContain('lookupRanges');
    expect(JSON.stringify(input)).not.toContain('visibleMs');
  });

  it('uses existing highlights first, fills other paragraphs and ignores deleted dedicated marks', () => {
    const session = createSession('doc', 'v');
    session.segments.p1 = { ...emptySignals(), hasHighlight: true };
    const input = prepareReadingQuestions(blocks, session, [10, 11, 12].map(i => ({ segmentId: 'p' + i, start: 0, end: 4 })));
    expect(input.slots.slice(1, 4).map(s => s.segmentId)).toEqual(['p10', 'p11', 'p12']);
    expect(input.slots.filter(s => s.reason === 'marked')).toHaveLength(3);
    expect(new Set(input.slots.slice(1).map(s => s.segmentId)).size).toBe(9);
  });

  it('maps long excerpts to exact UTF-16 positions, including late selections', () => {
    const long: ReadingBlock[] = [{ id: 'long', type: 'paragraph', text: '😀 Em đọc sách. '.repeat(900) }];
    const input = prepareReadingQuestions(long, createSession('doc', 'v'), [{ segmentId: 'long', start: 9000, end: 9003 }]);
    for (const source of input.segments) expect(long[0].text.slice(source.start, source.start + source.text.length)).toBe(source.text);
    expect(input.segments[0].start).toBeGreaterThan(0);
    expect(input.partialSource).toBe(true);
    expect(input.slots).toHaveLength(10);
  });

  it('keeps all ten generated primary questions, including paragraphs with no signals', async () => {
    const fetch = vi.fn(async (_url, init) => new Response(JSON.stringify(responseFor(JSON.parse(init.body)))));
    vi.stubGlobal('fetch', fetch);
    const input = plan();
    const bank = await generateReadingQuestions(input, blocks, new AbortController().signal);
    expect(bank.questions).toHaveLength(10);
    expect(selectReviewQuestions(bank, {}, blocks)).toHaveLength(10);
    expect(bank.generation).toMatchObject({ actualCount: 10, missingCount: 0, status: 'ready' });
    for (const [, init] of fetch.mock.calls) {
      expect(JSON.parse(init.body)).toMatchObject({ consent: true, readingCompleted: true, targetCount: 10 });
    }
  });

  it('only repairs missing slots, retains accepted questions and changes source', async () => {
    const requests: ReadingQuestionsInput[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url, init) => {
      const input = JSON.parse(init.body);
      requests.push(input);
      return new Response(JSON.stringify(responseFor(input, requests.length === 1 ? ['q2'] : [])));
    }));
    const bank = await generateReadingQuestions(plan(), blocks, new AbortController().signal);
    expect(bank.questions).toHaveLength(10);
    const repair = requests.at(-1)!;
    expect(repair.slots.map(s => s.slotId)).toEqual(['q2']);
    expect(repair.slots[0].segmentId).not.toBe(requests[0].slots.find(s => s.slotId === 'q2')?.segmentId);
  });

  it('stops after two repairs and exposes honest partial counts', async () => {
    const one = prepareReadingQuestions([blocks[0]], createSession('doc', 'v'));
    const fetch = vi.fn(async (_url, init) => {
      const input = JSON.parse(init.body);
      return new Response(JSON.stringify(responseFor(input, input.slots.filter((s: { slotId: string }) => s.slotId !== 'q1').map((s: { slotId: string }) => s.slotId))));
    });
    vi.stubGlobal('fetch', fetch);
    const bank = await generateReadingQuestions(one, [blocks[0]], new AbortController().signal);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(bank.questions).toHaveLength(1);
    expect(bank.generation).toMatchObject({ actualCount: 1, missingCount: 9, status: 'generation_incomplete' });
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
