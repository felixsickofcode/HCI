import { expect, it } from 'vitest';
import type { ReadingLesson } from './reading-lessons';
import { filterReadingLessons, normalizeReadingSearch, readLibraryFilters, readingLibraryHref, readingLibrarySearch, readingTopics } from './reading-library';

const lessons: ReadingLesson[] = [
  { id: 'cat', title: 'Chú mèo của Lan', description: 'Chăm sóc mèo.', icon: 'pets', contentVersion: 'v1', level: 'A1', topic: 'Động vật', sentences: [{ id: 's1', text: 'Lan cho mèo ăn buổi sáng.' }], questions: [] },
  { id: 'books', title: 'Đổi sách cùng bạn', description: 'Linh chia sẻ sách.', icon: 'menu_book', contentVersion: 'v1', level: 'B1', topic: 'Học tập', sentences: [{ id: 's1', text: 'Các bạn ghi ngày trả vào một tờ phiếu.' }], questions: [] },
  { id: 'phone', title: 'Điện thoại trong giờ học', description: 'Nhiều góc nhìn.', icon: 'smartphone', contentVersion: 'v1', level: 'B2', topic: 'Học tập', sentences: [{ id: 's1', text: 'Quân chụp lại thí nghiệm.' }], questions: [] },
];
const defaults = { query: '', level: '', topic: '' } as const;

it('finds Vietnamese titles and content with case, tones, NFD and punctuation differences', () => {
  for (const query of ['mèo', 'MEO', 'MÈO'.normalize('NFD'), 'meo!!!']) {
    expect(filterReadingLessons(lessons, { ...defaults, query }).map(lesson => lesson.id)).toEqual(['cat']);
  }
  expect(filterReadingLessons(lessons, { ...defaults, query: 'SACH DOI' }).map(lesson => lesson.id)).toEqual(['books']);
  expect(filterReadingLessons(lessons, { ...defaults, query: 'thi nghiem' }).map(lesson => lesson.id)).toEqual(['phone']);
  expect(lessons[0].sentences[0].text).toBe('Lan cho mèo ăn buổi sáng.');
  expect(normalizeReadingSearch('  ĐỔI — SÁCH  ')).toBe('doi sach');
});

it('combines topic, level and every search word without dropping valid filters', () => {
  expect(filterReadingLessons(lessons, { query: 'ngay tra', level: 'B1', topic: 'Học tập' }).map(lesson => lesson.id)).toEqual(['books']);
  expect(filterReadingLessons(lessons, { query: 'meo', level: 'B2', topic: 'Học tập' })).toEqual([]);
  expect(filterReadingLessons(lessons, { ...defaults, query: '  ---  ' })).toEqual(lessons);
  expect(filterReadingLessons(lessons, { ...defaults, topic: 'Chủ đề chưa có' })).toEqual([]);
  expect(readingTopics(lessons)).toEqual(['Động vật', 'Học tập']);
});

it('keeps shareable search state across reader links and ignores unsupported levels', () => {
  const filters = { query: 'đổi sách', level: 'B1', topic: 'Học tập' } as const;
  const search = readingLibrarySearch(filters);
  expect(readLibraryFilters(new URLSearchParams(search))).toEqual(filters);
  expect(readingLibraryHref(search)).toBe(`/reading${search}`);
  expect(readingLibrarySearch(defaults)).toBe('');
  expect(readLibraryFilters(new URLSearchParams('level=C2'))).toEqual(defaults);
  expect(readLibraryFilters(new URLSearchParams({ q: 'a'.repeat(300) })).query).toHaveLength(250);
});
