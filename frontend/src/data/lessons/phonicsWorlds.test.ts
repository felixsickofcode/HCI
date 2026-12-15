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

  it('advances current chapter index only when all lessons of a chapter are completed', () => {
    expect(getCurrentChapterIndex([])).toBe(0);
    expect(getCurrentChapterIndex(['bai-01', 'bai-02'])).toBe(0);
    // Học nhảy cóc bài cuối chương 1 hoặc bài ở chương 2 nhưng chưa học hết bài 1-3 -> vẫn ở Chương 1
    expect(getCurrentChapterIndex(['bai-04', 'bai-05'])).toBe(0);
    // Hoàn thành đủ các bài của Chương 1 (kể cả điểm thấp) -> sang Chương 2
    expect(getCurrentChapterIndex(['bai-01', 'bai-02', 'bai-03', 'bai-04'])).toBe(1);
    // Hoàn thành Chương 1 và Chương 3 nhưng Chương 2 còn bài chưa học -> vẫn ở Chương 2
    expect(getCurrentChapterIndex(['bai-01', 'bai-02', 'bai-03', 'bai-04', 'bai-09', 'bai-10', 'bai-11', 'bai-12'])).toBe(1);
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
