import type { CSSProperties } from 'react';
import type { ThemePalette } from '../../context/DisplaySettingsProvider';

// Biến CSS --reader-* đặt trên .reader-shell, dẫn màu cho mọi thành phần con
// (nav, panel, pill TTS, ruler, thẻ đoạn, mirror b/d/p/q...).
export function buildReaderShellVars(theme: ThemePalette): CSSProperties {
  return {
    backgroundColor: theme.bg,
    color: theme.fg,
    fontFamily: "'Public Sans', sans-serif",
    '--reader-bg': theme.bg,
    '--reader-fg': theme.fg,
    '--reader-secondary-text': theme.secondaryText,
    '--reader-sidebar-bg': theme.sidebarBg,
    '--reader-panel-bg': theme.panelBg,
    '--reader-card': theme.card,
    '--reader-hair': theme.hair,
    '--reader-surface-bg': theme.surfaceBg,
    '--reader-control-bg': theme.controlBg,
    '--reader-hover-bg': theme.hoverBg,
    '--reader-active-bg': theme.activeBg,
    '--reader-active-fg': theme.activeFg,
    '--reader-border': theme.border,
    '--reader-border-strong': theme.borderStrong,
    '--reader-accent': theme.accent,
    '--reader-accent-fg': theme.accentFg,
    '--reader-accent-soft': theme.accentSoft,
    '--reader-highlight-bg': theme.highlightBg,
    '--reader-highlight-fg': theme.highlightFg,
    '--reader-highlight-outline': theme.highlightOutline,
    '--reader-warning-bg': theme.warningBg,
    '--reader-warning-fg': theme.warningFg,
    '--reader-warning-border': theme.warningBorder,
    '--reader-error-bg': theme.errorBg,
    '--reader-error-fg': theme.errorFg,
    '--reader-tooltip-bg': theme.tooltipBg,
    '--reader-tooltip-fg': theme.tooltipFg,
    '--reader-brand-badge-bg': theme.brandBadgeBg,
    '--reader-brand-badge-fg': theme.brandBadgeFg,
    '--reader-brand-badge-border': theme.brandBadgeBorder,
    '--reader-brand-dot': theme.brandDot,
    '--font-label': "'Public Sans', sans-serif",
    // Bảng màu phân biệt b/d/p/q theo mẫu thiết kế (bản sáng); bản tối giữ bộ cũ.
    '--reader-mirror-b-fg': theme.isDark ? '#8CC2FF' : '#001946',
    '--reader-mirror-b-bg': theme.isDark ? 'rgba(140, 194, 255, 0.16)' : '#D9E2FF',
    '--reader-mirror-d-fg': theme.isDark ? '#7CE3AE' : '#4A2000',
    '--reader-mirror-d-bg': theme.isDark ? 'rgba(124, 227, 174, 0.16)' : '#FFD9B8',
    '--reader-mirror-p-fg': theme.isDark ? '#D9B3FF' : '#45216E',
    '--reader-mirror-p-bg': theme.isDark ? 'rgba(217, 179, 255, 0.16)' : '#EDE2F7',
    '--reader-mirror-q-fg': theme.isDark ? '#FFC085' : '#211B00',
    '--reader-mirror-q-bg': theme.isDark ? 'rgba(255, 192, 133, 0.16)' : '#F9E37A',
  } as CSSProperties;
}
