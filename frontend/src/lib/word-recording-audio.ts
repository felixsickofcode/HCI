import { ApiError } from './api';
import { prepareWordRecordingSamples } from './word-recording-quality';

const SAMPLE_RATE = 16_000;
const MAX_SECONDS = 15;

/** PCM16 WAV accepted by Azure short-audio assessment and Groq transcription. */
export function encodeWordRecordingWav(samples: Float32Array): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let index = 0; index < samples.length; index += 1) {
    const sample = Number.isFinite(samples[index]) ? Math.max(-1, Math.min(1, samples[index])) : 0;
    view.setInt16(44 + index * 2, Math.round(sample * (sample < 0 ? 0x8000 : 0x7fff)), true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

/** Conversion is local; a skipped recording must never reach the upload step. */
export async function prepareWordRecordingAudio(audio: Blob, signal?: AbortSignal): Promise<Blob> {
  signal?.throwIfAborted();
  let context: AudioContext | undefined;
  try {
    context = new AudioContext();
    const encoded = await audio.arrayBuffer();
    signal?.throwIfAborted();
    const decoded = await context.decodeAudioData(encoded);
    signal?.throwIfAborted();
    if (!Number.isFinite(decoded.duration) || decoded.duration <= 0 || decoded.duration > MAX_SECONDS) {
      throw new ApiError('Bạn hãy thu lại từ này trong tối đa 15 giây.', 422);
    }
    const rendering = new OfflineAudioContext(1, Math.max(1, Math.round(decoded.duration * SAMPLE_RATE)), SAMPLE_RATE);
    const source = rendering.createBufferSource();
    source.buffer = decoded;
    source.connect(rendering.destination);
    source.start();
    const mono = await rendering.startRendering();
    signal?.throwIfAborted();
    return encodeWordRecordingWav(prepareWordRecordingSamples(mono.getChannelData(0)));
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof ApiError) throw error;
    throw new ApiError('Chưa xử lý được bản thu. Bạn hãy thu lại hoặc thử trình duyệt khác.', 422);
  } finally {
    await context?.close().catch(() => {});
  }
}
