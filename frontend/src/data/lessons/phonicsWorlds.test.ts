import { describe, expect, it } from 'vitest';
import { phonicsCurriculum } from './phonicsCurriculum';
import {
  PHONICS_WORLDS,
  calculateLessonStars,
  getChapterIndexByLessonId,
  getChapterStarSummary,
  getCurrentChapterIndex,
  isLastLessonOfChapter,
} from './phonicsWorlds';

describe('phonicsWorlds', () => {
  it('defines one world for every chapter in phonicsCurriculum', () => {
    expect(PHONICS_WORLDS.map((w) => w.chapterId)).toEqual(phonicsCurriculum.map((c) => c.id));
  });

  it('calculates 1 to 3 stars from correct count and total count', () => {
    expect(calculateLessonStars(8, 8)).toBe(3);
    expect(calculateLessonStars(7, 8)).toBe(3);
    expect(calculateLessonStars(6, 8)).toBe(2);
    expect(calculateLessonStars(4, 8)).toBe(2);
    expect(calculateLessonStars(3, 8)).toBe(1);
    expect(calculateLessonStars(0, 8)).toBe(1);
    expect(calculateLessonStars(0, 0)).toBe(3);
  });

  it('resolves chapter index and last-lesson-of-chapter checks', () => {
    expect(getChapterIndexByLessonId('bai-01')).toBe(0);
    expect(getChapterIndexByLessonId('bai-04')).toBe(0);
    expect(getChapterIndexByLessonId('bai-05')).toBe(1);
    expect(isLastLessonOfChapter('bai-04')).toBe(true);
    expect(isLastLessonOfChapter('bai-03')).toBe(false);
  });

  it('advances current chapter index as chapters are completed', () => {
    expect(getCurrentChapterIndex([])).toBe(0);
    expect(getCurrentChapterIndex(['bai-01', 'bai-02'])).toBe(0);
    expect(getCurrentChapterIndex(['bai-01', 'bai-02', 'bai-03', 'bai-04'])).toBe(1);
    expect(
      getCurrentChapterIndex(['bai-01', 'bai-02', 'bai-03', 'bai-04', 'bai-05', 'bai-06', 'bai-07', 'bai-08']),
    ).toBe(2);

    const allLessons = phonicsCurriculum.flatMap((c) => c.lessons.map((l) => l.id));
    expect(getCurrentChapterIndex(allLessons)).toBe(phonicsCurriculum.length - 1);
  });

  it('summarizes earned and max stars per chapter', () => {
    expect(getChapterStarSummary('chapter-1', { 'bai-01': 3, 'bai-02': 2 })).toEqual({
      earned: 5,
      max: 12,
    });
  });
});
