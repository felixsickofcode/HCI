import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildPastedDocument } from '../../lib/document';
import { createSession, persistSession, type SessionStorageLike } from '../../lib/reading-session';
import type { QuestionBank, ReviewQuestion } from '../../lib/reading-review';
import { useReadingReview } from './useReadingReview';

const { generate } = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock('../../lib/reading-questions', async importOriginal => ({
  ...await importOriginal<typeof import('../../lib/reading-questions')>(), generateReadingQuestions: generate,
}));

const doc = buildPastedDocument('Lan tưới rau khi mặt đất khô. Lan ghi chiều cao của cây vào sổ.');
const session = createSession(doc.id, 'a'.repeat(64));
const makeQuestion = (): ReviewQuestion => ({
  id: 'q1', articleId: doc.id, kind: 'detail',
  prompt: 'Lan làm gì khi mặt đất khô?',
  choices: ['a', 'b', 'c', 'd'].map(id => ({ id, text: `Lựa chọn ${id}` })),
  correctChoiceId: 'a',
  evidence: [{ segmentId: doc.blocks[0].id, quote: doc.blocks[0].text }],
  choiceFeedback: Object.fromEntries(['a', 'b', 'c', 'd'].map(id =>
    [id, { hint: 'Đọc lại câu nguồn.', explanation: `Giải thích lựa chọn ${id}.` }])),
});
const makeBank = (complete = false): QuestionBank => ({
  articleId: doc.id, contentVersion: session.contentVersion,
  questions: complete ? [makeQuestion()] : [],
  generation: { promptVersion: 'reading_questions_v2', targetCount: 1, actualCount: complete ? 1 : 0,
    missingCount: complete ? 0 : 1, status: complete ? 'ready' : 'generation_incomplete', error: '' },
});
const memoryStorage = (): SessionStorageLike => {
  const values = new Map<string, string>();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); }, removeItem: key => { values.delete(key); } };
};

beforeEach(() => { generate.mockReset(); });

describe('question consent and generation', () => {
  it('generates right away without any completion step', async () => {
    const storage = memoryStorage();
    const { result } = renderHook(() => useReadingReview({ doc, blocks: doc.blocks, session, contentVersion: session.contentVersion, userId: 7, storage }));
    expect(result.current.status).toBe('confirm');
    generate.mockResolvedValue(makeBank(true));
    await act(() => result.current.generate());
    expect(generate).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('ready');
    expect(result.current.record).not.toBeNull();
  });

  it('keeps a partial bank without a record when the batch is incomplete', async () => {
    const storage = memoryStorage();
    const { result } = renderHook(() => useReadingReview({ doc, blocks: doc.blocks, session, contentVersion: session.contentVersion, userId: 7, storage }));
    generate.mockResolvedValue(makeBank(false));
    await act(() => result.current.generate());
    expect(result.current.status).toBe('partial');
    expect(result.current.record).toBeNull();
  });

  it('deduplicates generation and ignores the response after cancellation', async () => {
    let resolve!: (bank: QuestionBank) => void;
    generate.mockImplementation(() => new Promise<QuestionBank>(done => { resolve = done; }));
    const storage = memoryStorage();
    const { result } = renderHook(() => useReadingReview({ doc, blocks: doc.blocks, session, contentVersion: session.contentVersion, userId: 7, storage }));
    let pending!: Promise<void>;
    act(() => { pending = result.current.generate(); void result.current.generate(); });
    expect(generate).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('loading');
    act(() => result.current.cancelGeneration());
    await act(async () => { resolve(makeBank(true)); await pending; });
    expect(result.current.bank).toBeNull();
    expect(result.current.status).toBe('confirm');
  });

  it('hides the bank after switching account or source version', async () => {
    const storage = memoryStorage();
    const { result, rerender } = renderHook(({ userId, contentVersion }) => useReadingReview({ doc, blocks: doc.blocks, session, contentVersion, userId, storage }), {
      initialProps: { userId: 7, contentVersion: session.contentVersion },
    });
    generate.mockResolvedValue(makeBank(true));
    await act(() => result.current.generate());
    expect(result.current.status).toBe('ready');
    rerender({ userId: 8, contentVersion: session.contentVersion });
    expect(result.current.status).toBe('confirm');
    rerender({ userId: 7, contentVersion: 'b'.repeat(64) });
    expect(result.current.status).toBe('confirm');
  });

  it('restores consent and bank in the same tab without invoking generation again', async () => {
    const storage = memoryStorage();
    persistSession(storage, session, { documentId: doc.id, userId: 7 });
    const first = renderHook(() => useReadingReview({ doc, blocks: doc.blocks, session, contentVersion: session.contentVersion, userId: 7, storage }));
    generate.mockResolvedValue(makeBank(true));
    await act(() => first.result.current.generate());
    first.unmount();
    // Session measurement writes must preserve consent and the saved bank.
    persistSession(storage, session, { documentId: doc.id, userId: 7 });
    const second = renderHook(() => useReadingReview({ doc, blocks: doc.blocks, session, contentVersion: session.contentVersion, userId: 7, storage }));
    await waitFor(() => expect(second.result.current.bank).not.toBeNull());
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it('does not offer generation before the async session key exists', () => {
    const { result } = renderHook(() => useReadingReview({ doc, blocks: doc.blocks, session: null, contentVersion: null, userId: 7, storage: memoryStorage() }));
    expect(result.current.status).toBe('confirm');
    expect(result.current.generate).toBeDefined();
  });
});
