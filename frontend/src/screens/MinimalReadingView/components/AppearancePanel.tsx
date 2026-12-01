import {
  COLUMN_PX, FONT_STACKS, LIMITS, THEMES, columnChToPx, columnPxToCh,
  type Patch, type ReadingAssistSettings, type ThemePalette,
} from '../../../context/DisplaySettingsProvider';
import type { DisplaySettings, FontFamily, ThemeName } from '../../../lib/api';
import { ReaderSlider } from './ReaderSlider';

const FONT_LABELS: Record<FontFamily, string> = {
  inter: 'Inter',
  lexend: 'Lexend',
  atkinson: 'Atkinson',
  arial: 'Arial',
  verdana: 'Verdana',
  merriweather: 'Merriweather',
  opendyslexic: 'OpenDyslexic',
};

// Thứ tự hiển thị theo mẫu thiết kế (Inter mặc định), OpenDyslexic giữ cuối để hỗ trợ dyslexia.
const FONT_ORDER: FontFamily[] = ['inter', 'lexend', 'atkinson', 'verdana', 'arial', 'merriweather', 'opendyslexic'];

interface AppearancePanelProps {
  settings: DisplaySettings;
  assist: ReadingAssistSettings;
  theme: ThemePalette;
  onChange: (patch: Patch) => void;
  onAssistChange: (patch: Partial<ReadingAssistSettings>) => void;
}

// Nội dung tab "Giao diện": màu sắc, phông chữ, khoảng cách — theo mẫu "LexiEase Trang đọc".
export function AppearancePanel({ settings: s, assist, theme, onChange, onAssistChange }: AppearancePanelProps) {
  return (
    <>
      <section aria-label="Màu sắc" className="flex justify-between">
        {(Object.keys(THEMES) as ThemeName[]).map((key) => {
          const active = s.theme === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange({ theme: key })}
              aria-pressed={active}
              aria-label={THEMES[key].label}
              title={THEMES[key].label}
              className="h-11 w-11 rounded-full font-headline text-[14px] transition-transform active:scale-95"
              style={{
                backgroundColor: THEMES[key].bg,
                color: THEMES[key].fg,
                border: active ? `2px solid ${theme.accent}` : `1px solid ${THEMES[key].border}`,
                boxShadow: active ? `0 0 0 3px ${theme.accentSoft}` : undefined,
              }}
            >
              Aa
            </button>
          );
        })}
      </section>

      <section aria-label="Phông chữ" className="grid grid-cols-3 gap-2">
        {FONT_ORDER.map((key) => {
          const active = s.fontFamily === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange({ fontFamily: key })}
              aria-pressed={active}
              className="flex h-[72px] flex-col items-center justify-center gap-0.5 rounded-xl transition-colors"
              style={{
                fontFamily: FONT_STACKS[key],
                border: active ? `2px solid ${theme.accent}` : `1px solid ${theme.border}`,
                backgroundColor: active ? theme.accentSoft : 'transparent',
                color: theme.fg,
              }}
            >
              <span className="text-[22px] leading-none">Ag</span>
              <span className="font-label text-[11px]" style={{ color: theme.secondaryText }}>
                {FONT_LABELS[key]}
              </span>
            </button>
          );
        })}
      </section>

      <section aria-label="Khoảng cách" className="flex flex-col gap-4">
        <ReaderSlider
          label="Cỡ chữ"
          value={s.fontSize}
          display={`${s.fontSize}px`}
          min={LIMITS.fontSize[0]}
          max={LIMITS.fontSize[1]}
          step={1}
          accent={theme.accent}
          muted={theme.secondaryText}
          ink={theme.fg}
          ariaLabel="Cỡ chữ"
          ariaValueText={`${s.fontSize} pixel`}
          onChange={(v) => onChange({ fontSize: v })}
        />
        <ReaderSlider
          label="Giãn dòng"
          value={s.lineHeight}
          display={s.lineHeight.toFixed(1)}
          min={LIMITS.lineHeight[0]}
          max={LIMITS.lineHeight[1]}
          step={0.1}
          accent={theme.accent}
          muted={theme.secondaryText}
          ink={theme.fg}
          ariaLabel="Giãn dòng"
          ariaValueText={s.lineHeight.toFixed(1)}
          onChange={(v) => onChange({ lineHeight: v })}
        />
        <ReaderSlider
          label="Giãn chữ"
          value={s.letterSpacing}
          display={`${s.letterSpacing}em`}
          min={LIMITS.letterSpacing[0]}
          max={LIMITS.letterSpacing[1]}
          step={0.005}
          accent={theme.accent}
          muted={theme.secondaryText}
          ink={theme.fg}
          ariaLabel="Giãn chữ"
          ariaValueText={`${s.letterSpacing}em`}
          onChange={(v) => onChange({ letterSpacing: v })}
        />
        <ReaderSlider
          label="Giãn từ"
          value={assist.wordSpacing}
          display={`${assist.wordSpacing}em`}
          min={LIMITS.wordSpacing[0]}
          max={LIMITS.wordSpacing[1]}
          step={0.02}
          accent={theme.accent}
          muted={theme.secondaryText}
          ink={theme.fg}
          ariaLabel="Giãn khoảng cách từ"
          ariaValueText={`${assist.wordSpacing}em`}
          onChange={(v) => onAssistChange({ wordSpacing: v })}
        />
        <ReaderSlider
          label="Độ rộng trang"
          value={columnChToPx(s.columnWidth)}
          display={`${columnChToPx(s.columnWidth)}px`}
          min={COLUMN_PX[0]}
          max={COLUMN_PX[1]}
          step={20}
          accent={theme.accent}
          muted={theme.secondaryText}
          ink={theme.fg}
          ariaLabel="Độ rộng trang"
          ariaValueText={`${columnChToPx(s.columnWidth)} pixel`}
          onChange={(v) => onChange({ columnWidth: columnPxToCh(v) })}
        />
      </section>
    </>
  );
}
