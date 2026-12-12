import { ApiError } from './api';

const SAMPLE_RATE = 16_000;
const FRAME_SAMPLES = 320;
const CONTEXT_SAMPLES = 4000;

/** Simple input gates for the coursework demo, not a speech/pronunciation detector. */
export function prepareWordRecordingSamples(samples: Float32Array): Float32Array {
  if (samples.length < SAMPLE_RATE * 0.8) {
    throw new ApiError('Bản thu quá ngắn. Bạn hãy đọc rõ từ rồi chờ một nhịp trước khi dừng.', 422);
  }
  let sum = 0;
  for (const sample of samples) {
    if (!Number.isFinite(sample)) throw new ApiError('Bản thu chưa hợp lệ. Bạn hãy thu lại từ này.', 422);
    sum += sample;
  }
  const mean = sum / samples.length;
  const centered = Float32Array.from(samples, sample => sample - mean);
  let first = -1;
  let last = -1;
  let activeSamples = 0;
  let clippedSamples = 0;
  for (let start = 0; start < centered.length; start += FRAME_SAMPLES) {
    const end = Math.min(centered.length, start + FRAME_SAMPLES);
    let energy = 0;
    let clipped = 0;
    for (let index = start; index < end; index += 1) {
      energy += centered[index] ** 2;
      if (Math.abs(samples[index]) >= 0.995) clipped += 1;
    }
    if (Math.sqrt(energy / (end - start)) < 0.008) continue;
    if (first < 0) first = start;
    last = end;
    activeSamples += end - start;
    clippedSamples += clipped;
  }
  if (first < 0) {
    throw new ApiError('Âm thu quá nhỏ hoặc chưa nghe rõ. Bạn hãy đưa micro gần hơn rồi thu lại.', 422);
  }
  if (activeSamples < SAMPLE_RATE * 0.12) {
    throw new ApiError('Âm thanh quá ngắn. Bạn hãy đọc rõ trọn từ rồi thu lại.', 422);
  }
  if (clippedSamples / activeSamples > 0.01) {
    throw new ApiError('Âm thu quá lớn, dễ bị vỡ. Bạn hãy nói nhẹ hơn hoặc đưa micro ra xa.', 422);
  }

  // Preserve 250 ms around the detected energy, adding silence at file edges.
  const desiredStart = first - CONTEXT_SAMPLES;
  const desiredEnd = last + CONTEXT_SAMPLES;
  const length = Math.max(SAMPLE_RATE, desiredEnd - desiredStart);
  if (length > 15 * SAMPLE_RATE) {
    throw new ApiError('Bản thu có quá nhiều âm thanh. Bạn hãy thu lại một từ trong lượt ngắn hơn.', 422);
  }
  const start = Math.max(0, desiredStart);
  const end = Math.min(centered.length, desiredEnd);
  let peak = 0;
  for (let index = start; index < end; index += 1) peak = Math.max(peak, Math.abs(centered[index]));
  const gain = Math.min(3, 0.8 / peak);
  const prepared = new Float32Array(length);
  const offset = Math.floor((length - (desiredEnd - desiredStart)) / 2) + start - desiredStart;
  for (let index = start; index < end; index += 1) prepared[offset + index - start] = centered[index] * gain;
  return prepared;
}
