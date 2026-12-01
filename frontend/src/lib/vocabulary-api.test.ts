import { afterEach, expect, it, vi } from 'vitest';
import { fetchAllVocabulary } from './vocabulary';

afterEach(() => vi.unstubAllGlobals());

it('loads every API page while retaining date filters and authentication', async () => {
  const entries = Array.from({ length: 101 }, (_, id) => ({ id, term: 'từ ' + id }));
  const fetchMock = vi.fn().mockImplementation(async (url: string, init: RequestInit) => {
    const params = new URL(url).searchParams;
    const skip = Number(params.get('skip'));
    expect(params.get('from')).toBe('2026-01-01');
    expect(params.get('limit')).toBe('100');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer alice');
    return new Response(JSON.stringify({
      items: entries.slice(skip, skip + 100), total: 101, libraryTotal: 101, lastRemoved: null, skip, limit: 100,
    }));
  });
  vi.stubGlobal('fetch', fetchMock);
  const page = await fetchAllVocabulary('from=2026-01-01', 'alice', new AbortController().signal);
  expect(page.items.map(entry => entry.id)).toEqual(entries.map(entry => entry.id));
  expect(page.total).toBe(101);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('rejects overlapping pages rather than showing incomplete counts after a concurrent change', async () => {
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response(JSON.stringify({
    items: [{ id: 1, term: 'từ trùng' }], total: 2, libraryTotal: 2, lastRemoved: null, skip: 0, limit: 1,
  }))));
  await expect(fetchAllVocabulary('', 'alice', new AbortController().signal)).rejects.toThrow('Danh sách đã thay đổi');
});

it('stops paging immediately when a request is cancelled', async () => {
  const controller = new AbortController();
  const fetchMock = vi.fn().mockImplementation(async () => {
    controller.abort();
    return new Response(JSON.stringify({ items: [{ id: 1 }], total: 2, libraryTotal: 2, lastRemoved: null }));
  });
  vi.stubGlobal('fetch', fetchMock);
  await expect(fetchAllVocabulary('', 'alice', controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  expect(fetchMock).toHaveBeenCalledOnce();
});
