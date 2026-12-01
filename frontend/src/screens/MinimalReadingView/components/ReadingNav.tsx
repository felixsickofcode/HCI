import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { phonicsCurriculum } from '../../../data/lessons/phonicsCurriculum';
import type { ThemePalette } from '../../../context/DisplaySettingsProvider';
import type { AuthUser } from '../../../lib/api';

interface ReadingNavProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  theme: ThemePalette;
  user: AuthUser | null;
  onLogout: () => void;
}

function initialsOf(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return (parts.slice(-2).map((part) => part[0]).join('') || 'K').toUpperCase();
}

interface ProfileMenuPos {
  left: number;
  bottom: number;
}

// Thanh điều hướng trái theo mẫu "LexiEase Trang đọc": 288px mở rộng / 80px thu gọn,
// hiệu ứng pop tương tự AppSidebar (transition-all 300ms), logo chip kiểu trang đa giác quan.
// Nút đăng xuất tích hợp trong ô profile: bấm ô profile mở menu tài khoản.
export function ReadingNav({ collapsed, onToggleCollapsed, theme, user, onLogout }: ReadingNavProps) {
  const [lessonsOpen, setLessonsOpen] = useState(true);
  const [profileMenu, setProfileMenu] = useState<ProfileMenuPos | null>(null);
  const profileRef = useRef<HTMLButtonElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const onPhonics = location.pathname.startsWith('/phonics');

  const navItemClass = `flex min-h-[48px] shrink-0 items-center gap-3 rounded-[14px] px-[14px] font-label text-[15px] font-semibold text-left transition-colors ${
    collapsed ? 'justify-center px-0' : ''
  }`;

  const navItemStyle = (active: boolean) =>
    active
      ? { backgroundColor: theme.accent, color: theme.accentFg }
      : { color: theme.fg };

  function toggleProfileMenu() {
    if (profileMenu) {
      setProfileMenu(null);
      return;
    }
    const rect = profileRef.current?.getBoundingClientRect();
    if (!rect) return;
    setProfileMenu({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 272)),
      bottom: Math.max(8, window.innerHeight - rect.top + 8),
    });
  }

  // Đổi trạng thái thu gọn: đóng menu tài khoản đang mở.
  function handleToggleCollapsed() {
    setProfileMenu(null);
    onToggleCollapsed();
  }

  // Đóng menu khi bấm ra ngoài hoặc nhấn Escape.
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

  const profileAvatar = (size: number, fontSize: number) => (
    <span
      className="flex shrink-0 items-center justify-center rounded-full font-label font-bold"
      style={{
        width: size,
        height: size,
        fontSize,
        backgroundColor: theme.brandBadgeBg,
        color: theme.brandBadgeFg,
      }}
      aria-hidden="true"
    >
      {initialsOf(user?.fullName || user?.email || 'K')}
    </span>
  );

  return (
    <>
      <nav
        aria-label="Điều hướng chính"
        data-collapsed={collapsed}
        className="reader-nav flex shrink-0 flex-col overflow-hidden transition-all duration-300 ease-in-out"
        style={{
          width: collapsed ? 80 : 288,
          backgroundColor: theme.sidebarBg,
          borderRight: `1px solid ${theme.hair}`,
          color: theme.fg,
        }}
      >
        {/* Khi thu gọn: chỉ ☰. Khi mở: ☰ + logo chip + "LexiEase" (logo kiểu trang đa giác quan). */}
        <div
          className={`flex shrink-0 items-center gap-2 pb-3 pt-4 ${
            collapsed ? 'justify-center px-0' : 'pl-3 pr-4'
          }`}
        >
          <button
            type="button"
            onClick={handleToggleCollapsed}
            aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors"
            style={{ color: theme.secondaryText }}
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">menu</span>
          </button>
          {!collapsed && (
            <Link
              to="/"
              aria-label="LexiEase — Trang chủ"
              title="LexiEase — Trang chủ"
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1 py-1 transition-transform active:scale-95"
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm"
                style={{ backgroundColor: theme.brandBadgeBg, color: theme.brandBadgeFg }}
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">auto_stories</span>
              </span>
              <span className="min-w-0">
                <span className="block whitespace-nowrap font-headline text-lg font-bold leading-tight tracking-tight">
                  LexiEase
                </span>
                <span
                  className="block whitespace-nowrap font-label text-[9px] font-semibold uppercase tracking-wider"
                  style={{ color: theme.brandDot }}
                >
                  Hỗ trợ đọc
                </span>
              </span>
            </Link>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-[14px] py-2">
          <NavLink
            to="/reading"
            className={navItemClass}
            style={({ isActive }) => navItemStyle(isActive)}
            title="Hỗ trợ đọc"
          >
            <span className="material-symbols-outlined shrink-0 text-[20px]" aria-hidden="true">menu_book</span>
            {!collapsed && <span className="whitespace-nowrap">Hỗ trợ đọc</span>}
          </NavLink>

          {collapsed ? (
            <NavLink
              to="/phonics"
              className={navItemClass}
              style={({ isActive }) => navItemStyle(isActive || onPhonics)}
              title="Học đa giác quan"
            >
              <span className="material-symbols-outlined shrink-0 text-[20px]" aria-hidden="true">graphic_eq</span>
            </NavLink>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setLessonsOpen((open) => !open)}
                aria-expanded={lessonsOpen}
                className={navItemClass}
                style={navItemStyle(onPhonics)}
              >
                <span className="material-symbols-outlined shrink-0 text-[20px]" aria-hidden="true">graphic_eq</span>
                <span className="flex-1 whitespace-nowrap text-left">Học đa giác quan</span>
                <span className="material-symbols-outlined shrink-0 text-[20px]" aria-hidden="true">
                  {lessonsOpen ? 'expand_less' : 'expand_more'}
                </span>
              </button>
              {lessonsOpen && phonicsCurriculum.map((chapter) => (
                <div key={chapter.id}>
                  <div className="whitespace-nowrap pb-1 pl-[46px] pt-2.5 font-label text-[13px] font-bold" style={{ color: theme.fg }}>
                    {chapter.title}
                  </div>
                  {chapter.lessons.map((lesson) => (
                    <NavLink
                      key={lesson.id}
                      to={`/phonics/${lesson.id}`}
                      className={({ isActive }) =>
                        `flex min-h-[40px] shrink-0 items-center rounded-xl pl-[46px] pr-[14px] font-label text-[14px] text-left transition-colors ${
                          isActive ? 'whitespace-nowrap font-semibold' : ''
                        }`
                      }
                      style={({ isActive }) =>
                        isActive
                          ? { color: theme.activeFg, backgroundColor: theme.activeBg }
                          : { color: theme.secondaryText }
                      }
                    >
                      {lesson.title}
                    </NavLink>
                  ))}
                </div>
              ))}
            </>
          )}

          <NavLink
            to="/vocabulary"
            className={navItemClass}
            style={({ isActive }) => navItemStyle(isActive)}
            title="Thư viện từ khó"
          >
            <span className="material-symbols-outlined shrink-0 text-[20px]" aria-hidden="true">library_books</span>
            {!collapsed && <span className="whitespace-nowrap">Thư viện từ khó</span>}
          </NavLink>
        </div>

        <div
          className={`flex shrink-0 items-center gap-3 py-4 ${
            collapsed ? 'justify-center px-0' : 'px-[18px]'
          }`}
          style={{ backgroundColor: theme.card, borderTop: `1px solid ${theme.hair}` }}
        >
          {user ? (
            collapsed ? (
              <button
                type="button"
                ref={profileRef}
                onClick={toggleProfileMenu}
                aria-haspopup="menu"
                aria-expanded={Boolean(profileMenu)}
                aria-label="Tài khoản"
                title="Tài khoản"
                className="flex h-[42px] w-[42px] items-center justify-center rounded-full transition-colors"
              >
                {profileAvatar(42, 13)}
              </button>
            ) : (
              <button
                type="button"
                ref={profileRef}
                onClick={toggleProfileMenu}
                aria-haspopup="menu"
                aria-expanded={Boolean(profileMenu)}
                title="Tài khoản"
                className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-1 text-left transition-colors"
              >
                {profileAvatar(42, 13)}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-label text-[14px] font-bold">{user.fullName}</span>
                  <span className="block font-label text-[13px]" style={{ color: theme.secondaryText }}>Học viên</span>
                </span>
                <span
                  className="material-symbols-outlined shrink-0 text-[18px] transition-transform"
                  style={{ color: theme.secondaryText }}
                  aria-hidden="true"
                >
                  {profileMenu ? 'expand_more' : 'expand_less'}
                </span>
              </button>
            )
          ) : (
            <NavLink
              to="/login"
              state={{ from: '/reading' }}
              title="Đăng nhập"
              className={`flex min-h-[44px] items-center gap-2 rounded-xl font-label text-[14px] font-semibold transition-colors ${
                collapsed ? 'h-11 w-11 justify-center' : 'flex-1 px-3'
              }`}
              style={{ color: theme.activeFg }}
            >
              <span className="material-symbols-outlined shrink-0 text-[20px]" aria-hidden="true">logout</span>
              {!collapsed && <span className="whitespace-nowrap">Đăng nhập</span>}
            </NavLink>
          )}
        </div>
      </nav>

      {/* Menu tài khoản tích hợp nút đăng xuất, neo lên ô profile. */}
      {profileMenu && user && (
        <div
          ref={profileMenuRef}
          role="menu"
          aria-label="Tài khoản"
          className="fixed z-50 w-64 rounded-2xl p-2 shadow-xl"
          style={{
            left: profileMenu.left,
            bottom: profileMenu.bottom,
            backgroundColor: theme.panelBg,
            border: `1px solid ${theme.border}`,
            color: theme.fg,
          }}
        >
          <div className="flex items-center gap-3 rounded-xl px-2.5 py-2">
            {profileAvatar(36, 12)}
            <span className="min-w-0">
              <span className="block truncate font-label text-[13px] font-bold">{user.fullName}</span>
              <span className="block truncate font-label text-[12px]" style={{ color: theme.secondaryText }}>
                {user.email}
              </span>
            </span>
          </div>
          <div className="my-1 border-t" style={{ borderColor: theme.hair }} />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setProfileMenu(null);
              onLogout();
            }}
            className="reader-profile-item flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 font-label text-[14px] font-semibold transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">logout</span>
            Đăng xuất
          </button>
        </div>
      )}
    </>
  );
}
