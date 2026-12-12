import { expect, test } from '@playwright/test';
import { installSyntheticMicrophone } from './helpers/synthetic-audio';

test('converts a real browser Opus recording to nonempty mono PCM16 WAV', async ({ page }) => {
  await page.addInitScript(installSyntheticMicrophone);
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const moduleUrl = '/src/lib/word-recording-audio.ts';
    const { prepareWordRecordingAudio } = await import(/* @vite-ignore */ moduleUrl);
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    try {
      const recording = await new Promise<Blob>((resolve, reject) => {
        const chunks: Blob[] = [];
        const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
        recorder.ondataavailable = event => chunks.push(event.data);
        recorder.onerror = reject;
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
        recorder.start();
        const frames = (window as unknown as { __wordTestFrames: number[] }).__wordTestFrames;
        const initialFrames = frames.at(-1)!;
        const stopAfterSamples = () => {
          if (frames.at(-1)! - initialFrames >= 60) recorder.stop();
          else setTimeout(stopAfterSamples, 20);
        };
        stopAfterSamples();
      });
      const wav = await prepareWordRecordingAudio(recording);
      const buffer = await wav.arrayBuffer();
      const view = new DataView(buffer);
      const samples = new Int16Array(buffer.slice(44));
      return {
        sourceType: recording.type, type: wav.type,
        magic: String.fromCharCode(...new Uint8Array(buffer, 0, 4)),
        format: view.getUint16(20, true), channels: view.getUint16(22, true),
        rate: view.getUint32(24, true), bits: view.getUint16(34, true),
        byteLength: buffer.byteLength, pcmLength: view.getUint32(40, true),
        hasSignal: samples.some(sample => Math.abs(sample) > 100),
      };
    } finally {
      stream.getTracks().forEach(track => track.stop());
    }
  });
  expect(result).toMatchObject({ sourceType: 'audio/webm;codecs=opus', type: 'audio/wav',
    magic: 'RIFF', format: 1, channels: 1, rate: 16000, bits: 16, hasSignal: true });
  expect(result.pcmLength).toBe(result.byteLength - 44);
  expect(result.pcmLength).toBeGreaterThan(3200);
});
