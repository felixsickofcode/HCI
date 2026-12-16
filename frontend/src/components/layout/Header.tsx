import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { mockHeaderNavLinks } from '../../mocks';
import { useAuth, useDocument } from '../../context';
import { Button } from '../common';
import { SettingsDialog } from '../settings';
import { AccountMenuHeader } from './AccountMenuHeader';
import { useAccountRank } from './account-rank';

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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const mobileNavButtonRef = useRef<HTMLButtonElement>(null);
  const { progress: accountProgress, loading: accountProgressLoading } = useAccountRank(user?.id, menuOpen);
  const [navDots, setNavDots] = useState<{ vocabulary: boolean; achievement: boolean }>({ vocabulary: false, achievement: false });
  const [pulseDots, setPulseDots] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const mobileNavRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        accountButtonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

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

  useEffect(() => {
    if (!mobileNavOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (mobileNavRef.current && !mobileNavRef.current.contains(event.target as Node)) {
        setMobileNavOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileNavOpen(false);
        mobileNavButtonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileNavOpen]);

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

        {/* Mobile entry: compact menu below md so all 4 primary routes are reachable. */}
        <div className="relative md:hidden" ref={mobileNavRef}>
          <Button
            type="button"
            variant="ghost"
            ref={mobileNavButtonRef}
            onClick={() => {
              setMenuOpen(false);
              setMobileNavOpen((current) => !current);
            }}
            aria-label="Mở menu điều hướng"
            aria-expanded={mobileNavOpen}
            aria-controls="header-mobile-nav"
            className="relative h-11 w-11 shrink-0 !p-0"
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              {mobileNavOpen ? 'close' : 'menu'}
            </span>
            {(navDots.vocabulary || navDots.achievement) && (
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-error" aria-label="Có cập nhật mới" />
            )}
          </Button>
          {mobileNavOpen && (
            <nav
              id="header-mobile-nav"
              aria-label="Điều hướng di động"
              className="fixed inset-x-3 top-[76px] z-50 rounded-card border border-outline-variant bg-surface-container-lowest p-2 shadow-ui-float"
            >
              <ul className="flex flex-col gap-1">
                {mockHeaderNavLinks.map((link) => {
                  const isCurrent = isCurrentPath(link.path);
                  const showDot =
                    (link.path === '/vocabulary' && navDots.vocabulary) ||
                    (link.path === '/achievement' && navDots.achievement);
                  return (
                    <li key={link.path}>
                      <Link
                        to={link.path}
                        aria-current={isCurrent ? 'page' : undefined}
                        onClick={() => {
                          setMobileNavOpen(false);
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
                        className={`flex min-h-[44px] items-center justify-between gap-2 rounded-control px-3 text-[15px] font-label font-emphasis transition-colors ${
                          isCurrent
                            ? 'bg-surface-container-high text-on-surface'
                            : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface dark:hover:bg-white/[0.08]'
                        }`}
                      >
                        <span>{link.label}</span>
                        {showDot && <span className="h-2 w-2 rounded-full bg-error" aria-label="Có cập nhật mới" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
        </div>
        {/* Right actions */}
        <div className="flex items-center gap-2">
          {readingDocument && location.pathname !== '/vocabulary' && (
            <Link
              to="/reading/document"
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
                onClick={() => {
                  setMobileNavOpen(false);
                  setMenuOpen((current) => !current);
                }}
                aria-label="Mở thực đơn tài khoản"
                aria-expanded={menuOpen}
                className="flex h-11 items-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest pl-1 pr-1.5 shadow-card-subtle transition-all hover:border-outline/40 hover:bg-surface-container-low hover:shadow-ui-hover dark:hover:bg-white/[0.08] sm:pr-3"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-label font-strong text-on-primary shadow-card-subtle">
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
                <div className="absolute right-0 mt-2 w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest p-3 shadow-ui-float">
                  <AccountMenuHeader user={user} progress={accountProgress} loading={accountProgressLoading} expanded />
                  <div className="mt-3 flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setSettingsOpen(true);
                      }}
                      className="flex min-h-[48px] w-full items-center gap-3 rounded-control px-3 py-2 text-[15px] font-emphasis text-on-surface transition-colors hover:bg-surface-container-low dark:hover:bg-white/[0.08]"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control border border-outline-variant bg-surface-container-lowest text-on-surface-variant shadow-card-subtle" aria-hidden="true">
                        <span className="material-symbols-outlined text-[18px]">settings</span>
                      </span>
                      Cài đặt
                    </button>
                    <Link
                      to="/achievement"
                      onClick={() => setMenuOpen(false)}
                      className="flex min-h-[48px] w-full items-center gap-3 rounded-control px-3 py-2 text-[15px] font-emphasis text-on-surface transition-colors hover:bg-surface-container-low dark:hover:bg-white/[0.08]"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control border border-outline-variant bg-surface-container-lowest text-primary shadow-card-subtle" aria-hidden="true">
                        <span className="material-symbols-outlined text-[18px]">workspace_premium</span>
                      </span>
                      Thành tựu học tập
                      <span className="material-symbols-outlined ml-auto text-[18px] text-outline" aria-hidden="true">arrow_forward</span>
                    </Link>
                    <div className="my-2 h-px bg-outline-variant" />
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex min-h-[48px] w-full items-center gap-3 rounded-control px-3 py-2 text-[15px] font-emphasis text-error transition-colors hover:bg-error-container/50"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control border border-outline-variant bg-surface-container-lowest text-error shadow-card-subtle" aria-hidden="true">
                        <span className="material-symbols-outlined text-[18px]">logout</span>
                      </span>
                      Đăng xuất
                    </button>
                  </div>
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
