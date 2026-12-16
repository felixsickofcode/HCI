import type { ReadingLesson, ReadingLevel } from './reading-lessons';

export const READING_LEVELS: readonly ReadingLevel[] = ['A1', 'A2', 'B1', 'B2'];

export interface ReadingLibraryFilters {
  query: string;
  level: ReadingLevel | '';
  topic: string;
}

export function normalizeReadingSearch(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd')
    .toLocaleLowerCase('vi').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

export function readLibraryFilters(params: URLSearchParams): ReadingLibraryFilters {
  const level = params.get('level') ?? '';
  return {
    query: (params.get('q') ?? '').slice(0, 250),
    level: READING_LEVELS.includes(level as ReadingLevel) ? level as ReadingLevel : '',
    topic: (params.get('topic') ?? '').slice(0, 100),
  };
}

export function readingLibrarySearch(filters: ReadingLibraryFilters): string {
  const params = new URLSearchParams();
  if (filters.query) params.set('q', filters.query);
  if (filters.level) params.set('level', filters.level);
  if (filters.topic) params.set('topic', filters.topic);
  const query = params.toString();
  return query ? `?${query}` : '';
}

export function readingLibraryHref(search: string): string {
  return `/reading${readingLibrarySearch(readLibraryFilters(new URLSearchParams(search)))}`;
}

export function filterReadingLessons(lessons: ReadingLesson[], filters: ReadingLibraryFilters): ReadingLesson[] {
  const words = normalizeReadingSearch(filters.query).split(' ').filter(Boolean);
  return lessons.filter(lesson => {
    if (filters.level && lesson.level !== filters.level) return false;
    if (filters.topic && lesson.topic !== filters.topic) return false;
    const searchable = normalizeReadingSearch([
      lesson.title, lesson.description, lesson.topic ?? '', ...lesson.sentences.map(sentence => sentence.text),
    ].join(' '));
    return words.every(word => searchable.includes(word));
  });
}

export function readingTopics(lessons: ReadingLesson[]): string[] {
  return [...new Set(lessons.flatMap(lesson => lesson.topic ? [lesson.topic] : []))]
    .sort((left, right) => left.localeCompare(right, 'vi'));
}
