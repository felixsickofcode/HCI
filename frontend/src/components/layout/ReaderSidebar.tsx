import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { THEMES, type ThemePalette } from '../../context/DisplaySettingsProvider';
import type { ThemeName } from '../../lib/api';
import '../../screens/MinimalReadingView/reader-layout.css';

const READER_SIDEBAR_ITEMS = [
  { to: '/', icon: 'M2 11 12 3l10 8 M5 9v12h14V9', label: 'Trang chủ' },
  { to: '/reading', icon: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14', label: 'Đọc tài liệu' },
  { to: '/vocabulary', icon: 'M6 3h14v14H6z M3 7v14h13 M9 7h8 M9 11h5', label: 'Từ khó' },
] as const;

export function ReaderSidebarIcon({ path }: { path: string }) {
  return (
    <svg
      aria-hidden="true"
      width="21"
      height="21"
      viewBox="0 0 24 24"
      className="shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

export interface ReaderSidebarProps {
  theme: ThemePalette;
  activeThemeKey: ThemeName;
  onSelectTheme: (theme: ThemeName) => void;
  showSettingsButton?: boolean;
  settingsOpen?: boolean;
  settingsControlsId?: string;
  onToggleSettings?: () => void;
  settingsTriggerRef?: React.RefObject<HTMLButtonElement | null>;
  inert?: boolean;
  creamSwatchBg?: string;
}

export const ReaderSidebar: React.FC<ReaderSidebarProps> = ({
  theme,
  activeThemeKey,
  onSelectTheme,
  showSettingsButton = true,
  settingsOpen = false,
  settingsControlsId = 'reader-display-settings',
  onToggleSettings,
  settingsTriggerRef,
  inert = false,
  creamSwatchBg,
}) => {
  return (
    <aside
      data-settings-open={settingsOpen}
      inert={inert || undefined}
      className="reader-sidebar flex flex-col h-screen shrink-0 px-2 py-6 font-body text-base"
    >
      <div className="px-1">
        <Link to="/" aria-label="LexiEase – Trang chủ" className="reader-brand mb-6 flex items-center gap-2 px-2">
          <span className="reader-brand-long font-headline text-[25px] font-semibold">LexiEase</span>
          <span
            className="reader-brand-dot-long h-2 w-2 rounded-full"
            style={{ backgroundColor: theme.brandDot }}
            aria-hidden="true"
          />
          <span className="reader-brand-badge font-headline" aria-hidden="true">
            L
            <span className="reader-brand-badge-dot" />
          </span>
        </Link>
      </div>

      <nav className="flex flex-col gap-1 font-label text-sm" aria-label="Điều hướng chính">
        {READER_SIDEBAR_ITEMS.map(({ to, icon, label }) => (
          <NavLink key={to} to={to} end aria-label={label} className="reader-nav-item">
            {({ isActive }) => (
              <>
                <ReaderSidebarIcon path={icon} />
                <span className="reader-nav-text">{label}</span>
                {isActive && <span className="reader-active-dot ml-auto h-1.5 w-1.5 rounded-full bg-current" />}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {showSettingsButton && onToggleSettings && (
        <div
          className="mt-3 pt-3 font-label text-sm"
          style={{ borderTop: `1px solid ${theme.border}` }}
        >
          <button
            ref={settingsTriggerRef}
            type="button"
            className="reader-nav-item"
            aria-label="Cài đặt hiển thị"
            aria-expanded={settingsOpen}
            aria-controls={settingsOpen ? settingsControlsId : undefined}
            onClick={onToggleSettings}
          >
            <ReaderSidebarIcon path="M3 7h7m4 0h7M3 17h13m4 0h1M10 4v6m6 4v6" />
            <span className="reader-nav-text">Cài đặt hiển thị</span>
          </button>
        </div>
      )}

      <div className="reader-decoration flex-1 min-h-0 flex flex-col gap-3 px-2 pt-4 overflow-hidden">
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-2 px-1 text-center select-none pointer-events-none overflow-hidden">
          <svg
            aria-hidden="true"
            viewBox="0 0 180 156"
            fill="none"
            className="w-full max-w-[158px] max-h-[clamp(96px,20vh,148px)] shrink"
          >
            <path
              d="M40 94C28 64 52 28 94 26C136 24 158 58 148 96C138 134 54 128 40 94Z"
              fill={theme.surfaceBg}
              opacity="0.95"
            />
            <path
              d="M38 106C58 98 76 100 90 112C104 100 122 98 142 106V54C122 46 104 48 90 60C76 48 58 46 38 54V106Z"
              stroke={theme.fg}
              strokeWidth="2"
              strokeLinejoin="round"
              opacity="0.82"
            />
            <path d="M90 60V112" stroke={theme.fg} strokeWidth="1.8" opacity="0.65" />
            <path
              d="M48 68C60 64 72 66 80 71M48 80C60 76 72 78 80 83M48 92C58 89 68 90 76 94"
              stroke={theme.secondaryText}
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.55"
            />
            <path
              d="M100 71C108 66 120 64 132 68M100 83C108 78 120 76 132 80"
              stroke={theme.secondaryText}
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.55"
            />
            <path d="M116 49V76L121 71L126 76V50" fill={theme.brandDot} opacity="0.92" />
            <path
              d="M90 124C90 112 96 100 110 92"
              stroke={theme.accent}
              strokeWidth="1.8"
              strokeLinecap="round"
              opacity="0.8"
            />
            <path
              d="M102 97C108 87 120 84 127 89C120 96 111 100 102 97Z"
              fill={theme.accentSoft}
              stroke={theme.accent}
              strokeWidth="1.4"
            />
            <path
              d="M95 109C84 103 77 107 75 114C84 117 91 115 95 109Z"
              fill={theme.brandDot}
              opacity="0.4"
            />
            <circle cx="52" cy="36" r="2.5" fill={theme.brandDot} />
            <circle cx="136" cy="38" r="2" fill={theme.accent} opacity="0.65" />
          </svg>
          <p
            className="text-[12.5px] font-label font-medium leading-[1.6]"
            style={{ color: theme.secondaryText }}
          >
            Đọc chậm rãi,
            <br />
            tự tin hơn mỗi ngày
          </p>
          <svg viewBox="0 0 70 10" className="w-14 h-2.5 shrink-0 opacity-65" fill="none" aria-hidden="true">
            <path
              d="M2 5 Q10 1 18 5 T34 5 T50 5 T68 5"
              stroke={theme.brandDot}
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <div
          className="mt-auto shrink-0 rounded-2xl p-3 font-label"
          style={{ backgroundColor: theme.controlBg, border: `1px solid ${theme.border}` }}
        >
          <div className="flex items-center justify-between text-[11px] font-semibold mb-2.5" style={{ color: theme.secondaryText }}>
            <span>Nền dịu mắt</span>
            <span style={{ color: theme.fg }}>{theme.shortLabel}</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Đổi nhanh màu nền đọc">
            {(Object.keys(THEMES) as ThemeName[]).map((k) => {
              const active = activeThemeKey === k;
              const swatchBg = k === 'cream' && creamSwatchBg ? creamSwatchBg : THEMES[k].bg;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => onSelectTheme(k)}
                  aria-pressed={active}
                  aria-label={`Đổi nền ${THEMES[k].label}`}
                  title={THEMES[k].label}
                  className="h-7 rounded-lg flex items-center justify-center text-[11px] font-bold transition-transform active:scale-95"
                  style={{
                    backgroundColor: swatchBg,
                    color: THEMES[k].fg,
                    border: active ? `2px solid ${theme.accent}` : `1px solid ${THEMES[k].borderStrong}`,
                    boxShadow: active ? `0 0 0 2px ${theme.accentSoft}` : undefined,
                  }}
                >
                  Aa
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
