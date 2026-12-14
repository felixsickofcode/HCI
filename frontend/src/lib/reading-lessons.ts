import { apiFetch } from './api';
import type { WordReadingResult, WordReadingSpeechInput } from '../types/word-reading';

export type ReadingLevel = 'A1' | 'A2' | 'B1' | 'B2';

export interface ReadingSentence { id: string; text: string }
export interface ReadingQuestion {
  id: string;
  prompt: string;
  options: string[];
  answer: string;
  sourceSentenceId: string;
}
export interface ReadingLesson {
  id: string;
  title: string;
  description: string;
  icon: string;
  /** Optional for previously cached catalogs and learning snapshots. */
  level?: ReadingLevel;
  topic?: string;
  coverImage?: string;
  contentVersion: string;
  sentences: ReadingSentence[];
  /** Sentence IDs grouped into prose paragraphs, in reading order. */
  paragraphs?: string[][];
  questions: ReadingQuestion[];
}

export interface ReadingSentenceLocation {
  blockIndex: number;
  start: number;
  end: number;
  text: string;
}

function readingParagraphs(lesson: ReadingLesson): ReadingSentence[][] {
  const groups = lesson.paragraphs?.length ? lesson.paragraphs : lesson.sentences.map(sentence => [sentence.id]);
  const sentences = new Map(lesson.sentences.map(sentence => [sentence.id, sentence]));
  return groups.map(ids => ids.map(id => {
    const sentence = sentences.get(id);
    if (!sentence) throw new Error('Cấu trúc bài đọc chưa hợp lệ. Bạn hãy tải lại bài.');
    return sentence;
  }));
}

export function buildReadingLessonText(lesson: ReadingLesson): string {
  return readingParagraphs(lesson).map(paragraph => paragraph.map(sentence => sentence.text).join(' ')).join('\n\n');
}

export function locateReadingSentence(lesson: ReadingLesson, sentenceId: string): ReadingSentenceLocation | null {
  const paragraphs = readingParagraphs(lesson);
  for (const [blockIndex, sentences] of paragraphs.entries()) {
    let start = 0;
    for (const sentence of sentences) {
      if (sentence.id === sentenceId) return { blockIndex, start, end: start + sentence.text.length, text: sentence.text };
      start += sentence.text.length + 1;
    }
  }
  return null;
}

export const getReadingLessons = (signal?: AbortSignal) =>
  apiFetch<{ items: ReadingLesson[] }>('/reading-lessons', { signal });

export async function getReadingLesson(id: string, signal?: AbortSignal): Promise<ReadingLesson> {
  const { items } = await getReadingLessons(signal);
  const lesson = items.find(item => item.id === id);
  if (!lesson) throw new Error('Bài đọc này chưa có trong thư viện. Bạn hãy chọn lại bài.');
  return lesson;
}

export function checkReadingSentence(input: WordReadingSpeechInput, signal?: AbortSignal) {
  const body = new FormData();
  for (const key of ['lessonId', 'itemId', 'attemptId', 'sessionId'] as const) body.set(key, input[key]);
  const mime = input.audio.type.split(';')[0];
  const extension = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : 'webm';
  body.set('audio', input.audio, `reading.${extension}`);
  return apiFetch<WordReadingResult>('/reading-lessons/speech-attempts', { method: 'POST', body, signal });
}
