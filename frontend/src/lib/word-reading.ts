import { apiFetch, apiRequest } from './api';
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
  const body = new FormData();
  body.set('sessionId', input.sessionId);
  body.set('lessonId', input.lessonId);
  body.set('itemId', input.itemId);
  body.set('attemptId', input.attemptId);
  const extension = input.audio.type.includes('mp4') ? 'mp4' : input.audio.type.includes('ogg') ? 'ogg' : 'webm';
  body.set('audio', input.audio, `word-reading.${extension}`);
  const response = await apiRequest('/phonics/speech-attempts', { method: 'POST', body, signal });
  return response.json() as Promise<WordReadingResult>;
}
