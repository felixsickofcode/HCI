import { THEMES, type ThemePalette } from '../../context/DisplaySettingsProvider';
import type { ThemeName } from '../../lib/api';

/**
 * Bảng token chuẩn 1:1 theo frontend/design/DESIGN.md (Auralis Architecture & Visual Scaffolding)
 * dùng cho nền giấy ngà mặc định trên trang Từ khó, đồng thời chuyển mượt sang 4 theme dịu mắt còn lại.
 */
export const DESIGN_PAPER_THEME: ThemePalette = {
  label: 'Giấy ngà chuẩn',
  shortLabel: 'Kem ấm',
  isDark: false,
  bg: '#FAF7F2',
  fg: '#1B1C1D',
  secondaryText: '#434653',
  badgeText: '#6D5E00',
  badgeBg: '#F5F3F4',
  sidebarBg: '#F7F5F0',
  panelBg: '#FFFFFF',
  surfaceBg: '#F5F3F4',
  controlBg: '#FFFFFF',
  hoverBg: '#EFECE6',
  activeBg: '#D9E2FF',
  activeFg: '#094CB2',
  border: '#E8E4DD',
  borderStrong: '#C3C6D5',
  accent: '#094CB2',
  accentFg: '#FFFFFF',
  accentSoft: '#D9E2FF',
  highlightBg: '#F9E37A',
  highlightFg: '#211B00',
  highlightOutline: '#BFAB49',
  warningBg: '#F9E37A',
  warningFg: '#4A3F00',
  warningBorder: '#DCC661',
  errorBg: '#FFDAD6',
  errorFg: '#BA1A1A',
  tooltipBg: '#1B1C1D',
  tooltipFg: '#FAF7F2',
  brandBadgeBg: '#094CB2',
  brandBadgeFg: '#FFFFFF',
  brandBadgeBorder: 'transparent',
  brandDot: '#BFAB49',
};

export function resolveVocabularyTheme(themeName: ThemeName): ThemePalette {
  return themeName === 'cream' ? DESIGN_PAPER_THEME : THEMES[themeName];
}
