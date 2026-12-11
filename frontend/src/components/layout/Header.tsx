import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { mockHeaderNavLinks } from '../../mocks';
import { useAuth, useDocument } from '../../context';
import { getAchievementProgress } from '../../lib/api';
import type { AchievementProgress } from '../../lib/api';
import { RANK_TIERS } from '../../data/achievements';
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
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const [learningProgress, setLearningProgress] = useState<AchievementProgress | null>(null);
  const [progressLoadedUserId, setProgressLoadedUserId] = useState<number | null>(null);
  const [navDots, setNavDots] = useState<{ vocabulary: boolean; achievement: boolean }>({ vocabulary: false, achievement: false });
  const [pulseDots, setPulseDots] = useState(false);
  const userId = user?.id;
  const progressLoading = Boolean((menuOpen || profileModalOpen) && user && progressLoadedUserId !== user.id);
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
    if (!profileModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [profileModalOpen]);

  useEffect(() => {
    if ((!menuOpen && !profileModalOpen) || !userId) return;
    let active = true;
    getAchievementProgress()
      .then((progress) => { if (active) setLearningProgress(progress); })
      .catch(() => { if (active) setLearningProgress(null); })
      .finally(() => { if (active) setProgressLoadedUserId(userId); });
    return () => { active = false; };
  }, [menuOpen, profileModalOpen, userId]);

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
                <div className="absolute right-0 mt-2 w-[min(17.5rem,calc(100vw-1.5rem))] overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest p-2 shadow-ui-float">
                  <div className="px-3 py-2.5">
                    <p className="truncate text-base font-strong text-on-surface">{user.fullName}</p>
                    <p className="truncate text-sm text-on-surface-variant">{user.email}</p>
                  </div>
                  <div className="my-1 h-px bg-outline-variant" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setProfileModalOpen(true);
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2.5 rounded-control px-3 text-sm font-emphasis text-on-surface transition-colors hover:bg-surface-container-low dark:hover:bg-white/[0.08]"
                  >
                    <span className="material-symbols-outlined text-[18px] text-tertiary" aria-hidden="true">badge</span>
                    Thông tin &amp; Danh hiệu
                    <span className="material-symbols-outlined ml-auto text-[17px] text-outline" aria-hidden="true">open_in_new</span>
                  </button>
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

      {profileModalOpen && user && typeof document !== 'undefined' && createPortal((() => {
        const currentLevel = learningProgress?.level ?? 0;
        const maxLevel = learningProgress?.maxLevel ?? 20;
        const levelPercent = Math.min(100, Math.round((currentLevel / maxLevel) * 100));
        const currentTier =
          RANK_TIERS.find((tier) => currentLevel >= tier.minLevel && currentLevel <= tier.maxLevel) ?? RANK_TIERS[0];
        const nextTier = RANK_TIERS.find((tier) => tier.minLevel > currentLevel);
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Thông tin tài khoản và lộ trình danh hiệu"
            className="fixed inset-0 z-[130] flex items-center justify-center bg-on-surface/60 p-4 backdrop-blur-sm"
            onClick={() => setProfileModalOpen(false)}
          >
            <div
              className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-panel border-2 border-outline-variant bg-surface-container-lowest p-6 sm:p-8 shadow-ui-float animate-[badge-card-enter_0.35s_cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-base font-label font-strong text-on-primary">
                    {getInitials(user.fullName, user.email)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-label text-sm font-strong text-tertiary">Hồ sơ học tập</p>
                    <h2 className="truncate font-display text-2xl font-strong text-on-surface">{user.fullName}</h2>
                    <p className="truncate text-sm text-on-surface-variant">{user.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Đóng hộp thông tin"
                  onClick={() => setProfileModalOpen(false)}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-secondary transition-colors hover:bg-surface-container hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">close</span>
                </button>
              </div>

              <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
                <section className="flex flex-col justify-between gap-5 rounded-panel border border-outline-variant bg-surface-container-low/70 p-6">
                  <div className="flex flex-col items-center gap-6 sm:flex-row">
                    <div className="flex flex-col items-center gap-2 shrink-0">
                      <div
                        className="grid h-28 w-28 place-items-center rounded-full p-1.5"
                        style={{
                          background: `conic-gradient(rgb(var(--c-primary)) ${levelPercent * 3.6}deg, rgb(var(--c-surface-container-high)) 0deg)`,
                        }}
                        role="img"
                        aria-label={`Cấp độ ${currentLevel} trên ${maxLevel}`}
                      >
                        <div className="grid h-full w-full place-items-center rounded-full bg-surface-container-lowest text-primary">
                          <span className="material-symbols-outlined text-[42px] [font-variation-settings:'FILL'_1]" aria-hidden="true">
                            {currentTier.icon}
                          </span>
                        </div>
                      </div>
                      <span className="rounded-full bg-primary px-3 py-0.5 text-sm font-strong text-on-primary">
                        LVL {currentLevel} / {maxLevel}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 text-center sm:text-left">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-tertiary-fixed px-3 py-0.5 text-sm font-strong text-on-tertiary-fixed">
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">military_tech</span>
                        Danh hiệu hiện tại
                      </span>
                      <h3 className="mt-2 font-display text-2xl sm:text-3xl font-strong text-on-surface">
                        {progressLoading ? 'Đang tải…' : (learningProgress?.rankTitle ?? currentTier.title)}
                      </h3>
                      <p className="mt-2 text-sm text-on-surface-variant">
                        {nextTier
                          ? `Còn ${nextTier.minLevel - currentLevel} cấp nữa để mở khóa danh hiệu “${nextTier.title}” (LVL ${nextTier.minLevel}).`
                          : 'Bạn đã chinh phục danh hiệu cao nhất của LexiEase!'}
                      </p>
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-sm text-on-surface-variant">
                          <span>Tiến độ lên cấp kế tiếp</span>
                          <span className="font-strong text-primary">{learningProgress?.levelProgressPercent ?? 0}%</span>
                        </div>
                        <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-surface-container-highest">
                          <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${learningProgress?.levelProgressPercent ?? 0}%` }} />
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                <div className="grid gap-3.5 sm:grid-cols-3 lg:grid-cols-1">
                  <article className="flex items-center gap-4 rounded-card border border-tertiary-fixed-dim bg-tertiary-fixed/30 p-4">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-tertiary-fixed text-on-tertiary-fixed">
                      <span className="material-symbols-outlined text-2xl [font-variation-settings:'FILL'_1]" aria-hidden="true">local_fire_department</span>
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm text-on-surface-variant">Chuỗi đăng nhập</p>
                      <p className="text-xl font-strong text-on-surface">
                        {progressLoading ? '…' : `${learningProgress?.streakDays ?? 0} ngày liên tiếp`}
                      </p>
                    </div>
                  </article>

                  <article className="flex items-center gap-4 rounded-card border border-primary-fixed-dim bg-primary-fixed/30 p-4">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary-fixed text-on-primary-fixed">
                      <span className="material-symbols-outlined text-2xl [font-variation-settings:'FILL'_1]" aria-hidden="true">calendar_month</span>
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm text-on-surface-variant">Ngày tham gia</p>
                      <p className="text-xl font-strong text-on-surface">
                        {user.createdAt ? new Date(user.createdAt).toLocaleDateString('vi-VN') : '—'}
                      </p>
                    </div>
                  </article>

                  <article className="flex items-center gap-4 rounded-card border border-outline-variant bg-surface-container-low p-4">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary text-on-primary">
                      <span className="material-symbols-outlined text-2xl [font-variation-settings:'FILL'_1]" aria-hidden="true">bolt</span>
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm text-on-surface-variant">Kinh nghiệm &amp; Huy hiệu</p>
                      <p className="text-xl font-strong text-primary">
                        {progressLoading ? '…' : `${learningProgress?.xp ?? 0} XP`}
                        <span className="ml-2 text-sm font-normal text-on-surface-variant">
                          ({learningProgress?.achievements.length ?? 0} huy hiệu)
                        </span>
                      </p>
                    </div>
                  </article>
                </div>
              </div>

              <div className="mt-6 rounded-panel border border-outline-variant bg-surface-container-low/50 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-strong text-on-surface">Lộ trình 9 mốc Danh hiệu</h3>
                  <span className="text-sm font-strong text-primary">
                    {levelPercent}% hành trình (LVL {currentLevel}/{maxLevel})
                  </span>
                </div>
                <div
                  className="mt-3 h-3 w-full overflow-hidden rounded-full bg-surface-container-highest"
                  role="progressbar"
                  aria-label="Tiến trình cấp độ danh hiệu"
                  aria-valuemin={0}
                  aria-valuemax={maxLevel}
                  aria-valuenow={currentLevel}
                >
                  <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${levelPercent}%` }} />
                </div>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {RANK_TIERS.map((tier) => {
                    const isCurrent = currentLevel >= tier.minLevel && currentLevel <= tier.maxLevel;
                    const isUnlocked = currentLevel > tier.maxLevel;
                    const levelLabel = tier.minLevel === tier.maxLevel ? `LVL ${tier.minLevel}` : `LVL ${tier.minLevel}–${tier.maxLevel}`;
                    return (
                      <div
                        key={tier.title}
                        className={`flex items-center justify-between gap-3 rounded-card border p-3.5 transition-colors ${
                          isCurrent
                            ? 'border-2 border-primary bg-primary-fixed/40'
                            : isUnlocked
                              ? 'border-tertiary-fixed-dim bg-tertiary-fixed/25'
                              : 'border-outline-variant bg-surface-container-lowest opacity-75'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${
                              isCurrent
                                ? 'bg-primary text-on-primary'
                                : isUnlocked
                                  ? 'bg-tertiary-fixed text-on-tertiary-fixed'
                                  : 'bg-surface-container-high text-on-surface-variant'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{tier.icon}</span>
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-label text-sm font-strong text-on-surface">{tier.title}</p>
                            <p className="text-sm text-on-surface-variant">{levelLabel}</p>
                          </div>
                        </div>
                        {isCurrent ? (
                          <span className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-sm font-strong text-on-primary">Hiện tại</span>
                        ) : isUnlocked ? (
                          <span className="material-symbols-outlined text-[20px] text-tertiary" aria-label="Đã đạt">check_circle</span>
                        ) : (
                          <span className="material-symbols-outlined text-[18px] text-outline" aria-label="Chưa đạt">lock</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
                <Link
                  to="/achievement"
                  onClick={() => setProfileModalOpen(false)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest px-5 font-label text-sm font-strong text-on-surface transition-colors hover:bg-surface-container-low"
                >
                  <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">workspace_premium</span>
                  Mở trang Thành tựu
                </Link>
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-6 font-label text-sm font-strong text-on-primary transition-colors hover:bg-primary-container"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        );
      })(), document.body)}

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} returnFocusRef={user ? accountButtonRef : settingsButtonRef} />
    </header>
  );
};
