import { useMemo, useRef, useState } from 'react';
import type React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Input } from '../common';
import { phonicsCurriculum } from '../../data/lessons/phonicsCurriculum';
import type { LessonStars } from '../../data/lessons/phonicsWorlds';
import { LESSON_FONT_CLASS } from '../../types/phonics';

export const PHONICS_OPEN_CHAPTERS_KEY = 'lexiease:phonics:open-chapters';

const VALID_CHAPTER_IDS = new Set(phonicsCurriculum.map((chapter) => chapter.id));

function readOpenChapters(): string[] {
  try {
    const raw = sessionStorage.getItem(PHONICS_OPEN_CHAPTERS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string' && VALID_CHAPTER_IDS.has(id))
      : [];
  } catch {
    return [];
  }
}

function writeOpenChapters(ids: string[]) {
  try {
    if (ids.length > 0) sessionStorage.setItem(PHONICS_OPEN_CHAPTERS_KEY, JSON.stringify(ids));
    else sessionStorage.removeItem(PHONICS_OPEN_CHAPTERS_KEY);
  } catch {
    // Bỏ qua khi không truy cập được sessionStorage.
  }
}

export interface PhonicsLessonTreeProps {
  activeLessonId?: string;
  completedLessonIds?: string[];
  lessonStars?: Record<string, LessonStars>;
  onSelectLesson?: (id: string) => void;
}

// "Bài 12: ơm, ơp…" → "12"; danh mục chỉ hiện số bài và các âm để bớt chữ.
const lessonNumber = (title: string) => title.match(/\d+/)?.[0] ?? '';

const SHORTCUTS = [
  {
    key: 'practice',
    to: '/phonics/practice',
    label: 'Luyện tập tự do',
    icon: 'fitness_center',
  },
  {
    key: 'progress',
    to: '/phonics/progress',
    label: 'Tiến trình học',
    icon: 'map',
  },
] as const;

interface VisibleItem {
  id: string;
  kind: 'chapter' | 'lesson';
  chapterId: string;
}

/**
 * Danh mục bài học phonics dạng cây (chương → bài) trong thanh bên.
 * Bàn phím theo mẫu WAI-ARIA tree: ↑/↓ chuyển mục, → mở chương / vào bài đầu, ← đóng chương / về chương,
 * Home/End về đầu/cuối, Enter/Space mở bài. Chỉ một mục nhận Tab (roving tabindex).
 */
export function PhonicsLessonTree({
  activeLessonId = 'bai-01',
  completedLessonIds = [],
  lessonStars,
  onSelectLesson,
}: PhonicsLessonTreeProps) {
  const { pathname } = useLocation();
  const isProgressPage = pathname === '/phonics/progress';
  const isPracticePage = pathname === '/phonics/practice';
  const [query, setQuery] = useState('');
  const [openIds, setOpenIds] = useState<string[]>(readOpenChapters);
  const [focusedId, setFocusedId] = useState(activeLessonId);
  const itemRefs = useRef(new Map<string, HTMLButtonElement>());

  const normalized = query.trim().toLocaleLowerCase('vi');
  const searching = normalized.length > 0;
  const completed = useMemo(() => new Set(completedLessonIds), [completedLessonIds]);

  const chapters = useMemo(() => {
    if (!normalized) return phonicsCurriculum;
    return phonicsCurriculum
      .map((chapter) => ({
        ...chapter,
        lessons: chapter.lessons.filter((lesson) =>
          `${lesson.title} ${lesson.sounds}`.toLocaleLowerCase('vi').includes(normalized),
        ),
      }))
      .filter((chapter) => chapter.lessons.length > 0);
  }, [normalized]);

  const isOpen = (chapterId: string) => searching || openIds.includes(chapterId);

  const visible: VisibleItem[] = chapters.flatMap((chapter) => [
    { id: chapter.id, kind: 'chapter' as const, chapterId: chapter.id },
    ...(isOpen(chapter.id)
      ? chapter.lessons.map((lesson) => ({ id: lesson.id, kind: 'lesson' as const, chapterId: chapter.id }))
      : []),
  ]);
  const tabStopId = visible.some((item) => item.id === focusedId) ? focusedId : visible[0]?.id;

  const setChapterOpen = (chapterId: string, open: boolean) => {
    setOpenIds((current) => {
      const next = open
        ? current.includes(chapterId)
          ? current
          : [...current, chapterId]
        : current.filter((id) => id !== chapterId);
      writeOpenChapters(next);
      return next;
    });
  };

  const focusItem = (item: VisibleItem | undefined) => {
    if (!item) return;
    setFocusedId(item.id);
    itemRefs.current.get(item.id)?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent, item: VisibleItem) => {
    const index = visible.findIndex((entry) => entry.id === item.id);
    switch (event.key) {
      case 'ArrowDown':
        focusItem(visible[index + 1]);
        break;
      case 'ArrowUp':
        focusItem(visible[index - 1]);
        break;
      case 'Home':
        focusItem(visible[0]);
        break;
      case 'End':
        focusItem(visible[visible.length - 1]);
        break;
      case 'ArrowRight':
        if (item.kind !== 'chapter') return;
        if (isOpen(item.id)) focusItem(visible[index + 1]);
        else setChapterOpen(item.id, true);
        break;
      case 'ArrowLeft':
        if (item.kind === 'chapter') {
          if (!isOpen(item.id) || searching) return;
          setChapterOpen(item.id, false);
        } else {
          focusItem(visible.find((entry) => entry.id === item.chapterId));
        }
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  const registerRef = (id: string) => (element: HTMLButtonElement | null) => {
    if (element) itemRefs.current.set(id, element);
    else itemRefs.current.delete(id);
  };

  const rowBase =
    'flex w-full min-h-[44px] items-center gap-2 rounded-control text-left font-label text-sm font-normal transition-colors';
  const hoverBg = 'hover:bg-surface-container dark:hover:bg-white/[0.08]';

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <Input
        variant="filled"
        icon="search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          // Esc xoá ô tìm trước; ô đã trống thì để Esc đóng ngăn kéo như bình thường.
          if (event.key === 'Escape' && query) {
            event.stopPropagation();
            event.nativeEvent.stopImmediatePropagation();
            setQuery('');
          }
        }}
        aria-label="Tìm kiếm bài học"
        placeholder="Tìm bài hoặc âm…"
      />

      <div className="grid auto-rows-fr shrink-0 gap-2 border-b border-outline-variant pb-3">
        {SHORTCUTS.map((shortcut) => (
          <NavLink
            key={shortcut.key}
            to={shortcut.to}
            end
            aria-label={shortcut.label}
            className={({ isActive }) => `grid min-h-[44px] min-w-0 grid-cols-[18px_minmax(0,1fr)_16px] items-center gap-2 rounded-card px-3 py-2 text-left font-label transition-ui active:scale-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              isActive
                ? 'bg-surface-container-high'
                : 'bg-surface-container-lowest hover:bg-surface-container dark:hover:bg-white/[0.08]'
            }`}
          >
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              {shortcut.icon}
            </span>
            <span className="min-w-0 block break-words text-[15px] font-strong leading-[22px] text-on-surface">
              {shortcut.label}
            </span>
            <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
              arrow_forward
            </span>
          </NavLink>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {chapters.length === 0 ? (
          <p role="status" className="px-2 py-3 font-label text-sm text-on-surface-variant">
            Không có bài nào khớp “{query.trim()}”.
          </p>
        ) : (
          <ul role="tree" aria-label="Giáo trình" className="flex flex-col gap-0.5">
            {chapters.map((chapter) => {
              const open = isOpen(chapter.id);
              const allDone = chapter.lessons.every((lesson) => completed.has(lesson.id));
              const chapterItem: VisibleItem = { id: chapter.id, kind: 'chapter', chapterId: chapter.id };
              return (
                <li key={chapter.id} role="none">
                  <button
                    ref={registerRef(chapter.id)}
                    type="button"
                    role="treeitem"
                    aria-level={1}
                    aria-expanded={open}
                    aria-label={`${chapter.title}${allDone ? ', đã học xong' : ''}`}
                    title={chapter.title}
                    tabIndex={tabStopId === chapter.id ? 0 : -1}
                    onFocus={() => setFocusedId(chapter.id)}
                    onClick={() => !searching && setChapterOpen(chapter.id, !open)}
                    onKeyDown={(event) => handleKeyDown(event, chapterItem)}
                    className={`${rowBase} px-2 font-strong text-on-surface ${hoverBg}`}
                  >
                    <span
                      className={`material-symbols-outlined shrink-0 text-[18px] text-on-surface-variant transition-transform duration-300 ease-out motion-reduce:transition-none ${
                        open ? '' : '-rotate-90'
                      }`}
                      aria-hidden="true"
                    >
                      expand_more
                    </span>
                    <span className="min-w-0 flex-1 truncate">{chapter.shortTitle}</span>
                    {allDone && (
                      <span className="material-symbols-outlined shrink-0 text-[18px] text-primary" aria-hidden="true">
                        check
                      </span>
                    )}
                  </button>

                  {/* Mở/đóng: chiều cao trượt 0 → đủ (lưới 0fr → 1fr) + hiện dần, 0.3s một lần; tắt khi giảm chuyển động. */}
                  <div
                    className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                      open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                    inert={!open}
                    aria-hidden={!open || undefined}
                  >
                    <ul role="group" className="flex min-h-0 flex-col gap-0.5 overflow-hidden pt-0.5">
                      {chapter.lessons.map((lesson) => {
                        const active = !isProgressPage && !isPracticePage && lesson.id === activeLessonId;
                        const done = completed.has(lesson.id);
                        const stars = lessonStars?.[lesson.id];
                        const lessonItem: VisibleItem = { id: lesson.id, kind: 'lesson', chapterId: chapter.id };
                        const ariaSuffix = stars
                          ? `, đã học xong, ${stars} trên 3 sao`
                          : done
                            ? ', đã học xong'
                            : '';
                        return (
                          <li key={lesson.id} role="none">
                            <button
                              ref={registerRef(lesson.id)}
                              type="button"
                              role="treeitem"
                              aria-level={2}
                              aria-selected={active}
                              aria-current={active ? 'page' : undefined}
                              aria-label={`${lesson.title}${ariaSuffix}`}
                              title={lesson.title}
                              tabIndex={tabStopId === lesson.id ? 0 : -1}
                              onFocus={() => setFocusedId(lesson.id)}
                              onClick={() => onSelectLesson?.(lesson.id)}
                              onKeyDown={(event) => handleKeyDown(event, lessonItem)}
                              className={`${rowBase} pl-[34px] pr-2 ${
                                active
                                  ? 'bg-surface-container-high text-on-surface dark:bg-white/[0.10]'
                                  : `text-on-surface ${hoverBg}`
                              }`}
                            >
                              <span className={`w-6 shrink-0 tabular-nums ${active ? 'text-on-surface' : 'text-on-surface-variant'}`}>
                                {lessonNumber(lesson.title)}
                              </span>
                              {/* Âm viết bằng Lexend như trong bài học: nét chữ tròn, đậm hơn Inter 400 ở cỡ nhỏ. */}
                              <span className={`min-w-0 flex-1 truncate text-[15px] ${LESSON_FONT_CLASS}`}>{lesson.sounds}</span>
                              {stars ? (
                                <span className="flex shrink-0 items-center gap-0.5" aria-hidden="true">
                                  {[1, 2, 3].map((slot) => (
                                    <span
                                      key={slot}
                                      className={`material-symbols-outlined text-[14px] ${
                                        slot <= stars
                                          ? "text-tertiary [font-variation-settings:'FILL'_1]"
                                          : 'text-outline-variant'
                                      }`}
                                    >
                                      star
                                    </span>
                                  ))}
                                </span>
                              ) : done ? (
                                <span className="material-symbols-outlined shrink-0 text-[18px] text-primary" aria-hidden="true">
                                  check
                                </span>
                              ) : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
