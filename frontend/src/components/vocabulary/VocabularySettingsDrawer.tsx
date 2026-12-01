import React, { useEffect, useRef } from 'react';
import {
  FONT_STACKS,
  LIMITS,
  THEMES,
  type ThemePalette,
} from '../../context/DisplaySettingsProvider';
import type { DisplaySettings, FontFamily, ThemeName } from '../../lib/api';

const FONT_LABELS: Record<FontFamily, string> = {
  lexend: 'Lexend',
  arial: 'Arial',
  verdana: 'Verdana',
  merriweather: 'Merriweather',
  opendyslexic: 'OpenDyslexic',
};

export interface VocabularySettingsDrawerProps {
  settings: DisplaySettings;
  theme: ThemePalette;
  modal?: boolean;
  closeRef?: React.RefObject<HTMLButtonElement | null>;
  onUpdate: (patch: Partial<Omit<DisplaySettings, 'focus'>>) => void;
  onReset: () => void;
  onClose: () => void;
}

export const VocabularySettingsDrawer: React.FC<VocabularySettingsDrawerProps> = ({
  settings: s,
  theme,
  modal = false,
  closeRef,
  onUpdate,
  onReset,
  onClose,
}) => {
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    (closeRef?.current ?? panel.querySelector<HTMLButtonElement>('button'))?.focus();
    if (!modal) return;
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const controls = panel.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex="0"]');
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    panel.addEventListener('keydown', trapFocus);
    return () => panel.removeEventListener('keydown', trapFocus);
  }, [modal, closeRef]);

  const changeFontSize = (delta: number) => {
    const [min, max] = LIMITS.fontSize;
    onUpdate({ fontSize: Math.max(min, Math.min(max, s.fontSize + delta)) });
  };

  return (
    <aside
      ref={panelRef}
      id="vocabulary-display-settings"
      role={modal ? 'dialog' : undefined}
      aria-modal={modal || undefined}
      aria-labelledby="vocab-settings-title"
      className="flex h-full w-[320px] max-w-[92vw] flex-col overflow-hidden rounded-3xl transition-colors duration-200"
      style={{
        backgroundColor: theme.panelBg,
        color: theme.fg,
        border: `1px solid ${theme.border}`,
        boxShadow: theme.isDark
          ? '0 14px 38px rgba(0, 0, 0, 0.36)'
          : '0 12px 32px rgba(27, 28, 29, 0.08)',
      }}
    >
      <div
        className="flex shrink-0 items-center justify-between px-5 py-4"
        style={{ borderBottom: `1px solid ${theme.border}` }}
      >
        <h2 id="vocab-settings-title" className="flex items-center gap-2 font-headline text-[15px] font-semibold">
          <span className="material-symbols-outlined text-[20px]" style={{ color: theme.secondaryText }}>tune</span>
          Cài đặt hiển thị
        </h2>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Đóng cài đặt"
          className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors"
          style={{ backgroundColor: theme.surfaceBg, color: theme.secondaryText }}
        >
          <span aria-hidden="true" className="text-xl leading-none">×</span>
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
        <section className="space-y-2.5">
          <h3 className="font-label text-xs font-bold uppercase tracking-wide" style={{ color: theme.secondaryText }}>
            Màu nền dịu mắt
          </h3>
          <div className="grid grid-cols-5 gap-1">
            {(Object.keys(THEMES) as ThemeName[]).map((k) => {
              const active = s.theme === k;
              const swatchBg = k === 'cream' ? '#FAF7F2' : THEMES[k].bg;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => onUpdate({ theme: k })}
                  aria-pressed={active}
                  title={THEMES[k].label}
                  aria-label={THEMES[k].label}
                  className="flex flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-2 transition-all"
                  style={{
                    backgroundColor: swatchBg,
                    color: THEMES[k].fg,
                    border: active ? `2px solid ${theme.accent}` : `1.5px solid ${THEMES[k].borderStrong}`,
                  }}
                >
                  <span className="text-sm font-bold leading-none">Aa</span>
                  <span className="whitespace-nowrap font-label text-[9px] font-semibold leading-tight">
                    {THEMES[k].shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-2.5">
          <h3 className="font-label text-xs font-bold uppercase tracking-wide" style={{ color: theme.secondaryText }}>
            Phông chữ ôn tập
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(FONT_LABELS) as FontFamily[]).map((f) => {
              const active = s.fontFamily === f;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => onUpdate({ fontFamily: f })}
                  aria-pressed={active}
                  className="min-w-0 rounded-xl px-2.5 py-2 text-left transition-colors"
                  style={{
                    fontFamily: FONT_STACKS[f],
                    backgroundColor: active ? theme.accentSoft : theme.surfaceBg,
                    border: active ? `1.5px solid ${theme.accent}` : `1px solid ${theme.border}`,
                    color: theme.fg,
                  }}
                >
                  <span className="block break-words text-[12px] font-semibold leading-tight">
                    {FONT_LABELS[f]}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-2.5">
          <h3 className="font-label text-xs font-bold uppercase tracking-wide" style={{ color: theme.secondaryText }}>
            Kích thước chữ
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Giảm cỡ chữ"
              disabled={s.fontSize <= LIMITS.fontSize[0]}
              onClick={() => changeFontSize(-1)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold disabled:opacity-45"
              style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}`, color: theme.fg }}
            >
              A-
            </button>
            <input
              type="range"
              aria-label="Cỡ chữ"
              className="flex-1"
              style={{ accentColor: theme.accent }}
              min={LIMITS.fontSize[0]}
              max={LIMITS.fontSize[1]}
              step={1}
              value={s.fontSize}
              onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
            />
            <button
              type="button"
              aria-label="Tăng cỡ chữ"
              disabled={s.fontSize >= LIMITS.fontSize[1]}
              onClick={() => changeFontSize(1)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold disabled:opacity-45"
              style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}`, color: theme.fg }}
            >
              A+
            </button>
            <span className="w-10 shrink-0 text-right font-label text-xs font-semibold">{s.fontSize}px</span>
          </div>
        </section>
      </div>

      <div className="shrink-0 px-5 py-4" style={{ borderTop: `1px solid ${theme.border}` }}>
        <button
          type="button"
          onClick={onReset}
          className="w-full rounded-xl py-2.5 font-label text-xs font-semibold transition-colors"
          style={{ backgroundColor: theme.surfaceBg, color: theme.fg, border: `1px solid ${theme.border}` }}
        >
          Đặt lại mặc định
        </button>
      </div>
    </aside>
  );
};
