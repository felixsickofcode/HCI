import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, ApiError } from './api';
import { checkWordReading } from './word-reading';
import type { WordReadingSpeechInput } from '../types/word-reading';

const conversion = vi.hoisted(() => ({ prepareWordRecordingAudio: vi.fn() }));
vi.mock('./word-recording-audio', () => conversion);
vi.mock('./api', async importOriginal => ({
  ...await importOriginal<typeof import('./api')>(), apiRequest: vi.fn(),
}));

const input: WordReadingSpeechInput = {
  sessionId: 'session', lessonId: 'bai-01', itemId: 'step5:cá', attemptId: 'attempt',
  audio: new Blob(['browser-recording'], { type: 'audio/webm' }),
};

beforeEach(() => {
  vi.mocked(apiRequest).mockReset();
  conversion.prepareWordRecordingAudio.mockReset();
});

describe('word reading upload', () => {
  it('uploads the converted WAV with session identity and no client-supplied reference', async () => {
    const wav = new Blob(['wav-contents'], { type: 'audio/wav' });
    conversion.prepareWordRecordingAudio.mockResolvedValue(wav);
    const response = { attemptId: 'attempt', itemId: 'step5:cá', transcript: 'cá', outcome: 'matched', provider: 'azure' };
    vi.mocked(apiRequest).mockResolvedValue({ json: async () => response } as Response);
    expect(await checkWordReading(input)).toEqual(response);
    const [path, options] = vi.mocked(apiRequest).mock.calls[0];
    const body = options?.body as FormData;
    const file = body.get('audio') as File;
    expect(path).toBe('/phonics/speech-attempts');
    expect(file.type).toBe('audio/wav');
    expect(file.name).toBe('word-reading.wav');
    expect(file.size).toBe(wav.size);
    expect(body.get('sessionId')).toBe('session');
    expect(body.get('itemId')).toBe('step5:cá');
    expect(body.get('reference')).toBeNull();
  });

  it('does not upload after conversion fails', async () => {
    conversion.prepareWordRecordingAudio.mockRejectedValue(new ApiError('Thu lại bản thu.', 422));
    await expect(checkWordReading(input)).rejects.toMatchObject({ status: 422 });
    expect(apiRequest).not.toHaveBeenCalled();
  });

  it('does not upload a recording skipped while conversion was in progress', async () => {
    const controller = new AbortController();
    conversion.prepareWordRecordingAudio.mockImplementation(async () => {
      controller.abort();
      return new Blob(['wav'], { type: 'audio/wav' });
    });
    await expect(checkWordReading(input, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(apiRequest).not.toHaveBeenCalled();
  });
});
