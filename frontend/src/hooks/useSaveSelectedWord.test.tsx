import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { AuthContext } from '../context/auth-context';
import { buildPastedDocument } from '../lib/document';
import type { ExplanationResponse, WordSelection } from '../lib/assist';
import { useSaveSelectedWord } from './useSaveSelectedWord';

const mocks = vi.hoisted(() => ({ save: vi.fn(), updateMeaning: vi.fn() }));
vi.mock('./useVocabulary', () => ({
  useVocabulary: () => ({ scope: 'user:1:token-a', ready: true, error: undefined, save: mocks.save, updateMeaning: mocks.updateMeaning }),
}));

const auth = {
  user: { id: 1, email: 'reader@example.com', fullName: 'Reader', isActive: true, createdAt: '' },
  token: 'token-a', isLoading: false,
  login: async () => {}, loginWithGoogle: async () => {}, register: async () => {}, logout: () => {},
};
const doc = { ...buildPastedDocument('Em học sinh học.'), id: 'doc-1', title: 'Bài đọc' };
const selection: WordSelection = {
  segmentId: doc.blocks[0].id, contextText: doc.blocks[0].text, selectedText: 'sinh học',
  start: 7, end: 15, rect: { left: 20, top: 30, bottom: 50 },
};
const explanation: ExplanationResponse = {
  documentId: 'doc-1', contentVersion: 'a'.repeat(64), segmentId: selection.segmentId,
  start: selection.start, end: selection.end, term: selection.selectedText,
  meaning: 'Môn học về sự sống', example: 'Em học sinh học.', cached: false,
};
const wrapper = ({ children }: { children: ReactNode }) => <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;

beforeEach(() => { mocks.save.mockReset(); mocks.updateMeaning.mockReset(); });

it('saves the selected occurrence with its explanation and document provenance', async () => {
  mocks.save.mockResolvedValue({ ok: true, data: { created: true, entry: { term: 'sinh học', meaning: explanation.meaning } } });
  const explain = vi.fn().mockResolvedValue(explanation);
  const { result } = renderHook(() => useSaveSelectedWord(doc, selection, explain), { wrapper });
  await act(async () => result.current.save());
  expect(explain).toHaveBeenCalledOnce();
  expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({
    term: 'sinh học', meaning: explanation.meaning, example: explanation.example,
    contextText: selection.contextText, sourceDocumentId: 'doc-1', sourceTitle: 'Bài đọc',
    contentVersion: explanation.contentVersion, segmentId: selection.segmentId, start: 7, end: 15,
  }));
  expect(result.current.status).toBe('saved');
});

it('supplements a duplicate without a meaning and stops when the selection changes while explaining', async () => {
  mocks.save.mockResolvedValue({ ok: true, data: { created: false, entry: { id: 7, term: 'sinh học', meaning: null } } });
  mocks.updateMeaning.mockResolvedValue({ ok: true, data: { id: 7, term: 'sinh học', meaning: explanation.meaning } });
  const { result, rerender } = renderHook(({ current, explain }) => useSaveSelectedWord(doc, current, explain), {
    initialProps: { current: selection, explain: () => Promise.resolve(explanation) }, wrapper,
  });
  await act(async () => result.current.save());
  await waitFor(() => expect(result.current.status).toBe('duplicate'));
  expect(mocks.updateMeaning).toHaveBeenCalledWith(7, explanation.meaning);

  let resolve!: (value: ExplanationResponse) => void;
  const explain = () => new Promise<ExplanationResponse>((done) => { resolve = done; });
  rerender({ current: selection, explain });
  let pending!: Promise<void>;
  act(() => { pending = result.current.save(); });
  await waitFor(() => expect(resolve).toBeTypeOf('function'));
  rerender({ current: { ...selection, selectedText: 'Em', start: 0, end: 2 }, explain });
  await act(async () => { resolve(explanation); await pending; });
  expect(mocks.save).toHaveBeenCalledOnce();
});

it('returns the current mutation failure instead of a stale render error and allows retry', async () => {
  mocks.save.mockResolvedValueOnce({ ok: false, message: 'Bộ nhớ đã đầy.' });
  const explain = vi.fn().mockResolvedValue(explanation);
  const { result } = renderHook(() => useSaveSelectedWord(doc, selection, explain), { wrapper });
  await act(async () => result.current.save());
  expect(result.current.error).toBe('Bộ nhớ đã đầy.');
  expect(result.current.status).toBe('idle');

  mocks.save.mockResolvedValueOnce({ ok: true, data: { created: false, entry: { id: 7, meaning: 'Nghĩa đã lưu' } } });
  await act(async () => result.current.save());
  expect(result.current.status).toBe('duplicate');
  expect(result.current.error).toBe('');
  expect(mocks.updateMeaning).not.toHaveBeenCalled();
});

it('reuses the explanation already on screen instead of asking the model again', async () => {
  mocks.save.mockResolvedValue({ ok: true, data: { created: true, entry: { id: 9, term: 'sinh học', meaning: explanation.meaning } } });
  const explain = vi.fn().mockResolvedValue(explanation);
  const { result } = renderHook(() => useSaveSelectedWord(doc, selection, explain), { wrapper });
  await act(async () => result.current.save(explanation));
  expect(explain).not.toHaveBeenCalled();
  expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ meaning: explanation.meaning }));
  expect(result.current.status).toBe('saved');
});

it('asks the model when the explanation on screen belongs to another selection', async () => {
  mocks.save.mockResolvedValue({ ok: true, data: { created: true, entry: { term: 'sinh học', meaning: explanation.meaning } } });
  const explain = vi.fn().mockResolvedValue(explanation);
  const { result } = renderHook(() => useSaveSelectedWord(doc, selection, explain), { wrapper });
  await act(async () => result.current.save({ ...explanation, start: 0, end: 2, term: 'Em' }));
  expect(explain).toHaveBeenCalledOnce();
  expect(result.current.status).toBe('saved');
});
