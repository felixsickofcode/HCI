import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { mockHeaderNavLinks } from '../../mocks';
import { useAuth, useDocument } from '../../context';
import { getAchievementProgress } from '../../lib/api';
import type { AchievementProgress } from '../../lib/api';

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
  const [learningProgress, setLearningProgress] = useState<AchievementProgress | null>(null);
  const [progressLoadedUserId, setProgressLoadedUserId] = useState<number | null>(null);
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

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    navigate('/');
  };

  return (
    <header
      className={`fixed top-0 w-full z-50 bg-[#FAF7F2]/85 backdrop-blur-xl shadow-ambient-header transition-all duration-300 ${className}`}
    >
      <div className="h-20 max-w-7xl mx-auto px-6 lg:px-12 flex items-center justify-between">
        <div className="flex items-center gap-12">
          {/* Logo */}
          <Link to="/" className="group flex items-center gap-2 select-none">
            <span className="font-headline text-2xl tracking-normal text-on-surface font-semibold group-hover:text-primary transition-colors">
              LexiEase
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
          </Link>

          {/* Nav links */}
          <nav className="hidden md:flex items-center gap-1 select-none">
            {mockHeaderNavLinks.map((link) => {
              const isCurrent =
                link.path === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(link.path);
              return (
                <Link
                  key={link.label}
                  to={link.path}
                  className={`px-4 py-2 transition-all rounded-xl text-sm ${
                    isCurrent
                      ? 'text-on-surface font-semibold bg-surface-container/60'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container/40'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Mobile entry: the desktop navigation is hidden below md. */}
        <Link to="/vocabulary" aria-label="Thư viện từ khó" className="md:hidden rounded-full p-2 text-primary">
          <span className="material-symbols-outlined" aria-hidden>bookmarks</span>
        </Link>
        {/* Right actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {readingDocument && location.pathname !== '/vocabulary' && <Link
            to="/reading"
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-label font-medium rounded-xl text-primary hover:bg-primary/5 transition-all select-none"
          >
            Đọc tiếp
          </Link>}

          {isLoading ? (
            <div className="h-9 w-9 animate-pulse rounded-full bg-surface-container" />
          ) : user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((current) => !current)}
                aria-label="Mở thực đơn tài khoản"
                aria-expanded={menuOpen}
                className="flex items-center gap-2 rounded-full p-1 pr-1.5 transition-colors hover:bg-surface-container/70 sm:pr-2"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary-container text-xs font-label font-semibold text-on-primary shadow-sm">
                  {getInitials(user.fullName, user.email)}
                </span>
                <span className="hidden max-w-[130px] truncate text-sm font-medium text-on-surface sm:block">
                  {user.fullName}
                </span>
                <span className="material-symbols-outlined hidden text-[18px] text-outline sm:block">
                  expand_more
                </span>
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-[min(19rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-surface-container bg-surface-container-lowest p-2 shadow-card-hover">
                  <div className="px-3 py-2.5">
                    <p className="truncate text-sm font-semibold text-on-surface">{user.fullName}</p>
                    <p className="truncate text-xs text-on-surface-variant">{user.email}</p>
                  </div>
                  <div className="mx-2 mb-2 rounded-xl bg-gradient-to-br from-[#f0f4ff] to-[#fff8e8] p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary/70">Kinh nghiệm</p>
                        <p className="mt-0.5 text-2xl font-extrabold leading-none text-primary">{progressLoading ? '…' : `${learningProgress?.xp ?? 0} XP`}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-white/90 px-2.5 py-1 text-xs font-extrabold text-amber-800 shadow-sm">
                        <span className="material-symbols-outlined text-[15px]">stars</span>
                        LVL {learningProgress?.level ?? 0}
                      </span>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/90">
                      <div className="h-full rounded-full bg-gradient-to-r from-primary to-[#7296ef] transition-all" style={{ width: `${learningProgress?.levelProgressPercent ?? 0}%` }} />
                    </div>
                    <p className="mt-1.5 text-[10px] font-medium text-on-surface-variant">
                      {progressLoading ? 'Đang tải tiến độ…' : learningProgress?.level === 10 ? 'Bạn đã đạt cấp tối đa' : learningProgress?.level ? `${learningProgress.xpToNextLevel} XP nữa để lên LVL ${learningProgress.level + 1}` : `${learningProgress?.xpToNextLevel ?? 25} XP để đạt LVL 1`}
                    </p>
                  </div>
                  <div className="my-1 h-px bg-surface-container" />
                  <Link to="/achievement" onClick={() => setMenuOpen(false)} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-primary/5">
                    <span className="material-symbols-outlined text-[18px]">workspace_premium</span>
                    Thành tựu học tập
                    <span className="material-symbols-outlined ml-auto text-[17px]">arrow_forward</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-error transition-colors hover:bg-error-container/40"
                  >
                    <span className="material-symbols-outlined text-[18px]">logout</span>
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
                className="hidden sm:inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-label font-medium text-on-surface-variant transition-colors hover:bg-surface-container/60 hover:text-on-surface"
              >
                Đăng nhập
              </Link>
              <Link
                to="/login"
                state={{ from: location.pathname }}
                aria-label="Đăng nhập"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container/60 hover:text-on-surface sm:hidden"
              >
                <span className="material-symbols-outlined text-[20px]">person</span>
              </Link>
              <Link
                to="/register"
                state={{ from: location.pathname }}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-primary to-primary-container px-4 py-2 text-xs font-label font-medium text-on-primary shadow-sm transition-all hover:shadow-md active:scale-[0.98] sm:px-5 sm:text-sm"
              >
                <span className="material-symbols-outlined text-[17px] sm:hidden">person_add</span>
                <span>Đăng ký</span>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
