import {
  COLUMN_PX, FONT_STACKS, LIMITS, columnChToPx, columnPxToCh,
  type Patch, type ReadingAssistSettings,
} from '../../context/DisplaySettingsProvider';
import type { DisplaySettings, FontFamily } from '../../lib/api';
import { ReaderSlider } from './ReaderSlider';
import { ThemeDock } from '../common';

const FONT_LABELS: Record<FontFamily, string> = {
  inter: 'Inter',
  lexend: 'Lexend',
  arial: 'Arial',
  verdana: 'Verdana',
  merriweather: 'Merriweather',
  opendyslexic: 'OpenDyslexic',
};

// Thứ tự hiển thị theo mẫu thiết kế (Inter mặc định), OpenDyslexic giữ cuối để hỗ trợ dyslexia.
const FONT_ORDER: FontFamily[] = ['inter', 'lexend', 'verdana', 'arial', 'merriweather', 'opendyslexic'];

export interface AppearancePanelProps {
  settings: DisplaySettings;
  assist: ReadingAssistSettings;
  onChange: (patch: Patch) => void;
  onAssistChange: (patch: Partial<ReadingAssistSettings>) => void;
}

// Nội dung tab "Giao diện": màu sắc, phông chữ, khoảng cách — theo mẫu "LexiEase Trang đọc".
export function AppearancePanel({ settings: s, assist, onChange, onAssistChange }: AppearancePanelProps) {
  return (
    <>
      {/* Cùng một ô chọn màu nền với trang chủ (đổi theme cả trang web) */}
      <section aria-label="Màu nền">
        <ThemeDock value={s.theme} onChange={(theme) => onChange({ theme })} />
      </section>

      <section aria-label="Phông chữ" className="grid grid-cols-2 gap-2 md:grid-cols-3">
        {FONT_ORDER.map((key) => {
          const active = s.fontFamily === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange({ fontFamily: key })}
              aria-pressed={active}
              className={`inline-flex h-[72px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-card px-0 font-label text-sm transition-colors active:scale-press motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                active
                  ? 'bg-on-surface text-surface'
                  : 'bg-surface-container-low text-on-surface hover:bg-surface-container dark:hover:bg-white/[0.08]'
              }`}
            >
              <span aria-hidden="true" className="text-[22px] leading-none" style={{ fontFamily: FONT_STACKS[key] }}>Ag</span>
              <span className={`whitespace-nowrap font-normal ${active ? 'text-surface' : 'text-on-surface-variant'}`}>{FONT_LABELS[key]}</span>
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
          step={40}
          ariaLabel="Độ rộng trang"
          ariaValueText={`${columnChToPx(s.columnWidth)} pixel`}
          onChange={(v) => onChange({ columnWidth: columnPxToCh(v) })}
        />
      </section>
    </>
  );
}
