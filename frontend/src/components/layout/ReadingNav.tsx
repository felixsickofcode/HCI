import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import type { AuthUser } from '../../lib/api';
import { SettingsDialog } from '../settings';
import { AccountMenuHeader } from './AccountMenuHeader';
import { resolveRank, useAccountRank } from './account-rank';
import { PhonicsLessonTree } from './PhonicsLessonTree';

export interface ReadingNavPhonicsProps {
  activeLessonId?: string;
  /** Bài đã hoàn thành, hiện dấu ✓ (usePhonicsProgress). */
  completedLessonIds?: string[];
  /** Số sao 1–3 đã đạt theo từng bài. */
  lessonStars?: Record<string, 1 | 2 | 3>;
  onSelectLesson?: (id: string) => void;
}

export interface ReadingNavProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  user: AuthUser | null;
  onLogout: () => void;
  /** Danh mục bài học phonics; chỉ hiển thị khi đang ở trang `/phonics` và thanh bên đang mở rộng. */
  phonics?: ReadingNavPhonicsProps;
  /** Hỗ trợ ngăn kéo trượt trên màn nhỏ (< 1024px) cho trang `/phonics`. */
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  responsiveDrawer?: boolean;
}

function initialsOf(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return (parts.slice(-2).map((part) => part[0]).join('') || 'K').toUpperCase();
}

const NAV_ITEMS = [
  { to: '/reading', label: 'Hỗ trợ đọc', icon: 'menu_book' },
  { to: '/vocabulary', label: 'Từ khó', icon: 'library_books' },
  { to: '/phonics', label: 'Học đa giác quan', icon: 'graphic_eq' },
] as const;

interface ProfileMenuPos {
  left: number;
  bottom: number;
}

/**
 * Thanh điều hướng trái dùng chung cho Hỗ trợ đọc (`/reading`), Từ khó (`/vocabulary`)
 * và Học đa giác quan (`/phonics`). Danh mục bài tập phonics chỉ hiện khi ở mode `/phonics`.
 */
export function ReadingNav({
  collapsed,
  onToggleCollapsed,
  user,
  onLogout,
  phonics,
  mobileOpen = false,
  onCloseMobile,
  responsiveDrawer = false,
}: ReadingNavProps) {
  const { pathname } = useLocation();
  const isPhonicsMode = pathname.startsWith('/phonics');

  const [profileMenu, setProfileMenu] = useState<ProfileMenuPos | null>(null);
  const profileRef = useRef<HTMLButtonElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Nút đã mở cửa sổ Cài đặt (bánh răng hoặc ô tài khoản), để trả focus khi đóng.
  const settingsOpenerRef = useRef<HTMLElement | null>(null);
  const { progress: accountProgress, loading: accountProgressLoading } = useAccountRank(user?.id, Boolean(profileMenu));
  const accountRank = resolveRank(accountProgress);

  function openSettings(opener: HTMLElement | null) {
    setProfileMenu(null);
    settingsOpenerRef.current = opener;
    setSettingsOpen(true);
  }

  function toggleProfileMenu() {
    if (profileMenu) {
      setProfileMenu(null);
      return;
    }
    const rect = profileRef.current?.getBoundingClientRect();
    if (!rect) return;
    setProfileMenu({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 312)),
      bottom: Math.max(8, window.innerHeight - rect.top + 8),
    });
  }

  function handleToggleCollapsed() {
    setProfileMenu(null);
    onToggleCollapsed();
  }

  useEffect(() => {
    if (!profileMenu) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Node ? event.target : null;
      if (!profileMenuRef.current?.contains(target) && !profileRef.current?.contains(target)) {
        setProfileMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setProfileMenu(null);
        profileRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [profileMenu]);

  // Ctrl+B / ⌘B thu gọn hoặc mở rộng thanh bên (như shadcn). Bỏ qua khi đang gõ trong ô nhập.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'b' || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      const target = event.target;
      if (target instanceof Element && target.closest('input, textarea, [contenteditable="true"]')) return;
      event.preventDefault();
      setProfileMenu(null);
      onToggleCollapsed();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onToggleCollapsed]);

  // Ngăn kéo (< 1024px): đưa focus vào nút đóng, giữ Tab trong ngăn kéo, Esc để đóng.
  // Trả focus về nút đã mở do trang gọi lo (useReturnFocus).
  useEffect(() => {
    if (!mobileOpen || !onCloseMobile) return;
    drawerCloseRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
        return;
      }
      if (event.key !== 'Tab' || !drawerRef.current) return;
      const focusable = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]',
        ),
      ).filter((element) => element.tabIndex >= 0);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !drawerRef.current.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !drawerRef.current.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const profileAvatar = (size: 'md' | 'sm') => (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-primary font-label text-sm font-strong text-on-primary shadow-card-subtle ${
        size === 'md' ? 'h-10 w-10' : 'h-9 w-9'
      }`}
      aria-hidden="true"
    >
      {initialsOf(user?.fullName || user?.email || 'K')}
    </span>
  );

  // Hình học cố định theo mép trái: logo, icon mục, avatar luôn nằm giữa rail 64px.
  // Khi đổi độ rộng (64 ↔ 288px) chỉ phần bên phải bị che dần, không có gì đổi chỗ nên không giật.
  const renderNavContent = (isDrawer = false) => {
    const isCollapsed = isDrawer ? false : collapsed;
    const hoverBg = 'hover:bg-surface-container dark:hover:bg-white/[0.08]';
    const iconButton = `absolute left-[232px] top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:text-on-surface ${hoverBg}`;
    const navItemClass = ({ isActive }: { isActive: boolean }) =>
      `flex min-h-[48px] shrink-0 items-center gap-3 overflow-hidden rounded-card pl-[14px] pr-3 font-label text-[15px] font-emphasis transition-colors ${
        isActive ? 'bg-surface-container-high text-on-surface' : `text-on-surface-variant hover:text-on-surface ${hoverBg}`
      }`;
    const brandBadge = (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-card bg-primary text-on-primary">
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">auto_stories</span>
      </span>
    );
    // 28px/700, dòng 36px cân bằng với khối logo 36px. Thu gọn thì mờ hẳn để mép chữ "L" không lộ ra ở rail 64px.
    const wordmark = (
      <span
        className={`whitespace-nowrap font-headline text-[28px] font-bold leading-9 tracking-display text-on-surface transition-opacity duration-200 ease-linear motion-reduce:transition-none ${
          isCollapsed ? 'opacity-0' : 'opacity-100'
        }`}
      >
        LexiEase
      </span>
    );

    return (
      <nav
        aria-label="Điều hướng chính"
        data-collapsed={isCollapsed}
        className="reader-nav relative flex h-full shrink-0 flex-col overflow-hidden border-r border-on-surface/[0.08] bg-surface-container-low text-on-surface transition-[width] duration-200 ease-linear motion-reduce:transition-none"
        style={{ width: isCollapsed ? 64 : 288 }}
      >
        <div className="relative flex h-[72px] w-[288px] shrink-0 items-center pl-[14px]">
          <Link
            to="/"
            onClick={onCloseMobile}
            aria-label="LexiEase, về trang chủ"
            title="Trang chủ"
            className="flex items-center gap-2.5 rounded-card transition-transform active:scale-press"
          >
            {brandBadge}
            <span aria-hidden={isCollapsed || undefined}>{wordmark}</span>
          </Link>
          {isDrawer && onCloseMobile && (
            <button
              ref={drawerCloseRef}
              type="button"
              onClick={onCloseMobile}
              aria-label="Đóng thanh bên"
              title="Đóng thanh bên"
              className={iconButton}
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">close</span>
            </button>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-2 pb-2">
          <div className="flex shrink-0 flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onCloseMobile}
                className={navItemClass}
                title={item.label}
                aria-label={item.label}
              >
                <span className="material-symbols-outlined shrink-0 text-[20px]" aria-hidden="true">{item.icon}</span>
                <span className="whitespace-nowrap" aria-hidden="true">{item.label}</span>
              </NavLink>
            ))}
          </div>

          {isPhonicsMode && (
            // Danh mục giữ độ rộng cố định và mờ dần khi thu gọn, để chữ không xuống dòng trong lúc đổi độ rộng.
            <div
              className={`mt-5 flex min-h-0 w-[272px] flex-1 flex-col transition-opacity duration-200 ease-linear motion-reduce:transition-none ${
                isCollapsed ? 'pointer-events-none opacity-0' : 'opacity-100'
              }`}
              inert={isCollapsed}
              aria-hidden={isCollapsed || undefined}
            >
              <PhonicsLessonTree
                activeLessonId={phonics?.activeLessonId}
                completedLessonIds={phonics?.completedLessonIds}
                lessonStars={phonics?.lessonStars}
                onSelectLesson={phonics?.onSelectLesson}
              />
            </div>
          )}
        </div>

        <div className="relative flex shrink-0 items-center border-t border-on-surface/[0.08] bg-surface-container-lowest px-[11px] py-3">
          {user ? (
            <button
              type="button"
              ref={profileRef}
              onClick={toggleProfileMenu}
              aria-haspopup="menu"
              aria-expanded={Boolean(profileMenu)}
              aria-label={isCollapsed ? 'Tài khoản' : undefined}
              title="Tài khoản"
              className={`flex min-w-0 flex-1 items-center gap-3 overflow-hidden rounded-card py-0.5 pl-px text-left transition-colors ${hoverBg}`}
            >
              {profileAvatar('md')}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-label text-sm font-emphasis text-on-surface">{user.fullName}</span>
                <span className="flex items-center gap-1 truncate font-label text-sm text-on-surface-variant">
                  {accountProgress && (
                    <span className="material-symbols-outlined shrink-0 text-[15px] text-tertiary [font-variation-settings:'FILL'_1]" aria-hidden="true">
                      {accountRank.tier.icon}
                    </span>
                  )}
                  <span className="truncate">{accountProgress ? accountRank.title : 'Học viên'}</span>
                </span>
              </span>
              <span className="material-symbols-outlined shrink-0 pr-2 text-[20px] text-on-surface-variant" aria-hidden="true">
                {profileMenu ? 'expand_more' : 'expand_less'}
              </span>
            </button>
          ) : (
            <NavLink
              to="/login"
              state={{ from: pathname }}
              onClick={onCloseMobile}
              title="Đăng nhập"
              className={`flex min-h-[44px] min-w-0 flex-1 items-center gap-3 overflow-hidden rounded-card pl-[11px] font-label text-sm font-emphasis text-primary transition-colors ${hoverBg} ${
                isCollapsed ? '' : 'mr-12'
              }`}
            >
              <span className="material-symbols-outlined shrink-0 text-[20px]" aria-hidden="true">login</span>
              <span className="whitespace-nowrap">Đăng nhập</span>
            </NavLink>
          )}
          {/* Khách: bánh răng mở Cài đặt (bị che khi thu gọn). Đã đăng nhập: mở từ menu tài khoản, không cần nút riêng. */}
          {!user && (
          <button
            type="button"
            onClick={(event) => openSettings(event.currentTarget)}
            aria-label="Cài đặt"
            title="Cài đặt"
            aria-haspopup="dialog"
            tabIndex={isCollapsed ? -1 : undefined}
            aria-hidden={isCollapsed || undefined}
            className={iconButton}
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">settings</span>
          </button>
          )}
        </div>
        {!isDrawer && (
          // Dải mép phải (SidebarRail của shadcn): rê chuột thấy vạch, bấm để thu gọn / mở rộng.
          // Chỉ cho chuột (div, ẩn khỏi trình đọc màn hình); bàn phím dùng SidebarTrigger hoặc Ctrl+B.
          <div
            aria-hidden="true"
            onClick={handleToggleCollapsed}
            title={isCollapsed ? 'Mở rộng thanh bên (Ctrl+B)' : 'Thu gọn thanh bên (Ctrl+B)'}
            className={`group/rail absolute inset-y-0 right-0 z-10 hidden w-2 justify-end lg:flex ${
              isCollapsed ? 'cursor-e-resize' : 'cursor-w-resize'
            }`}
          >
            <span className="h-full w-0.5 bg-transparent transition-colors group-hover/rail:bg-outline" />
          </div>
        )}
      </nav>
    );
  };

  return (
    <>
      {responsiveDrawer ? (
        <>
          <div className="hidden lg:block h-screen sticky top-0 z-20 shrink-0">{renderNavContent(false)}</div>
          {mobileOpen && (
            <div
              ref={drawerRef}
              className="fixed inset-0 z-50 lg:hidden flex"
              role="dialog"
              aria-modal="true"
              aria-label="Danh sách bài học"
            >
              <button
                type="button"
                tabIndex={-1}
                className="fixed inset-0 bg-on-surface/40 dark:bg-background/80 animate-ui-fade"
                onClick={onCloseMobile}
                aria-label="Đóng thanh bên"
              />
              <div className="relative z-50 h-full w-72 max-w-[85vw] shadow-ui-float flex flex-col animate-ui-fade">
                {renderNavContent(true)}
              </div>
            </div>
          )}
        </>
      ) : (
        renderNavContent(false)
      )}

      {profileMenu && user && (
        <div
          ref={profileMenuRef}
          role="menu"
          aria-label="Tài khoản"
          className="fixed z-50 w-[min(18.5rem,calc(100vw-1.5rem))] rounded-card border border-outline-variant bg-surface-container-lowest p-2 text-on-surface shadow-ui-float"
          style={{ left: profileMenu.left, bottom: profileMenu.bottom }}
        >
          <AccountMenuHeader user={user} progress={accountProgress} loading={accountProgressLoading} />
          <div className="mt-2 flex flex-col gap-0.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => openSettings(profileRef.current)}
              className="flex min-h-[44px] w-full items-center gap-2.5 rounded-control px-2.5 font-label text-sm font-emphasis text-on-surface transition-colors hover:bg-surface-container-low dark:hover:bg-white/[0.08]"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control border border-outline-variant bg-surface-container-lowest text-on-surface-variant shadow-card-subtle" aria-hidden="true">
                <span className="material-symbols-outlined text-[18px]">settings</span>
              </span>
              Cài đặt
            </button>
            <Link
              to="/achievement"
              role="menuitem"
              onClick={() => {
                setProfileMenu(null);
                onCloseMobile?.();
              }}
              className="flex min-h-[44px] w-full items-center gap-2.5 rounded-control px-2.5 font-label text-sm font-emphasis text-on-surface transition-colors hover:bg-surface-container-low dark:hover:bg-white/[0.08]"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control border border-outline-variant bg-surface-container-lowest text-primary shadow-card-subtle" aria-hidden="true">
                <span className="material-symbols-outlined text-[18px]">workspace_premium</span>
              </span>
              Thành tựu học tập
              <span className="material-symbols-outlined ml-auto text-[18px] text-outline" aria-hidden="true">arrow_forward</span>
            </Link>
            <div className="my-1.5 h-px bg-outline-variant" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setProfileMenu(null);
                onLogout();
              }}
              className="flex min-h-[44px] w-full items-center gap-2.5 rounded-control px-2.5 font-label text-sm font-emphasis text-error transition-colors hover:bg-error-container/50"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control border border-outline-variant bg-surface-container-lowest text-error shadow-card-subtle" aria-hidden="true">
                <span className="material-symbols-outlined text-[18px]">logout</span>
              </span>
              Đăng xuất
            </button>
          </div>
        </div>
      )}

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} returnFocusRef={settingsOpenerRef} />
    </>
  );
}
