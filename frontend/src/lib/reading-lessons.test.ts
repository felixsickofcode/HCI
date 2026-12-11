import { expect, it } from 'vitest';
import { buildReadingLessonText, locateReadingSentence, type ReadingLesson } from './reading-lessons';
import { buildArticleDocument } from './document';

const lesson: ReadingLesson = {
  id: 'reading:test', title: 'Một buổi sáng', description: '', icon: 'pets', contentVersion: 'v2',
  sentences: [
    { id: 's1', text: 'Lan có một con mèo.' }, { id: 's2', text: 'Lan cho mèo ăn.' },
    { id: 's3', text: 'Mèo ra sân chơi.' }, { id: 's4', text: 'Mèo ngủ trong giỏ.' },
    { id: 's5', text: 'Lan ngồi đọc sách.' },
  ],
  paragraphs: [['s1', 's2'], ['s3'], ['s4', 's5']], questions: [],
};

it('builds prose paragraphs without duplicating the document title', () => {
  const body = buildReadingLessonText(lesson);
  expect(body).toBe('Lan có một con mèo. Lan cho mèo ăn.\n\nMèo ra sân chơi.\n\nMèo ngủ trong giỏ. Lan ngồi đọc sách.');
  const doc = buildArticleDocument(lesson.title, body, lesson.id);
  expect(doc.blocks).toHaveLength(3);
  expect(doc.blocks.every(block => block.type === 'paragraph')).toBe(true);
});

it('maps each sentence to the exact text range for sample playback and source review', () => {
  const doc = buildArticleDocument(lesson.title, buildReadingLessonText(lesson), lesson.id);
  for (const sentence of lesson.sentences) {
    const location = locateReadingSentence(lesson, sentence.id)!;
    expect(doc.blocks[location.blockIndex].text.slice(location.start, location.end)).toBe(sentence.text);
  }
  expect(locateReadingSentence(lesson, 's5')?.blockIndex).toBe(2);
  expect(locateReadingSentence(lesson, 's5')?.start).toBeGreaterThan(0);
  expect(locateReadingSentence(lesson, 'missing')).toBeNull();
});

it('keeps older catalogs without paragraph groups readable', () => {
  const legacy = { ...lesson, paragraphs: undefined };
  expect(buildArticleDocument(legacy.title, buildReadingLessonText(legacy)).blocks).toHaveLength(5);
  expect(locateReadingSentence(legacy, 's5')?.blockIndex).toBe(4);
});
