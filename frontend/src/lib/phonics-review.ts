import type { Bai01Lesson } from '../types/phonics';

export function phonicsReviewAudio(lesson: Bai01Lesson, itemId: string): { text: string; audio: string; display: string } {
  const sound = lesson.step1.sounds.find(item => `step1:sound:${item.symbol}` === itemId);
  if (sound) return { text: sound.readAs, audio: sound.audio.normal, display: sound.symbol };
  const tone = lesson.step1.tones.find(item => `step1:tone:${item.name}` === itemId);
  if (tone) return { text: tone.example, audio: tone.audio, display: tone.example };
  const example = lesson.step2.examples.find(item => `step2:${item.result}` === itemId);
  if (example) return { text: example.result, audio: example.audio, display: example.result };
  const target = itemId.split(':').slice(1).join(':');
  return { text: target, audio: '', display: target };
}
