import { apiFetch, apiRequest } from './api';
import { prepareWordRecordingAudio } from './word-recording-audio';
import type {
  WordPracticeCatalog,
  WordReadingResult,
  WordReadingSpeechInput,
} from '../types/word-reading';

export const getWordPracticeCatalog = (lessonId: string, signal?: AbortSignal) =>
  apiFetch<WordPracticeCatalog>(`/phonics/lessons/${encodeURIComponent(lessonId)}/word-practice`, { signal });

export async function checkWordReading(
  input: WordReadingSpeechInput,
  signal?: AbortSignal,
): Promise<WordReadingResult> {
  const audio = await prepareWordRecordingAudio(input.audio, signal);
  signal?.throwIfAborted();
  const body = new FormData();
  body.set('sessionId', input.sessionId);
  body.set('lessonId', input.lessonId);
  body.set('itemId', input.itemId);
  body.set('attemptId', input.attemptId);
  body.set('audio', audio, 'word-reading.wav');
  const response = await apiRequest('/phonics/speech-attempts', { method: 'POST', body, signal });
  return response.json() as Promise<WordReadingResult>;
}
