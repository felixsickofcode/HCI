import { Link } from 'react-router-dom';
import type { AuthUser } from '../../lib/api';
import type { ThemePalette } from '../../context/DisplaySettingsProvider';

interface VocabularyHeaderProps {
  total: number;
  user: AuthUser | null;
  ready: boolean;
  hasActiveDocument: boolean;
  theme: ThemePalette;
}

function getInitials(fullName?: string | null, email?: string | null): string {
  const clean = (fullName ?? '').trim();
  if (clean) {
    return clean
      .split(/\s+/)
      .filter(Boolean)
      .slice(-2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  }
  return email?.charAt(0).toUpperCase() || 'U';
}

export function VocabularyHeader({ total, user, ready, hasActiveDocument, theme }: VocabularyHeaderProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p
          className="inline-flex items-center gap-2 font-label text-[11px] font-semibold uppercase tracking-[0.2em]"
          style={{ color: theme.badgeText }}
        >
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: theme.brandDot }}
          />
          <span>Từ điển cá nhân</span>
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-headline text-3xl sm:text-4xl font-semibold tracking-tight" style={{ color: theme.fg }}>
            Từ khó
          </h1>
          {total > 0 && (
            <span
              className="rounded-full px-3 py-1 font-label text-xs font-semibold"
              style={{ backgroundColor: theme.accentSoft, color: theme.activeFg }}
            >
              {total} từ
            </span>
          )}
        </div>

        <p className="mt-2 max-w-xl text-sm leading-relaxed" style={{ color: theme.secondaryText }}>
          Lưu lại những từ mới cùng câu ngữ cảnh để nghe lại và ôn tập mỗi ngày.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 font-label">
        {!ready ? (
          <span
            className="rounded-full px-3.5 py-2 text-xs font-medium"
            style={{ backgroundColor: theme.panelBg, border: `1px solid ${theme.border}`, color: theme.secondaryText }}
          >
            Đang kiểm tra…
          </span>
        ) : user ? (
          <span
            className="inline-flex items-center gap-2 rounded-full py-1.5 pl-2 pr-3.5 text-xs font-medium"
            style={{ backgroundColor: theme.panelBg, border: `1px solid ${theme.border}`, color: theme.fg }}
          >
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold"
              style={{ backgroundColor: theme.surfaceBg, color: theme.activeFg }}
            >
              {getInitials(user.fullName, user.email)}
            </span>
            <span className="max-w-[140px] truncate">{user.fullName || user.email}</span>
          </span>
        ) : (
          <Link
            to="/login"
            state={{ from: '/vocabulary' }}
            className="inline-flex items-center rounded-full px-4 py-2.5 text-xs font-medium transition-colors hover:opacity-90"
            style={{
              backgroundColor: theme.panelBg,
              border: `1px solid ${theme.border}`,
              color: theme.fg,
            }}
          >
            Khách · Đăng nhập để đồng bộ
          </Link>
        )}

        <Link
          to={hasActiveDocument ? '/reading' : '/'}
          aria-label={hasActiveDocument ? 'Tiếp tục đọc' : 'Mở văn bản'}
          className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold shadow-sm transition-transform active:scale-[0.98]"
          style={{
            background: theme.isDark
              ? theme.accent
              : `linear-gradient(90deg, ${theme.accent}, #3366CC)`,
            color: theme.accentFg,
          }}
        >
          <span>{hasActiveDocument ? 'Tiếp tục đọc' : 'Mở văn bản'}</span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </header>
  );
}
