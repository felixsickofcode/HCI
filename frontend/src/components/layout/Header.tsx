import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { mockHeaderNavLinks } from '../../mocks';
import { useAuth, useDocument } from '../../context';
import { getAchievementProgress } from '../../lib/api';
import type { AchievementProgress } from '../../lib/api';
import { Button } from '../common';
import { SettingsDialog } from '../settings';

export interface HeaderProps {
  className?: string;
}

const getInitials = (fullName: string, email: string) => {
  const initials = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return initials || email.charAt(0).toUpperCase() || 'U';
};

export const Header: React.FC<HeaderProps> = ({ className = '' }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isLoading, logout } = useAuth();
  const { document: readingDocument } = useDocument();
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const [learningProgress, setLearningProgress] = useState<AchievementProgress | null>(null);
  const [progressLoadedUserId, setProgressLoadedUserId] = useState<number | null>(null);
  const [navDots, setNavDots] = useState<{ vocabulary: boolean; achievement: boolean }>({ vocabulary: false, achievement: false });
  const [pulseDots, setPulseDots] = useState(false);
  const userId = user?.id;
  const progressLoading = Boolean(menuOpen && user && progressLoadedUserId !== user.id);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen || !userId) return;
    let active = true;
    getAchievementProgress()
      .then((progress) => { if (active) setLearningProgress(progress); })
      .catch(() => { if (active) setLearningProgress(null); })
      .finally(() => { if (active) setProgressLoadedUserId(userId); });
    return () => { active = false; };
  }, [menuOpen, userId]);

  useEffect(() => {
    const syncDots = () => {
      try {
        if (location.pathname === '/vocabulary') localStorage.removeItem('lexiease:nav-dot:vocabulary');
        if (location.pathname === '/achievement') localStorage.removeItem('lexiease:nav-dot:achievement');
        setNavDots({
          vocabulary: localStorage.getItem('lexiease:nav-dot:vocabulary') === '1',
          achievement: localStorage.getItem('lexiease:nav-dot:achievement') === '1',
        });
      } catch {
        setNavDots({ vocabulary: false, achievement: false });
      }
    };
    syncDots();
    window.addEventListener('lexiease:nav-badges-changed', syncDots);
    return () => window.removeEventListener('lexiease:nav-badges-changed', syncDots);
  }, [location.pathname]);

  useEffect(() => {
    if (!navDots.vocabulary && !navDots.achievement) return;
    const startTimer = window.setTimeout(() => setPulseDots(true), 0);
    const stopTimer = window.setTimeout(() => setPulseDots(false), 2500);
    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(stopTimer);
    };
  }, [navDots.vocabulary, navDots.achievement]);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    navigate('/');
  };

  const isCurrentPath = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    // Kiểu Linear: nền ngà trong mờ + làm mờ phía sau, chỉ một đường viền 1px phía dưới, không bóng.
    <header
      className={`fixed top-0 w-full z-50 bg-background/80 backdrop-blur-[20px] border-b border-outline-variant ${className}`}
    >
      <div className="h-[72px] max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          {/* Logo */}
          <Link
            to="/"
            className="group flex h-11 items-center gap-2 rounded-full px-1 select-none"
          >
            <span className="font-label text-xl tracking-display text-on-surface font-strong transition-colors group-hover:text-primary">
              LexiEase
            </span>
          </Link>

          {/* Nav links (desktop) */}
          <nav aria-label="Điều hướng chính" className="hidden md:block select-none">
            <ul className="flex items-center gap-1">
              {mockHeaderNavLinks.map((link) => {
                const isCurrent = isCurrentPath(link.path);
                const showDot = (link.path === '/vocabulary' && navDots.vocabulary) || (link.path === '/achievement' && navDots.achievement);
                return (
                  <li key={link.path}>
                    <Link
                      to={link.path}
                      aria-current={isCurrent ? 'page' : undefined}
                      onClick={() => {
                        if (link.path === '/vocabulary' || link.path === '/achievement') {
                          const key = link.path === '/vocabulary' ? 'lexiease:nav-dot:vocabulary' : 'lexiease:nav-dot:achievement';
                          try {
                            localStorage.removeItem(key);
                            window.dispatchEvent(new Event('lexiease:nav-badges-changed'));
                          } catch {
                            // ignore storage errors
                          }
                        }
                      }}
                      className={`inline-flex h-11 items-center gap-2 rounded-full px-3.5 text-[15px] font-label font-emphasis transition-all ${
                        isCurrent
                          ? 'text-on-surface bg-surface-container-high'
                          : showDot && pulseDots
                            ? 'bg-error-container/35 text-on-surface ring-1 ring-error/30'
                            : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low dark:hover:bg-white/[0.08]'
                      }`}
                    >
                      <span>{link.label}</span>
                      {showDot && (
                        <span className="relative flex h-2 w-2" aria-label="Có cập nhật mới">
                          {pulseDots && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-error opacity-75 motion-reduce:animate-none" />}
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-error" />
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        {/* Mobile entry: the desktop navigation is hidden below md. */}
        <Link
          to="/vocabulary"
          aria-label="Từ khó"
          className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-full text-primary transition-colors hover:bg-surface-container-low dark:hover:bg-white/[0.08]"
        >
          <span className="material-symbols-outlined" aria-hidden>bookmarks</span>
        </Link>
        {/* Right actions */}
        <div className="flex items-center gap-2">
          {readingDocument && location.pathname !== '/vocabulary' && (
            <Link
              to="/reading"
              className="hidden sm:inline-flex h-11 items-center justify-center rounded-full px-4 text-[15px] font-label font-emphasis text-primary transition-colors hover:bg-primary-fixed/50 select-none"
            >
              Đọc tiếp
            </Link>
          )}
          {/* Khách không có menu tài khoản nên có nút Cài đặt riêng; đã đăng nhập thì mở từ menu tài khoản. */}
          {!isLoading && !user && (
            <Button
              ref={settingsButtonRef}
              variant="ghost"
              onClick={() => setSettingsOpen(true)}
              aria-label="Cài đặt"
              title="Cài đặt"
              aria-haspopup="dialog"
              className="h-11 w-11 shrink-0 !p-0"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">settings</span>
            </Button>
          )}
          {isLoading ? (
            <div className="h-10 w-10 animate-pulse rounded-full bg-surface-container" />
          ) : user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                ref={accountButtonRef}
                onClick={() => setMenuOpen((current) => !current)}
                aria-label="Mở thực đơn tài khoản"
                aria-expanded={menuOpen}
                className="flex h-11 items-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest pl-1 pr-1.5 transition-colors hover:border-outline/40 hover:bg-surface-container-low dark:hover:bg-white/[0.08] sm:pr-3"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-label font-strong text-on-primary">
                  {getInitials(user.fullName, user.email)}
                </span>
                <span className="hidden max-w-[130px] truncate text-[15px] font-label font-emphasis text-on-surface sm:block">
                  {user.fullName}
                </span>
                <span className="material-symbols-outlined hidden text-[18px] text-outline sm:block" aria-hidden="true">
                  expand_more
                </span>
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-[min(19rem,calc(100vw-1.5rem))] overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest p-2 shadow-ui-float">
                  <div className="px-3 py-2.5">
                    <p className="truncate text-sm font-strong text-on-surface">{user.fullName}</p>
                    <p className="truncate text-sm text-on-surface-variant">{user.email}</p>
                  </div>
                  <div className="mx-1 mb-2 rounded-control border border-outline-variant bg-surface-container-low p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-emphasis uppercase tracking-wider text-on-surface-variant">Kinh nghiệm</p>
                        <p className="mt-1 text-2xl font-strong leading-none tracking-display text-primary">{progressLoading ? '…' : `${learningProgress?.xp ?? 0} XP`}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full border border-tertiary-fixed-dim bg-tertiary-fixed px-2.5 py-1 text-sm font-strong text-on-tertiary-fixed-variant">
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">stars</span>
                        LVL {learningProgress?.level ?? 0}
                      </span>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-container-highest">
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${learningProgress?.levelProgressPercent ?? 0}%` }} />
                    </div>
                    <p className="mt-1.5 text-sm font-emphasis text-on-surface-variant">
                      {progressLoading ? 'Đang tải tiến độ…' : learningProgress?.level === 10 ? 'Bạn đã đạt cấp tối đa' : learningProgress?.level ? `${learningProgress.xpToNextLevel} XP nữa để lên LVL ${learningProgress.level + 1}` : `${learningProgress?.xpToNextLevel ?? 25} XP để đạt LVL 1`}
                    </p>
                  </div>
                  <div className="my-1 h-px bg-outline-variant" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setSettingsOpen(true);
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2.5 rounded-control px-3 text-sm font-emphasis text-on-surface transition-colors hover:bg-surface-container-low dark:hover:bg-white/[0.08]"
                  >
                    <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">settings</span>
                    Cài đặt
                  </button>
                  <Link to="/achievement" onClick={() => setMenuOpen(false)} className="flex min-h-[44px] w-full items-center gap-2.5 rounded-control px-3 text-sm font-emphasis text-on-surface transition-colors hover:bg-surface-container-low dark:hover:bg-white/[0.08]">
                    <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">workspace_premium</span>
                    Thành tựu học tập
                    <span className="material-symbols-outlined ml-auto text-[17px] text-outline" aria-hidden="true">arrow_forward</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-[44px] w-full items-center gap-2.5 rounded-control px-3 text-sm font-emphasis text-error transition-colors hover:bg-error-container/50"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">logout</span>
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link
                to="/login"
                state={{ from: location.pathname }}
                className="hidden sm:inline-flex h-11 items-center justify-center rounded-full px-4 text-[15px] font-label font-emphasis text-on-surface-variant transition-colors hover:bg-surface-container-low dark:hover:bg-white/[0.08] hover:text-on-surface"
              >
                Đăng nhập
              </Link>
              <Link
                to="/login"
                state={{ from: location.pathname }}
                aria-label="Đăng nhập"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-low dark:hover:bg-white/[0.08] hover:text-on-surface sm:hidden"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">person</span>
              </Link>
              <Link
                to="/register"
                state={{ from: location.pathname }}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-4 text-[15px] font-label font-emphasis text-on-primary transition-colors hover:border-primary-container hover:bg-primary-container active:scale-[0.98] sm:px-5"
              >
                Đăng ký
              </Link>
            </>
          )}

        </div>
      </div>

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} returnFocusRef={user ? accountButtonRef : settingsButtonRef} />
    </header>
  );
};
