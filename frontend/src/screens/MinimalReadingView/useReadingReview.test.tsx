import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildPastedDocument } from '../../lib/document';
import { createSession, persistSession, type SessionStorageLike } from '../../lib/reading-session';
import type { QuestionBank } from '../../lib/reading-review';
import { useReadingReview } from './useReadingReview';

const { generate } = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock('../../lib/reading-questions', async importOriginal => ({
  ...await importOriginal<typeof import('../../lib/reading-questions')>(), generateReadingQuestions: generate,
}));

const doc = buildPastedDocument('Lan tưới rau khi mặt đất khô. Lan ghi chiều cao của cây vào sổ.');
const session = createSession(doc.id, 'a'.repeat(64));
const makeBank = (): QuestionBank => ({
  articleId: doc.id, contentVersion: session.contentVersion, questions: [],
  generation: { promptVersion: 'reading_questions_v2', targetCount: 10, actualCount: 0, missingCount: 10, status: 'generation_incomplete', error: '' },
});
const memoryStorage = (): SessionStorageLike => {
  const values = new Map<string, string>();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); }, removeItem: key => { values.delete(key); } };
};

beforeEach(() => { generate.mockReset(); });

describe('reading completion and question consent', () => {
  it('guards generate itself before completion and never calls LLM on confirmation alone', async () => {
    const storage = memoryStorage();
    const { result } = renderHook(() => useReadingReview({ doc, blocks: doc.blocks, session, contentVersion: session.contentVersion, userId: 7, storage }));
    expect(result.current.status).toBe('reading');
    await act(() => result.current.generate());
    expect(generate).not.toHaveBeenCalled();
    act(() => result.current.confirmReading());
    expect(result.current.status).toBe('confirm');
    expect(generate).not.toHaveBeenCalled();
    generate.mockResolvedValue(makeBank());
    await act(() => result.current.generate());
    expect(generate).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('partial');
    expect(result.current.record).toBeNull();
  });

  it('deduplicates generation and ignores the response after cancellation', async () => {
    let resolve!: (bank: QuestionBank) => void;
    generate.mockImplementation(() => new Promise<QuestionBank>(done => { resolve = done; }));
    const storage = memoryStorage();
    const { result } = renderHook(() => useReadingReview({ doc, blocks: doc.blocks, session, contentVersion: session.contentVersion, userId: 7, storage }));
    act(() => result.current.confirmReading());
    let pending!: Promise<void>;
    act(() => { pending = result.current.generate(); void result.current.generate(); });
    expect(generate).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('loading');
    act(() => result.current.cancelGeneration());
    await act(async () => { resolve(makeBank()); await pending; });
    expect(result.current.bank).toBeNull();
    expect(result.current.status).toBe('confirm');
  });

  it('requires a fresh confirmation after switching account or source version', async () => {
    const storage = memoryStorage();
    const { result, rerender } = renderHook(({ userId, contentVersion }) => useReadingReview({ doc, blocks: doc.blocks, session, contentVersion, userId, storage }), {
      initialProps: { userId: 7, contentVersion: session.contentVersion },
    });
    act(() => result.current.confirmReading());
    rerender({ userId: 8, contentVersion: session.contentVersion });
    expect(result.current.status).toBe('reading');
    await act(() => result.current.generate());
    expect(generate).not.toHaveBeenCalled();
    rerender({ userId: 7, contentVersion: 'b'.repeat(64) });
    expect(result.current.status).toBe('reading');
  });

  it('restores completion in the same tab without invoking generation', async () => {
    const storage = memoryStorage();
    persistSession(storage, session, { documentId: doc.id, userId: 7 });
    const first = renderHook(() => useReadingReview({ doc, blocks: doc.blocks, session, contentVersion: session.contentVersion, userId: 7, storage }));
    act(() => first.result.current.confirmReading());
    first.unmount();
    // Session measurement writes must preserve completion/consent.
    persistSession(storage, session, { documentId: doc.id, userId: 7 });
    const second = renderHook(() => useReadingReview({ doc, blocks: doc.blocks, session, contentVersion: session.contentVersion, userId: 7, storage }));
    await waitFor(() => expect(second.result.current.status).toBe('confirm'));
    expect(generate).not.toHaveBeenCalled();
  });

  it('does not show an invitation before the async session key exists', () => {
    const { result } = renderHook(() => useReadingReview({ doc, blocks: doc.blocks, session: null, contentVersion: null, userId: 7, storage: memoryStorage() }));
    expect(result.current.status).toBe('reading');
  });
});
