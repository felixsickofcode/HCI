import React, { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ReadingNav, SidebarTrigger } from '../../../components/layout';
import { AuthContext } from '../../../context/auth-context';
import type { LessonStars } from '../../../data/lessons/phonicsWorlds';
import { useReturnFocus } from '../usePhonicsLearningTracking';

const NAV_STORAGE_KEY = 'reader-nav-collapsed';

export interface PhonicsShellProps {
  activeLessonId?: string;
  completedLessonIds?: string[];
  lessonStars?: Record<string, LessonStars>;
  onSelectLesson?: (id: string) => void;
  fullHeightDesktop?: boolean;
  mainClassName?: string;
  beforeNav?: React.ReactNode;
  topBarCenter?: React.ReactNode;
  topBarRight?: React.ReactNode;
  rightSidebar?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Khung trang dùng chung cho nhóm màn hình Học đa giác quan:
 * thanh điều hướng trái ReadingNav (thu gọn được + ngăn kéo trên màn nhỏ),
 * thanh đầu trang có nút SidebarTrigger, và khe gắn thanh tuỳ chỉnh bên phải.
 */
export const PhonicsShell: React.FC<PhonicsShellProps> = ({
  activeLessonId,
  completedLessonIds,
  lessonStars,
  onSelectLesson,
  fullHeightDesktop = false,
  mainClassName = 'px-4 sm:px-6 lg:px-8 pt-0 pb-10',
  beforeNav,
  topBarCenter,
  topBarRight,
  rightSidebar,
  children,
}) => {
  const navigate = useNavigate();
  const auth = React.useContext(AuthContext);
  const user = auth?.user ?? null;

  const [navCollapsed, setNavCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem(NAV_STORAGE_KEY);
      if (saved !== null) return saved === '1';
    } catch {
      // Bỏ qua khi không truy cập được localStorage.
    }
    return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 1023px)').matches;
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);

  useReturnFocus(mobileSidebarOpen, mobileMenuButtonRef);

  const toggleNavCollapsed = useCallback(() => {
    setNavCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(NAV_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Bỏ qua khi không truy cập được localStorage.
      }
      return next;
    });
  }, []);

  const handleLogout = useCallback(() => {
    auth?.logout();
    navigate('/');
  }, [auth, navigate]);

  const isDesktop = () => typeof window.matchMedia !== 'function' || window.matchMedia('(min-width: 1024px)').matches;
  const handleToggleSidebar = () => {
    if (isDesktop()) toggleNavCollapsed();
    else setMobileSidebarOpen(true);
  };
  const sidebarCollapsed = isDesktop() ? navCollapsed : !mobileSidebarOpen;

  const handleSelectLesson = useCallback(
    (id: string) => {
      setMobileSidebarOpen(false);
      if (onSelectLesson) {
        onSelectLesson(id);
      } else {
        navigate(`/phonics/${id}`);
      }
    },
    [navigate, onSelectLesson],
  );

  return (
    <div className={`min-h-screen flex text-on-surface ${fullHeightDesktop ? 'xl:h-screen xl:overflow-hidden' : ''}`}>
      {beforeNav}
      <ReadingNav
        collapsed={navCollapsed}
        onToggleCollapsed={toggleNavCollapsed}
        user={user}
        onLogout={handleLogout}
        responsiveDrawer
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        phonics={{
          activeLessonId,
          completedLessonIds,
          lessonStars,
          onSelectLesson: handleSelectLesson,
        }}
      />

      <main className={`flex-1 min-w-0 ${mainClassName}`}>
        <div className="sticky top-0 z-20 flex h-[72px] shrink-0 items-center justify-between gap-2 bg-background/95 backdrop-blur-sm">
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger
              ref={mobileMenuButtonRef}
              collapsed={sidebarCollapsed}
              onClick={handleToggleSidebar}
              className="-ml-1 sm:-ml-3"
            />
          </div>
          {topBarCenter}
          {topBarRight}
        </div>
        {children}
      </main>

      {rightSidebar}
    </div>
  );
};
