/* eslint-disable react-refresh/only-export-components */
import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { revealThemeChange, type RevealOrigin } from '../lib/motion-core';
import {
  ApiError, getDisplaySettings, recordLearningEvent, saveDisplaySettings,
  type DisplaySettings, type FocusSettings, type FontFamily, type SpeechSettings, type StoredDisplaySettings, type ThemeName,
} from '../lib/api';
import { setAppVolume } from '../lib/audio-volume';
import { setPhonicsSpeed } from '../lib/phonics-speed';
import { useAuth } from './auth-context';

const STORAGE_KEY = 'display-settings';
const ASSIST_STORAGE_KEY = 'display-assist-settings';

// Dải giá trị theo thiết kế "LexiEase Trang đọc" (giao với schema backend, tránh 422).
// columnWidth giữ thang lưu 45–75 để tương thích API, quy đổi ra 560–960px khi hiển thị.
export const LIMITS = {
  fontSize: [16, 30],
  lineHeight: [1.5, 2.6],
  letterSpacing: [0, 0.12],
  wordSpacing: [0, 0.4],
  columnWidth: [45, 75],
} as const;

// Dải "Độ rộng trang" hiển thị trên thanh trượt (px), ánh xạ với thang lưu LIMITS.columnWidth.
export const COLUMN_PX = [560, 960] as const;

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
  theme: 'white',
  columnWidth: 75,
  focus: { enabled: false, dimOpacity: 0.6, followPointer: false, lineCount: 1 },
  reduceMotion: false,
  speech: { voiceUri: '', rate: 1, volume: 1 },
};

/**
 * Bảng màu theo vai trò cho trang đọc, Từ khó và mọi component cần tô màu bằng style.
 * Mọi giá trị trỏ vào token của src/theme.css (một hệ màu duy nhất), nên tự đổi theo theme đang bật
 * mà không cần bảng hex riêng. Chỉ `swatch` là mã hex thật, dùng để vẽ mẫu màu của các theme KHÁC
 * (ô chọn màu nền), vì lúc đó token chỉ trả về màu của theme đang bật.
 */
export interface ThemePalette {
  label: string;
  shortLabel: string;
  isDark: boolean;
  /** Màu thật của theme (khớp --c-background / --c-on-surface trong theme.css), chỉ dùng cho mẫu màu. */
  swatch: { bg: string; fg: string };
  bg: string;
  fg: string;
  secondaryText: string;
  /** Bề mặt nổi: thẻ, panel, capsule audio. */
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

const token = (name: string) => `rgb(var(--c-${name}))`;

// Vai trò → token. Giống nhau cho mọi theme; giá trị cụ thể do data-theme trên <html> quyết định.
const TOKEN_PALETTE: Omit<ThemePalette, 'label' | 'shortLabel' | 'isDark' | 'swatch'> = {
  bg: token('background'),
  fg: token('on-surface'),
  secondaryText: token('on-surface-variant'),
  card: token('surface-container-lowest'),
  hair: 'rgb(var(--c-on-surface) / 0.08)',
  badgeText: token('on-surface-variant'),
  badgeBg: token('surface-container-low'),
  sidebarBg: token('surface-container-low'),
  panelBg: token('surface-container-lowest'),
  surfaceBg: token('surface-container-low'),
  controlBg: token('surface-container-lowest'),
  hoverBg: 'var(--state-hover)',
  activeBg: token('surface-container-high'),
  activeFg: token('primary'),
  border: token('outline-variant'),
  borderStrong: token('outline'),
  accent: token('primary'),
  accentFg: token('on-primary'),
  accentSoft: token('primary-fixed'),
  highlightBg: token('tertiary-fixed'),
  highlightFg: token('on-tertiary-fixed'),
  highlightOutline: token('tertiary'),
  warningBg: token('tertiary-fixed'),
  warningFg: token('on-tertiary-fixed-variant'),
  warningBorder: token('tertiary-fixed-dim'),
  errorBg: token('error-container'),
  errorFg: token('on-error-container'),
  tooltipBg: token('inverse-surface'),
  tooltipFg: token('inverse-on-surface'),
  brandBadgeBg: token('primary'),
  brandBadgeFg: token('on-primary'),
  brandBadgeBorder: 'transparent',
  brandDot: token('tertiary'),
};

const makeTheme = (label: string, shortLabel: string, isDark: boolean, bg: string, fg: string): ThemePalette => ({
  label,
  shortLabel,
  isDark,
  swatch: { bg, fg },
  ...TOKEN_PALETTE,
});

// Cùng thứ tự với ô chọn màu. Mã hex của swatch phải khớp src/theme.css.
export const THEMES: Record<ThemeName, ThemePalette> = {
  white: makeTheme('Trắng', 'Trắng', false, '#FFFFFF', '#191919'),
  cream: makeTheme('Kem ấm', 'Kem', false, '#FBF6EA', '#2A2118'),
  mint: makeTheme('Bạc hà', 'Bạc hà', false, '#E8F3EB', '#17211A'),
  blue: makeTheme('Xanh êm', 'Xanh êm', false, '#E6F1FA', '#14202B'),
  dark: makeTheme('Tối', 'Tối', true, '#262624', '#F5F4EF'),
  navy: makeTheme('Đen', 'Đen', true, '#08090A', '#F7F8F8'),
};

/**
 * Đổi theme cả trang web theo màu nền trang đọc: gắn data-theme lên <html> (bộ màu trong src/theme.css)
 * và lớp `dark` cho theme tối. index.html gắn sẵn theme đã lưu trước khi React chạy để tránh nháy màu.
 */
export function applySiteTheme(theme: ThemeName) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle('dark', THEMES[theme].isDark);
}

export const FONT_STACKS: Record<FontFamily, string> = {
  inter: "'Inter', sans-serif",
  lexend: "'Lexend', sans-serif",
  opendyslexic: "'OpenDyslexic', 'Lexend', sans-serif",
  arial: 'Arial, sans-serif',
  verdana: 'Verdana, sans-serif',
  merriweather: "'Merriweather', serif",
};

const clamp = (v: number, [min, max]: readonly [number, number]) =>
  Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));
const round2 = (v: number) => Math.round(v * 100) / 100;

function sanitize(raw?: Partial<StoredDisplaySettings> | null): DisplaySettings {
  const r = {
    ...DEFAULTS, ...raw,
    focus: { ...DEFAULTS.focus, ...raw?.focus },
    speech: { ...DEFAULTS.speech, ...raw?.speech },
  };
  const fontFamily = r.fontFamily === 'atkinson' ? 'inter' : r.fontFamily;
  const theme = r.theme;
  return {
    ...r,
    reduceMotion: Boolean(r.reduceMotion),
    speech: {
      voiceUri: typeof r.speech.voiceUri === 'string' ? r.speech.voiceUri.slice(0, 300) : '',
      // Nhận tốc độ trong dải hợp lệ [0.5, 2.0] khớp schema backend.
      rate:
        typeof r.speech.rate === 'number' && Number.isFinite(r.speech.rate) && r.speech.rate >= 0.5 && r.speech.rate <= 2
          ? round2(r.speech.rate)
          : DEFAULTS.speech.rate,
      volume: round2(clamp(r.speech.volume, [0, 1])),
    },
    focus: {
      ...r.focus,
      lineCount: r.focus.lineCount === 2 || r.focus.lineCount === 3 ? r.focus.lineCount : 1,
      dimOpacity: clamp(r.focus.dimOpacity, [0.5, 0.8]),
    },
    fontFamily: Object.hasOwn(FONT_STACKS, fontFamily) ? fontFamily as FontFamily : DEFAULTS.fontFamily,
    theme: Object.hasOwn(THEMES, theme) ? theme as ThemeName : DEFAULTS.theme,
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

export type Patch = Partial<Omit<DisplaySettings, 'focus' | 'speech'>> & {
  focus?: Partial<FocusSettings>;
  speech?: Partial<SpeechSettings>;
};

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

  // Theme của cả trang web đi theo màu nền trang đọc.
  useEffect(() => {
    applySiteTheme(settings.theme);
  }, [settings.theme]);

  // Âm lượng và tốc độ đọc chung: giọng đọc và âm mẫu phonics đọc giá trị này lúc bắt đầu phát.
  useEffect(() => {
    setAppVolume(settings.speech.volume);
  }, [settings.speech.volume]);

  useEffect(() => {
    setPhonicsSpeed(settings.speech.rate);
  }, [settings.speech.rate]);

  // "Luôn giảm chuyển động": lớp `reduce-motion` trên <html> (CSS trong index.css, JS qua motionAllowed()).
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', settings.reduceMotion);
  }, [settings.reduceMotion]);

  useEffect(() => {
    try {
      localStorage.setItem(ASSIST_STORAGE_KEY, JSON.stringify(assist));
    } catch {
      /* localStorage đầy hoặc bị chặn: bỏ qua */
    }
  }, [assist]);

  // Nhớ chỗ người dùng vừa bấm để hình tròn đổi theme lan ra từ đó.
  // Bấm bằng bàn phím: lan từ giữa nút đang được focus.
  const lastPointer = useRef<RevealOrigin>(null);
  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      lastPointer.current = { x: event.clientX, y: event.clientY };
    };
    const onKey = () => {
      lastPointer.current = null;
    };
    window.addEventListener('pointerdown', onPointer, { capture: true, passive: true });
    window.addEventListener('keydown', onKey, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onPointer, { capture: true });
      window.removeEventListener('keydown', onKey, { capture: true });
    };
  }, []);

  const update = useCallback((patch: Patch) => {
    if (patch.fontFamily && patch.fontFamily !== latest.current.fontFamily) {
      void recordLearningEvent({ eventKey: 'feature:font_changed', eventType: 'font_changed' }).catch(() => undefined);
    }
    if (patch.focus?.enabled && !latest.current.focus.enabled) {
      void recordLearningEvent({ eventKey: 'feature:ruler_used', eventType: 'ruler_used' }).catch(() => undefined);
    }
    const apply = () =>
      setSettings((s) => sanitize({
        ...s, ...patch,
        focus: { ...s.focus, ...patch.focus },
        speech: { ...s.speech, ...patch.speech },
      }));
    const nextTheme = patch.theme;
    if (!nextTheme || !Object.hasOwn(THEMES, nextTheme) || nextTheme === latest.current.theme) {
      apply();
      return;
    }
    void recordLearningEvent({ eventKey: 'feature:theme_changed', eventType: 'theme_changed' }).catch(() => undefined);
    // Đổi màu nền: cả trang đổi theme bằng hình tròn lan từ chỗ bấm.
    let origin = lastPointer.current;
    const focused = document.activeElement;
    if (!origin && focused instanceof HTMLElement && focused !== document.body) {
      const rect = focused.getBoundingClientRect();
      origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }
    revealThemeChange(origin, () => {
      flushSync(apply);
      applySiteTheme(nextTheme);
    });
  }, []);
  const updateAssist = useCallback((patch: Partial<ReadingAssistSettings>) => {
    setAssist((current) => sanitizeAssist({ ...current, ...patch }));
  }, []);
  // "Đặt lại mặc định" của bảng Giao diện trang đọc: chỉ trả chữ, màu, thước đọc về mặc định;
  // giữ giọng đọc và "giảm chuyển động" (hai mục của Cài đặt chung).
  const reset = useCallback(() => {
    setSettings((s) => sanitize({ speech: s.speech, reduceMotion: s.reduceMotion }));
    setAssist(sanitizeAssist(null));
  }, []);

  const value = useMemo(
    () => ({ settings, assist, update, updateAssist, reset }),
    [settings, assist, update, updateAssist, reset],
  );
  return <DisplaySettingsContext.Provider value={value}>{children}</DisplaySettingsContext.Provider>;
};
