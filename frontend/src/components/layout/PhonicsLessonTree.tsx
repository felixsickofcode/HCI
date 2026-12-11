import { useMemo, useRef, useState } from 'react';
import type React from 'react';
import { Link } from 'react-router-dom';
import { Input } from '../common';
import { phonicsCurriculum } from '../../data/lessons/phonicsCurriculum';
import { LESSON_FONT_CLASS } from '../../types/phonics';

export interface PhonicsLessonTreeProps {
  activeLessonId?: string;
  completedLessonIds?: string[];
  onSelectLesson?: (id: string) => void;
  showingResults?: boolean;
}

// "Bài 12: ơm, ơp…" → "12"; danh mục chỉ hiện số bài và các âm để bớt chữ.
const lessonNumber = (title: string) => title.match(/\d+/)?.[0] ?? '';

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
  onSelectLesson,
  showingResults = false,
}: PhonicsLessonTreeProps) {
  const [query, setQuery] = useState('');
  const [openIds, setOpenIds] = useState<string[]>(() => {
    const current = phonicsCurriculum.find((chapter) =>
      chapter.lessons.some((lesson) => lesson.id === activeLessonId),
    );
    return [current?.id ?? phonicsCurriculum[0].id];
  });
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
    setOpenIds((current) =>
      open ? (current.includes(chapterId) ? current : [...current, chapterId]) : current.filter((id) => id !== chapterId),
    );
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

      <Link
        to="/phonics/practice"
        className="flex items-center justify-between gap-2 rounded-card border border-primary/20 bg-primary-fixed/50 p-3 text-left transition-colors hover:bg-primary-fixed"
      >
        <span className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">fitness_center</span>
          <span className="min-w-0">
            <span className="block truncate font-label text-sm font-strong text-on-surface">Luyện tập tự do</span>
            <span className="block truncate font-label text-sm text-on-surface-variant">Nghe chọn từ, ghép âm &amp; dấu</span>
          </span>
        </span>
        <span className="material-symbols-outlined shrink-0 text-[18px] text-primary" aria-hidden="true">arrow_forward</span>
      </Link>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {chapters.length === 0 ? (
          <p role="status" className="px-2 py-3 font-label text-sm text-on-surface-variant">
            Không có bài nào khớp “{query.trim()}”.
          </p>
        ) : (
          <ul role="tree" aria-label="Giáo trình" className="flex flex-col gap-0.5">
            {chapters.map((chapter) => {
              const open = isOpen(chapter.id);
              const resultsActive = showingResults && chapter.lessons.some(lesson => lesson.id === activeLessonId);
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
                        const active = lesson.id === activeLessonId && !resultsActive;
                        const done = completed.has(lesson.id);
                        const lessonItem: VisibleItem = { id: lesson.id, kind: 'lesson', chapterId: chapter.id };
                        return (
                          <li key={lesson.id} role="none">
                            <button
                              ref={registerRef(lesson.id)}
                              type="button"
                              role="treeitem"
                              aria-level={2}
                              aria-selected={active}
                              aria-current={active ? 'page' : undefined}
                              aria-label={`${lesson.title}${done ? ', đã học xong' : ''}`}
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
                              {done && (
                                <span className="material-symbols-outlined shrink-0 text-[18px] text-primary" aria-hidden="true">
                                  check
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  {open && <div className="mb-3 ml-[34px] mr-2 mt-3 border-t border-outline-variant pt-3">
                    <Link to={`/phonics/${chapter.lessons[0].id}?results=${chapter.id}`}
                      aria-label={`Kết quả ${chapter.shortTitle}`} aria-current={resultsActive ? 'page' : undefined}
                      className={`flex min-h-[44px] items-center gap-2 rounded-full border px-3 py-2 font-label text-sm font-emphasis transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                        resultsActive
                          ? 'border-primary bg-primary-fixed text-on-primary-fixed-variant'
                          : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary/40 hover:bg-primary-fixed hover:text-on-primary-fixed-variant'
                      }`}>
                      <span className="material-symbols-outlined shrink-0 text-[20px] text-primary" aria-hidden="true">bar_chart</span>
                      <span className="min-w-0 flex-1">Kết quả chương</span>
                      <span className="material-symbols-outlined shrink-0 text-[18px]" aria-hidden="true">arrow_forward</span>
                    </Link>
                  </div>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
