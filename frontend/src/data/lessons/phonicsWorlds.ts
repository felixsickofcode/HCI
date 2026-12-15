import { phonicsCurriculum } from './phonicsCurriculum';

export type LessonStars = 1 | 2 | 3;

export type WorldTerrain =
  | 'valley'
  | 'forest'
  | 'hills'
  | 'bay'
  | 'village'
  | 'plateau'
  | 'summit';

export interface PhonicsWorld {
  chapterId: string;
  index: number;
  name: string;
  subtitle: string;
  icon: string;
  terrain: WorldTerrain;
  mapPos: { x: number; y: number };
}

export const PHONICS_WORLDS: PhonicsWorld[] = [
  {
    chapterId: 'chapter-1',
    index: 0,
    name: 'Thung lũng Khởi đầu',
    subtitle: 'Làm quen nguyên âm và phụ âm đầu tiên',
    icon: 'park',
    terrain: 'valley',
    mapPos: { x: 115, y: 112 },
  },
  {
    chapterId: 'chapter-2',
    index: 1,
    name: 'Rừng Âm Thanh',
    subtitle: 'Mở rộng phụ âm ghép và nguyên âm đôi',
    icon: 'forest',
    terrain: 'forest',
    mapPos: { x: 338, y: 112 },
  },
  {
    chapterId: 'chapter-3',
    index: 2,
    name: 'Đồi Gió Mát',
    subtitle: 'Chinh phục nhóm vần kết thúc bằng m, p',
    icon: 'landscape',
    terrain: 'hills',
    mapPos: { x: 562, y: 112 },
  },
  {
    chapterId: 'chapter-4',
    index: 3,
    name: 'Vịnh Sóng Nhỏ',
    subtitle: 'Luyện vần kết thúc bằng n, t và dấu thanh',
    icon: 'waves',
    terrain: 'bay',
    mapPos: { x: 785, y: 112 },
  },
  {
    chapterId: 'chapter-5',
    index: 4,
    name: 'Thị trấn Đèn Lồng',
    subtitle: 'Ghép vần kết thúc bằng ng, c, nh, ch',
    icon: 'holiday_village',
    terrain: 'village',
    mapPos: { x: 674, y: 286 },
  },
  {
    chapterId: 'chapter-6',
    index: 5,
    name: 'Cao nguyên Mây Trắng',
    subtitle: 'Làm chủ vần có âm cuối i, y, o, u',
    icon: 'cloud',
    terrain: 'plateau',
    mapPos: { x: 450, y: 286 },
  },
  {
    chapterId: 'chapter-7',
    index: 6,
    name: 'Đỉnh Ngôi Sao',
    subtitle: 'Hoàn thiện vần có âm đệm và vần ít gặp',
    icon: 'auto_awesome',
    terrain: 'summit',
    mapPos: { x: 226, y: 286 },
  },
];

/**
 * Quy đổi số câu trả lời đúng trên tổng số câu thành 1–3 sao.
 * Hoàn thành bài luôn nhận tối thiểu 1 sao để khích lệ người học.
 */
export function calculateLessonStars(correctCount: number, totalCount: number): LessonStars {
  if (totalCount <= 0) return 3;
  const ratio = correctCount / totalCount;
  if (ratio >= 0.85) return 3;
  if (ratio >= 0.5) return 2;
  return 1;
}

export function getWorldByChapterId(chapterId: string): PhonicsWorld | undefined {
  return PHONICS_WORLDS.find((world) => world.chapterId === chapterId);
}

export function getChapterIndexByLessonId(lessonId: string): number {
  return phonicsCurriculum.findIndex((chapter) =>
    chapter.lessons.some((lesson) => lesson.id === lessonId),
  );
}

export function isLastLessonOfChapter(lessonId: string): boolean {
  const chapterIndex = getChapterIndexByLessonId(lessonId);
  if (chapterIndex < 0) return false;
  const lessons = phonicsCurriculum[chapterIndex].lessons;
  return lessons[lessons.length - 1]?.id === lessonId;
}

export function isChapterCompleted(chapterId: string, completedLessonIds: Iterable<string>): boolean {
  const chapter = phonicsCurriculum.find((item) => item.id === chapterId);
  if (!chapter) return false;
  const completedSet = new Set(completedLessonIds);
  return chapter.lessons.every((lesson) => completedSet.has(lesson.id));
}

export function getCurrentChapterIndex(completedLessonIds: Iterable<string>): number {
  const completedSet = new Set(completedLessonIds);
  const firstIncomplete = phonicsCurriculum.findIndex(
    (chapter) => !chapter.lessons.every((lesson) => completedSet.has(lesson.id)),
  );
  return firstIncomplete === -1 ? phonicsCurriculum.length - 1 : firstIncomplete;
}

export function getChapterStarSummary(
  chapterId: string,
  lessonStars: Record<string, LessonStars>,
): { earned: number; max: number } {
  const chapter = phonicsCurriculum.find((item) => item.id === chapterId);
  if (!chapter) return { earned: 0, max: 0 };
  const max = chapter.lessons.length * 3;
  const earned = chapter.lessons.reduce((sum, lesson) => sum + (lessonStars[lesson.id] ?? 0), 0);
  return { earned, max };
}
