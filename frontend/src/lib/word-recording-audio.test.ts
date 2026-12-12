import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api';

const modulePath = './word-recording-audio';
const loadAudio = () => import(/* @vite-ignore */ modulePath) as Promise<typeof import('./word-recording-audio')>;

async function bytes(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = reject;
    reader.readAsArrayBuffer(blob);
  });
}

function installAudio(duration = 2) {
  const close = vi.fn().mockResolvedValue(undefined);
  const decode = vi.fn().mockResolvedValue({ duration });
  const connect = vi.fn();
  const start = vi.fn();
  const samples = new Float32Array(32000);
  for (let index = 8000; index < 14400; index += 1) samples[index] = 0.12 * Math.sin(index * 2 * Math.PI * 400 / 16000);
  const render = vi.fn().mockResolvedValue({ getChannelData: () => samples });
  const offline = vi.fn();
  vi.stubGlobal('AudioContext', class {
    close = close;
    decodeAudioData = decode;
  });
  vi.stubGlobal('OfflineAudioContext', class {
    destination = {};
    constructor(channels: number, length: number, rate: number) { offline(channels, length, rate); }
    createBufferSource() { return { buffer: null, connect, start }; }
    startRendering = render;
  });
  const input = Object.assign(new Blob(['recorded-audio'], { type: 'audio/webm' }), {
    arrayBuffer: async () => new ArrayBuffer(8),
  });
  return { close, decode, render, offline, input };
}

afterEach(() => vi.unstubAllGlobals());

describe('word recording WAV conversion', () => {
  it('writes a real mono PCM16 16 kHz WAV with correctly clamped signed samples', async () => {
    const { encodeWordRecordingWav } = await loadAudio();
    const blob = encodeWordRecordingWav(new Float32Array([-2, -0.5, 0, 0.5, 2]));
    const buffer = await bytes(blob);
    const view = new DataView(buffer);
    const ascii = (offset: number, length: number) => String.fromCharCode(...new Uint8Array(buffer, offset, length));
    expect(blob.type).toBe('audio/wav');
    expect(ascii(0, 4)).toBe('RIFF');
    expect(ascii(8, 4)).toBe('WAVE');
    expect(view.getUint32(4, true)).toBe(46);
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint32(28, true)).toBe(32000);
    expect(view.getUint16(34, true)).toBe(16);
    expect(ascii(36, 4)).toBe('data');
    expect(view.getUint32(40, true)).toBe(10);
    expect([0, 1, 2, 3, 4].map(index => view.getInt16(44 + index * 2, true)))
      .toEqual([-32768, -16384, 0, 16384, 32767]);
  });

  it('decodes the recording, resamples to mono at 16 kHz, and closes the decoding context', async () => {
    const audio = installAudio();
    const { prepareWordRecordingAudio } = await loadAudio();
    const result = await prepareWordRecordingAudio(audio.input);
    expect(result.type).toBe('audio/wav');
    expect(audio.offline).toHaveBeenCalledWith(1, 32000, 16000);
    expect(audio.close).toHaveBeenCalledOnce();
    expect(new DataView(await bytes(result)).getUint32(40, true)).toBe(32000);
  });

  it('rejects a silent decoded clip before returning an uploadable WAV', async () => {
    const audio = installAudio();
    audio.render.mockResolvedValue({ getChannelData: () => new Float32Array(32000) });
    const { prepareWordRecordingAudio } = await loadAudio();
    await expect(prepareWordRecordingAudio(audio.input)).rejects.toMatchObject({ status: 422 });
    expect(audio.close).toHaveBeenCalledOnce();
  });

  it.each([0, 16])('rejects a %s-second decoded recording before rendering', async duration => {
    const audio = installAudio(duration);
    const { prepareWordRecordingAudio } = await loadAudio();
    await expect(prepareWordRecordingAudio(audio.input)).rejects.toMatchObject({ status: 422 });
    expect(audio.render).not.toHaveBeenCalled();
    expect(audio.close).toHaveBeenCalledOnce();
  });

  it('makes a decode failure a re-recordable input error, with cleanup', async () => {
    const audio = installAudio();
    audio.decode.mockRejectedValue(new DOMException('bad audio', 'EncodingError'));
    const { prepareWordRecordingAudio } = await loadAudio();
    await expect(prepareWordRecordingAudio(audio.input)).rejects.toBeInstanceOf(ApiError);
    await expect(prepareWordRecordingAudio(audio.input)).rejects.toMatchObject({ status: 422 });
    expect(audio.close).toHaveBeenCalledTimes(2);
  });

  it('stops conversion when a recording is skipped during decoding', async () => {
    const audio = installAudio();
    const controller = new AbortController();
    audio.decode.mockImplementation(async () => {
      controller.abort();
      return { duration: 0.5 };
    });
    const { prepareWordRecordingAudio } = await loadAudio();
    await expect(prepareWordRecordingAudio(audio.input, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(audio.render).not.toHaveBeenCalled();
    expect(audio.close).toHaveBeenCalledOnce();
  });
});
