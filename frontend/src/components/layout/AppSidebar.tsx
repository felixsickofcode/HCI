import React, { useContext, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Input } from '../common';
import { phonicsCurriculum } from '../../data/lessons/phonicsCurriculum';
import { AuthContext } from '../../context/auth-context';

export interface AppSidebarProps {
  currentScreen?: 'multisensory' | 'reading' | 'library';
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  className?: string;
  activeLessonId?: string;
  onSelectLesson?: (id: string) => void;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  currentScreen = 'multisensory',
  isCollapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
  className = '',
  activeLessonId,
  onSelectLesson,
}) => {
  const isMultisensory = currentScreen === 'multisensory';
  const navigate = useNavigate();
  const auth = useContext(AuthContext);
  const [openChapters, setOpenChapters] = useState<string[]>(['chapter-1']);
  const [searchQuery, setSearchQuery] = useState('');

  const normalizedSearch = searchQuery.trim().toLocaleLowerCase('vi');

  useEffect(() => {
    if (!mobileOpen || !onCloseMobile) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);
  const filteredCurriculum = useMemo(() => {
    if (!normalizedSearch) return phonicsCurriculum;
    return phonicsCurriculum
      .map((chapter) => ({
        ...chapter,
        lessons: chapter.lessons.filter((lesson) =>
          `${lesson.title} ${lesson.sounds}`.toLocaleLowerCase('vi').includes(normalizedSearch),
        ),
      }))
      .filter((chapter) => chapter.lessons.length > 0);
  }, [normalizedSearch]);

  const toggleChapter = (chapterId: string) => {
    setOpenChapters((current) =>
      current.includes(chapterId)
        ? current.filter((id) => id !== chapterId)
        : [...current, chapterId],
    );
  };

  const handleLogout = () => {
    auth?.logout();
    navigate('/');
  };

  const initials = auth?.user?.fullName
    ? auth.user.fullName
        .trim()
        .split(/\s+/)
        .slice(-2)
        .map((part) => part[0])
        .join('')
        .toUpperCase()
    : 'K';

  const sidebarContent = (
    <aside
      className={`shrink-0 bg-surface-container-low border-r border-surface-container-high flex flex-col h-full transition-all duration-300 ${
        isCollapsed ? 'w-16 overflow-hidden' : 'w-72'
      } ${className}`}
    >
      <div className={`pt-4 pb-2 ${isCollapsed ? 'px-2' : 'px-4'}`}>
        <div className="flex items-center justify-between min-h-10">
          {!isCollapsed && (
            <Link
              to="/"
              aria-label="Trang chủ"
              className="flex items-center gap-2 min-w-0 text-on-surface hover:text-primary transition-colors"
            >
              <span className="w-9 h-9 rounded-card bg-primary flex items-center justify-center text-on-primary shrink-0">
                <span className="material-symbols-outlined text-[20px]">auto_stories</span>
              </span>
              <span className="min-w-0">
                <span className="font-headline font-bold text-lg tracking-tight block leading-tight">LexiEase</span>
                <span className="font-label text-sm text-tertiary font-strong block">Hỗ trợ đa giác quan</span>
              </span>
            </Link>
          )}
          {isCollapsed && (
            <Link to="/" aria-label="Trang chủ" className="mx-auto w-9 h-9 rounded-card bg-primary flex items-center justify-center text-on-primary">
              <span className="material-symbols-outlined text-[20px]">auto_stories</span>
            </Link>
          )}
        </div>

        {!isCollapsed && (
          <div className="mt-3 flex items-center justify-between gap-1.5">
            <nav aria-label="Chuyển trang" className="flex items-center gap-1.5">
              <Link
                to="/reading"
                onClick={onCloseMobile}
                className="flex items-center gap-1.5 whitespace-nowrap min-h-[44px] px-2.5 py-2 rounded-card bg-surface-container-high hover:bg-surface-container-highest dark:hover:bg-white/[0.08] text-on-surface text-sm font-emphasis transition-colors"
              >
                <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">hearing</span>
                <span>Hỗ trợ đọc</span>
              </Link>
              <Link
                to="/vocabulary"
                onClick={onCloseMobile}
                className="flex items-center gap-1.5 whitespace-nowrap min-h-[44px] px-2.5 py-2 rounded-card bg-surface-container-high hover:bg-surface-container-highest dark:hover:bg-white/[0.08] text-on-surface text-sm font-emphasis transition-colors"
              >
                <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">library_books</span>
                <span>Từ khó</span>
              </Link>
            </nav>
            <Button
              variant="ghost"
              onClick={onToggleCollapse}
              className="h-11 w-11 p-0 shrink-0"
              aria-label="Thu gọn thanh bên"
              title="Thu gọn thanh bên"
              aria-expanded="true"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">keyboard_double_arrow_left</span>
            </Button>
          </div>
        )}

        {isCollapsed && (
          <>
            <Button
              variant="ghost"
              onClick={onToggleCollapse}
              className="mt-3 mx-auto h-11 w-11 p-0 flex"
              aria-label="Mở rộng thanh bên"
              title="Mở rộng thanh bên"
              aria-expanded="false"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">keyboard_double_arrow_right</span>
            </Button>
            <nav aria-label="Chuyển trang" className="mt-3 flex flex-col items-center gap-1.5">
              <Link
                to="/reading"
                onClick={onCloseMobile}
                aria-label="Hỗ trợ đọc"
                title="Hỗ trợ đọc"
                className="flex h-11 w-11 items-center justify-center rounded-card text-primary hover:bg-surface-container-high dark:hover:bg-white/[0.08] transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">hearing</span>
              </Link>
              <Link
                to="/vocabulary"
                onClick={onCloseMobile}
                aria-label="Từ khó"
                title="Từ khó"
                className="flex h-11 w-11 items-center justify-center rounded-card text-primary hover:bg-surface-container-high dark:hover:bg-white/[0.08] transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">library_books</span>
              </Link>
            </nav>
          </>
        )}
      </div>

      {!isCollapsed && isMultisensory && (
        <>
          <div className="px-4 py-2">
            <Input
              icon="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="Tìm kiếm bài học"
              placeholder="Tìm bài học..."
              type="search"
              containerClassName="shadow-card-subtle"
            />
          </div>

          <div className="px-4 py-2 space-y-2">
            <button
              type="button"
              onClick={() => navigate('/phonics/practice')}
              className="w-full flex items-center justify-between gap-2 p-3 rounded-card bg-primary-fixed/50 border border-primary/20 text-left hover:bg-primary-fixed transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">fitness_center</span>
                <span className="min-w-0">
                  <span className="block text-sm font-strong text-on-surface truncate">Luyện tập tự do</span>
                  <span className="block text-sm text-on-surface-variant truncate">Nghe chọn từ &amp; tích giờ học</span>
                </span>
              </span>
              <span className="material-symbols-outlined text-[18px] text-primary shrink-0" aria-hidden="true">arrow_forward</span>
            </button>
            <div className="p-3 rounded-card border border-outline-variant bg-surface-container-lowest shadow-card-subtle">
              <div className="flex items-center justify-between mb-1">
                <span className="font-label text-sm font-strong text-tertiary">Bài tiếp theo</span>
                <span className="w-2 h-2 rounded-full bg-tertiary-container" aria-hidden="true" />
              </div>
              <p className="text-sm font-strong text-on-surface mb-1 truncate">Bài 2: ơ, d, đ, e, ê, l</p>
              <button
                type="button"
                onClick={() => onSelectLesson?.('bai-02')}
                className="min-h-[44px] -mx-2 px-2 inline-flex items-center gap-1 rounded-full text-sm font-strong text-primary hover:bg-surface-container-low dark:hover:bg-white/[0.08] hover:text-primary-container transition-colors"
              >
                <span>Học ngay</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
              </button>
            </div>
          </div>

          <nav aria-label="Giáo trình" className="flex-1 overflow-y-auto px-4 py-2 space-y-1 min-h-0">
            {filteredCurriculum.map((chapter) => {
              const isOpen = normalizedSearch ? true : openChapters.includes(chapter.id);
              return (
                <div key={chapter.id} className="space-y-1">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleChapter(chapter.id)}
                    className="w-full min-h-[44px] flex items-center justify-between px-3 py-2 text-sm font-strong text-on-surface rounded-card hover:bg-surface-container-high dark:hover:bg-white/[0.08] transition-colors"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {chapter.id === 'chapter-1' && (
                        <span className="material-symbols-outlined text-[18px] text-primary">menu_book</span>
                      )}
                      <span className="truncate text-left">{isOpen ? chapter.title : `${chapter.shortTitle} (${chapter.lessons.length} bài)`}</span>
                    </span>
                    <span className="material-symbols-outlined text-[18px] text-outline shrink-0">
                      {isOpen ? 'expand_more' : 'chevron_right'}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="pl-4 space-y-1">
                      {chapter.lessons.map((lesson) => {
                        const isActive = (activeLessonId ?? 'bai-01') === lesson.id;
                        return (
                          <button
                            key={lesson.id}
                            type="button"
                            aria-current={isActive ? 'page' : undefined}
                            onClick={() => onSelectLesson?.(lesson.id)}
                            className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-card text-sm transition-all ${
                              isActive
                                ? 'text-on-primary font-strong bg-primary shadow-card-subtle'
                                : 'text-on-surface-variant font-emphasis hover:bg-surface-container-high dark:hover:bg-white/[0.08] hover:text-on-surface'
                            }`}
                          >
                            <span className="truncate text-left">{lesson.title}</span>
                            {lesson.id === 'bai-01' && (
                              <span className="material-symbols-outlined text-[16px] shrink-0" aria-hidden="true">check_circle</span>
                            )}
                            {lesson.id === 'bai-02' && !isActive && (
                              <span className="material-symbols-outlined text-[16px] text-primary shrink-0" aria-hidden="true">play_circle</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </>
      )}

      {!isCollapsed && !isMultisensory && <div className="flex-1" />}

      {!isCollapsed && (
        <div className="p-4 bg-surface-container-lowest mt-auto border-t border-surface-container-high flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center font-bold text-sm text-on-primary shrink-0">
              {initials}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-strong text-on-surface truncate">
                {auth?.user?.fullName ?? 'Khách'}
              </p>
              <p className="text-sm text-on-surface-variant truncate font-label">
                {auth?.user ? 'Học viên' : 'Chưa đăng nhập'}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            onClick={handleLogout}
            className="h-11 w-11 p-0 shrink-0 text-outline hover:text-error"
            title="Đăng xuất"
            aria-label="Đăng xuất"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">logout</span>
          </Button>
        </div>
      )}
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-screen sticky top-0 z-20 shrink-0">{sidebarContent}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Danh sách bài học">
          <button
            type="button"
            className="fixed inset-0 bg-on-surface/40"
            onClick={onCloseMobile}
            aria-label="Đóng thanh bên"
          />
          <div className="relative z-50 h-full w-72 max-w-[85vw] shadow-ui-float flex flex-col">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
