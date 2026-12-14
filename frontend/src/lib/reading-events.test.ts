import { beforeEach, expect, it, vi } from 'vitest';
import { apiRequest } from './api';
import { logReadingEvent, type ReadingEventInput } from './reading-events';

vi.mock('./api', () => ({ apiRequest: vi.fn() }));
beforeEach(() => { vi.mocked(apiRequest).mockReset(); });

it('sends allowlisted lifecycle metadata through the API with unload-safe delivery', async () => {
  vi.mocked(apiRequest).mockResolvedValue(new Response(null, { status: 204 }));
  const input: ReadingEventInput & { x: number; timestamp: number; text: string } = {
    event: 'resume_shown', sessionId: 'session', documentId: 'doc', segmentId: 'p', source: 'calibrated',
    x: 12, timestamp: 123, text: 'private reading text',
  };
  expect(await logReadingEvent(input)).toBe(true);
  const [path, init] = vi.mocked(apiRequest).mock.calls[0];
  expect(path).toBe('/reading-events');
  expect(init).toMatchObject({ method: 'POST', keepalive: true });
  expect(JSON.parse(init!.body as string)).toEqual({ eventId: expect.any(String), event: 'resume_shown',
    sessionId: 'session', documentId: 'doc', segmentId: 'p', source: 'calibrated' });
});

it('reports delivery failure without throwing or interrupting reading', async () => {
  vi.mocked(apiRequest).mockRejectedValue(new Error('offline'));
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  expect(await logReadingEvent({ event: 'resume_returned', sessionId: null, documentId: 'doc',
    segmentId: null, source: 'none' })).toBe(false);
  expect(warning).toHaveBeenCalledOnce();
});
