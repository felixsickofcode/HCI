/* eslint-disable react-refresh/only-export-components */
import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react';
import {
  ApiError, getDisplaySettings, saveDisplaySettings,
  type DisplaySettings, type FocusSettings, type FontFamily, type ThemeName,
} from '../lib/api';
import { useAuth } from './auth-context';

const STORAGE_KEY = 'display-settings';
const ASSIST_STORAGE_KEY = 'display-assist-settings';

// Dải giá trị theo thiết kế "LexiEase Trang đọc" (giao với schema backend, tránh 422).
// columnWidth lưu theo đơn vị ch (45–75) và hiển thị quy đổi ra px 560–760.
export const LIMITS = {
  fontSize: [16, 30],
  lineHeight: [1.5, 2.6],
  letterSpacing: [0, 0.12],
  wordSpacing: [0, 0.4],
  columnWidth: [45, 75],
} as const;

// Dải "Độ rộng trang" hiển thị trên thanh trượt (px), ánh xạ 1–1 với LIMITS.columnWidth (ch).
export const COLUMN_PX = [560, 760] as const;

export const columnChToPx = (ch: number): number =>
  COLUMN_PX[0] + Math.round(
    ((ch - LIMITS.columnWidth[0]) / (LIMITS.columnWidth[1] - LIMITS.columnWidth[0]))
    * (COLUMN_PX[1] - COLUMN_PX[0]),
  );

export const columnPxToCh = (px: number): number =>
  LIMITS.columnWidth[0] + Math.round(
    ((px - COLUMN_PX[0]) / (COLUMN_PX[1] - COLUMN_PX[0]))
    * (LIMITS.columnWidth[1] - LIMITS.columnWidth[0]),
  );

export interface ReadingAssistSettings {
  wordSpacing: number;
  mirrorLetters: boolean;
  paragraphCards: boolean;
}

export const ASSIST_DEFAULTS: ReadingAssistSettings = {
  wordSpacing: 0.08,
  mirrorLetters: false,
  paragraphCards: false,
};

// Trạng thái mặc định của mẫu thiết kế Stitch "LexiEase — Trang đọc".
export const DEFAULTS: DisplaySettings = {
  fontFamily: 'inter',
  fontSize: 19,
  lineHeight: 2.1,
  letterSpacing: 0.035,
  theme: 'cream',
  columnWidth: 75,
  focus: { enabled: false, dimOpacity: 0.6, followPointer: false, lineCount: 1 },
};

export interface ThemePalette {
  label: string;
  shortLabel: string;
  isDark: boolean;
  bg: string;
  fg: string;
  secondaryText: string;
  /** Màu bề mặt nổi (panel, capsule audio) theo thiết kế. */
  card: string;
  /** Đường kẻ mảnh (hairline) phân đoạn. */
  hair: string;
  badgeText: string;
  badgeBg: string;
  sidebarBg: string;
  panelBg: string;
  surfaceBg: string;
  controlBg: string;
  hoverBg: string;
  activeBg: string;
  activeFg: string;
  border: string;
  borderStrong: string;
  accent: string;
  accentFg: string;
  accentSoft: string;
  highlightBg: string;
  highlightFg: string;
  highlightOutline: string;
  warningBg: string;
  warningFg: string;
  warningBorder: string;
  errorBg: string;
  errorFg: string;
  tooltipBg: string;
  tooltipFg: string;
  brandBadgeBg: string;
  brandBadgeFg: string;
  brandBadgeBorder: string;
  brandDot: string;
}

// 5 bảng màu theo mẫu thiết kế: bg / card / soft / ink / muted / line / accent / gold.
export const THEMES: Record<ThemeName, ThemePalette> = {
  cream: {
    label: 'Kem ấm',
    shortLabel: 'Kem',
    isDark: false,
    bg: '#F9F8F5',
    fg: '#1B1C1D',
    secondaryText: '#434653',
    card: '#FFFFFF',
    hair: 'rgba(27, 28, 29, 0.08)',
    badgeText: '#434653',
    badgeBg: '#F5F3F4',
    sidebarBg: '#F5F3F4',
    panelBg: '#FFFFFF',
    surfaceBg: '#F5F3F4',
    controlBg: '#FFFFFF',
    hoverBg: '#EFEDEE',
    activeBg: '#F5F3F4',
    activeFg: '#094CB2',
    border: '#C3C6D5',
    borderStrong: '#737784',
    accent: '#094CB2',
    accentFg: '#FFFFFF',
    accentSoft: '#D9E2FF',
    highlightBg: '#F9E37A',
    highlightFg: '#211B00',
    highlightOutline: '#6D5E00',
    warningBg: '#F3EBC4',
    warningFg: '#4A3F00',
    warningBorder: '#BFAB49',
    errorBg: '#FFDAD6',
    errorFg: '#93000A',
    tooltipBg: '#1B1C1D',
    tooltipFg: '#F9F8F5',
    brandBadgeBg: '#094CB2',
    brandBadgeFg: '#FFFFFF',
    brandBadgeBorder: 'transparent',
    brandDot: '#6D5E00',
  },
  mint: {
    label: 'Bạc hà',
    shortLabel: 'Bạc hà',
    isDark: false,
    bg: '#E8F3EB',
    fg: '#17211A',
    secondaryText: '#3B4A40',
    card: '#F6FBF7',
    hair: 'rgba(23, 33, 26, 0.08)',
    badgeText: '#3B4A40',
    badgeBg: '#E3EFE6',
    sidebarBg: '#E3EFE6',
    panelBg: '#F6FBF7',
    surfaceBg: '#E3EFE6',
    controlBg: '#F6FBF7',
    hoverBg: '#D8EADD',
    activeBg: '#E3EFE6',
    activeFg: '#094CB2',
    border: '#B7CCBD',
    borderStrong: '#7FA191',
    accent: '#094CB2',
    accentFg: '#FFFFFF',
    accentSoft: '#D9E2FF',
    highlightBg: '#F9E37A',
    highlightFg: '#211B00',
    highlightOutline: '#5C5000',
    warningBg: '#EFE8C2',
    warningFg: '#4A3F00',
    warningBorder: '#C9C078',
    errorBg: '#FFDAD6',
    errorFg: '#93000A',
    tooltipBg: '#17211A',
    tooltipFg: '#E8F3EB',
    brandBadgeBg: '#094CB2',
    brandBadgeFg: '#FFFFFF',
    brandBadgeBorder: 'transparent',
    brandDot: '#5C5000',
  },
  blue: {
    label: 'Xanh êm',
    shortLabel: 'Xanh êm',
    isDark: false,
    bg: '#E6F1FA',
    fg: '#14202B',
    secondaryText: '#3A4856',
    card: '#F5FAFE',
    hair: 'rgba(20, 32, 43, 0.08)',
    badgeText: '#3A4856',
    badgeBg: '#E1EDF7',
    sidebarBg: '#E1EDF7',
    panelBg: '#F5FAFE',
    surfaceBg: '#E1EDF7',
    controlBg: '#F5FAFE',
    hoverBg: '#D5E6F3',
    activeBg: '#E1EDF7',
    activeFg: '#094CB2',
    border: '#B4C8DA',
    borderStrong: '#7C93AC',
    accent: '#094CB2',
    accentFg: '#FFFFFF',
    accentSoft: '#D9E2FF',
    highlightBg: '#F9E37A',
    highlightFg: '#211B00',
    highlightOutline: '#5C5000',
    warningBg: '#EFE8C2',
    warningFg: '#4A3F00',
    warningBorder: '#C9C078',
    errorBg: '#FFDAD6',
    errorFg: '#93000A',
    tooltipBg: '#14202B',
    tooltipFg: '#E6F1FA',
    brandBadgeBg: '#094CB2',
    brandBadgeFg: '#FFFFFF',
    brandBadgeBorder: 'transparent',
    brandDot: '#5C5000',
  },
  dark: {
    label: 'Xám đêm',
    shortLabel: 'Xám đêm',
    isDark: true,
    bg: '#1E2430',
    fg: '#ECE8DF',
    secondaryText: '#C3C6D5',
    card: '#272E3B',
    hair: 'rgba(255, 255, 255, 0.09)',
    badgeText: '#ECE8DF',
    badgeBg: '#313949',
    sidebarBg: '#313949',
    panelBg: '#272E3B',
    surfaceBg: '#313949',
    controlBg: '#272E3B',
    hoverBg: '#3A4354',
    activeBg: '#313949',
    activeFg: '#B1C5FF',
    border: '#4A5263',
    borderStrong: '#6B7488',
    accent: '#B1C5FF',
    accentFg: '#001946',
    accentSoft: 'rgba(177, 197, 255, 0.16)',
    highlightBg: '#4A3F10',
    highlightFg: '#F9E37A',
    highlightOutline: '#DCC661',
    warningBg: '#3B3418',
    warningFg: '#F5DD8A',
    warningBorder: '#665624',
    errorBg: '#472126',
    errorFg: '#FFC7CC',
    tooltipBg: '#313949',
    tooltipFg: '#ECE8DF',
    brandBadgeBg: '#094CB2',
    brandBadgeFg: '#FFFFFF',
    brandBadgeBorder: 'transparent',
    brandDot: '#DCC661',
  },
  navy: {
    label: 'Xanh đêm',
    shortLabel: 'Xanh đêm',
    isDark: true,
    bg: '#121D33',
    fg: '#ECE8DF',
    secondaryText: '#C3C9DB',
    card: '#1A2742',
    hair: 'rgba(255, 255, 255, 0.09)',
    badgeText: '#ECE8DF',
    badgeBg: '#24324F',
    sidebarBg: '#24324F',
    panelBg: '#1A2742',
    surfaceBg: '#24324F',
    controlBg: '#1A2742',
    hoverBg: '#2C3D60',
    activeBg: '#24324F',
    activeFg: '#B1C5FF',
    border: '#3D4C6B',
    borderStrong: '#5D6E93',
    accent: '#B1C5FF',
    accentFg: '#001946',
    accentSoft: 'rgba(177, 197, 255, 0.16)',
    highlightBg: '#4A3F10',
    highlightFg: '#F9E37A',
    highlightOutline: '#DCC661',
    warningBg: '#383016',
    warningFg: '#F5DD8A',
    warningBorder: '#665624',
    errorBg: '#462028',
    errorFg: '#FFC8CE',
    tooltipBg: '#24324F',
    tooltipFg: '#ECE8DF',
    brandBadgeBg: '#094CB2',
    brandBadgeFg: '#FFFFFF',
    brandBadgeBorder: 'transparent',
    brandDot: '#DCC661',
  },
};

export const FONT_STACKS: Record<FontFamily, string> = {
  inter: "'Inter', sans-serif",
  lexend: "'Lexend', sans-serif",
  atkinson: "'Atkinson Hyperlegible', 'Inter', sans-serif",
  opendyslexic: "'OpenDyslexic', 'Lexend', sans-serif",
  arial: 'Arial, sans-serif',
  verdana: 'Verdana, sans-serif',
  merriweather: "'Merriweather', serif",
};

const clamp = (v: number, [min, max]: readonly [number, number]) =>
  Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));
const round2 = (v: number) => Math.round(v * 100) / 100;

function sanitize(raw?: Partial<DisplaySettings> | null): DisplaySettings {
  const r = { ...DEFAULTS, ...raw, focus: { ...DEFAULTS.focus, ...raw?.focus } };
  return {
    ...r,
    focus: {
      ...r.focus,
      lineCount: r.focus.lineCount === 2 || r.focus.lineCount === 3 ? r.focus.lineCount : 1,
      dimOpacity: clamp(r.focus.dimOpacity, [0.5, 0.8]),
    },
    fontFamily: r.fontFamily in FONT_STACKS ? r.fontFamily : DEFAULTS.fontFamily,
    theme: r.theme in THEMES ? r.theme : DEFAULTS.theme,
    fontSize: Math.round(clamp(r.fontSize, LIMITS.fontSize)),
    lineHeight: round2(clamp(r.lineHeight, LIMITS.lineHeight)),
    letterSpacing: round2(clamp(r.letterSpacing, LIMITS.letterSpacing)),
    columnWidth: Math.round(clamp(r.columnWidth, LIMITS.columnWidth)),
  };
}

function loadLocal(): DisplaySettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return sanitize(raw ? JSON.parse(raw) : null);
  } catch {
    return sanitize(null);
  }
}

function sanitizeAssist(raw?: Partial<ReadingAssistSettings> | null): ReadingAssistSettings {
  const r = { ...ASSIST_DEFAULTS, ...raw };
  return {
    wordSpacing: round2(clamp(r.wordSpacing, LIMITS.wordSpacing)),
    mirrorLetters: Boolean(r.mirrorLetters),
    paragraphCards: Boolean(r.paragraphCards),
  };
}

function loadLocalAssist(): ReadingAssistSettings {
  try {
    const raw = localStorage.getItem(ASSIST_STORAGE_KEY);
    return sanitizeAssist(raw ? JSON.parse(raw) : null);
  } catch {
    return sanitizeAssist(null);
  }
}

export type Patch = Partial<Omit<DisplaySettings, 'focus'>> & { focus?: Partial<FocusSettings> };

interface Ctx {
  settings: DisplaySettings;
  assist: ReadingAssistSettings;
  update: (patch: Patch) => void;
  updateAssist: (patch: Partial<ReadingAssistSettings>) => void;
  reset: () => void;
}

const DisplaySettingsContext = createContext<Ctx | null>(null);

export const useDisplaySettings = (): Ctx => {
  const ctx = useContext(DisplaySettingsContext);
  if (!ctx) throw new Error('useDisplaySettings must be used within DisplaySettingsProvider');
  return ctx;
};

export const DisplaySettingsProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [settings, setSettings] = useState<DisplaySettings>(loadLocal);
  const [assist, setAssist] = useState<ReadingAssistSettings>(loadLocalAssist);
  const latest = useRef(settings);
  const syncReady = useRef(false);
  const skipNext = useRef(false);

  // Đăng nhập: kéo cài đặt từ server (server thắng); chưa có thì đẩy bản local lên.
  useEffect(() => {
    syncReady.current = false;
    if (!user) return;
    let cancelled = false;
    getDisplaySettings()
      .then((r) => {
        if (cancelled) return;
        skipNext.current = true; // tránh PUT lại đúng dữ liệu vừa nhận
        setSettings(sanitize(r.display));
      })
      .catch((e) => {
        if (!cancelled && e instanceof ApiError && e.status === 404) {
          saveDisplaySettings(latest.current).catch(() => {});
        }
      })
      .finally(() => {
        if (!cancelled) syncReady.current = true;
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Mỗi lần đổi: lưu localStorage ngay; đồng bộ server ngầm (debounce 600ms).
  useEffect(() => {
    latest.current = settings;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      /* localStorage đầy hoặc bị chặn: bỏ qua */
    }
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    if (!user || !syncReady.current) return;
    const t = setTimeout(() => saveDisplaySettings(settings).catch(() => {}), 600);
    return () => clearTimeout(t);
  }, [settings, user]);

  useEffect(() => {
    try {
      localStorage.setItem(ASSIST_STORAGE_KEY, JSON.stringify(assist));
    } catch {
      /* localStorage đầy hoặc bị chặn: bỏ qua */
    }
  }, [assist]);

  const update = useCallback((patch: Patch) => {
    setSettings((s) => sanitize({ ...s, ...patch, focus: { ...s.focus, ...patch.focus } }));
  }, []);
  const updateAssist = useCallback((patch: Partial<ReadingAssistSettings>) => {
    setAssist((current) => sanitizeAssist({ ...current, ...patch }));
  }, []);
  const reset = useCallback(() => {
    setSettings(sanitize(null));
    setAssist(sanitizeAssist(null));
  }, []);

  const value = useMemo(
    () => ({ settings, assist, update, updateAssist, reset }),
    [settings, assist, update, updateAssist, reset],
  );
  return <DisplaySettingsContext.Provider value={value}>{children}</DisplaySettingsContext.Provider>;
};
