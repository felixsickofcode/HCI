import React, { useState } from 'react';
import {
  ASSIST_DEFAULTS, DEFAULTS, FONT_STACKS, LIMITS, THEMES, useDisplaySettings,
} from '../../../context/DisplaySettingsProvider';
import type { FontFamily } from '../../../lib/api';
import { gsap, MOTION, CLEAR, useReveal } from '../../../lib/motion';
import { ThemeDock } from '../../../components/common';

// Đủ 7 phông của trang đọc, cùng thứ tự với bảng Giao diện (tất cả đã nạp: index.css + @fontsource trong main.tsx).
const PREVIEW_FONTS: { key: FontFamily; label: string }[] = [
  { key: 'inter', label: 'Inter' },
  { key: 'lexend', label: 'Lexend' },
  { key: 'atkinson', label: 'Atkinson' },
  { key: 'verdana', label: 'Verdana' },
  { key: 'arial', label: 'Arial' },
  { key: 'merriweather', label: 'Merriweather' },
  { key: 'opendyslexic', label: 'OpenDyslexic' },
];

interface PreviewSettings {
  fontFamily: FontFamily;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
}

const INITIAL: PreviewSettings = {
  fontFamily: DEFAULTS.fontFamily,
  fontSize: DEFAULTS.fontSize,
  lineHeight: DEFAULTS.lineHeight,
  letterSpacing: DEFAULTS.letterSpacing,
};

interface SliderProps {
  id: string;
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

const SettingSlider: React.FC<SliderProps> = ({ id, label, value, display, min, max, step, onChange }) => (
  <div>
    <div className="flex items-baseline justify-between text-sm font-label">
      <label htmlFor={id} className="text-on-surface-variant">{label}</label>
      <span className="font-emphasis tabular-nums text-on-surface">{display}</span>
    </div>
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      aria-valuetext={display}
      onChange={(event) => onChange(Number(event.target.value))}
      className="range-slider mt-0.5"
      style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties}
    />
  </div>
);

/**
 * Mini trang đọc trên trang chủ: một thẻ trắng viền mảnh. Bên trái là cài đặt nằm thẳng trên thẻ,
 * bên phải là trang đọc thu nhỏ (màu theo bảng màu đang chọn) tràn xuống mép dưới thẻ.
 * Thẻ cao cố định; chữ to hơn khung thì trang đọc cuộn bên trong.
 * Dùng chung bảng màu, phông và giới hạn với trang đọc thật. Màu nền là cài đặt thật (đổi theme cả trang web
 * và được lưu); phông, cỡ chữ, khoảng cách chỉ để xem thử, không lưu.
 */
export const ReadingPreviewSection: React.FC = () => {
  const [settings, setSettings] = useState<PreviewSettings>(INITIAL);
  const update = (patch: Partial<PreviewSettings>) => setSettings((current) => ({ ...current, ...patch }));
  // Màu nền lấy từ cài đặt đọc dùng chung: chọn ở đây thì theme cả trang web đổi theo.
  const { settings: display, update: updateDisplay } = useDisplaySettings();
  const themeName = display.theme;
  const theme = THEMES[themeName];

  // Khi cuộn tới: cột cài đặt và trang đọc hiện dần một lần, mỗi khối tự kích hoạt khi vào màn hình.
  const sectionRef = useReveal<HTMLElement>((root) => {
    root.querySelectorAll('[data-reveal]').forEach((el, index) => {
      gsap.from(el, {
        opacity: 0,
        y: 12,
        duration: MOTION.duration,
        delay: index * 0.08,
        ease: MOTION.ease,
        clearProps: CLEAR,
        scrollTrigger: { trigger: el, start: MOTION.start, once: true },
      });
    });
  });

  return (
    <section ref={sectionRef} aria-labelledby="reading-preview-title" className="max-w-7xl mx-auto px-6 lg:px-12 py-16 lg:py-24 w-full">
      <h2
        data-reveal
        id="reading-preview-title"
        className="max-w-3xl font-headline text-4xl sm:text-5xl/heading font-bold leading-heading tracking-display text-on-surface"
      >
        Chỉnh trang đọc cho vừa mắt bạn.
      </h2>

      <div
        data-reveal
        className="mt-10 grid grid-cols-1 lg:grid-cols-[400px_minmax(0,1fr)] lg:h-[500px] overflow-hidden rounded-panel bg-surface-container-lowest transition-shadow duration-200 hover:shadow-ui-float has-[:focus-visible]:shadow-ui-float motion-reduce:transition-none"
      >
        {/* Cột cài đặt: nằm thẳng trên thẻ, không khung riêng */}
        <div className="flex min-h-0 flex-col gap-3 p-6 lg:overflow-y-auto">
          <div>
            <span id="preview-theme-label" className="text-sm font-label text-on-surface-variant">Màu nền</span>
            <div className="mt-2">
              <ThemeDock value={themeName} onChange={(theme) => updateDisplay({ theme })} labelledBy="preview-theme-label" />
            </div>
          </div>

          <fieldset>
            <legend className="text-sm font-label text-on-surface-variant">Phông chữ</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {PREVIEW_FONTS.map(({ key, label }) => {
                const active = settings.fontFamily === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => update({ fontFamily: key })}
                    aria-pressed={active}
                    className={`min-h-[44px] whitespace-nowrap rounded-full px-3 text-sm transition-colors ${
                      active
                        ? 'bg-on-surface text-surface'
                        : 'bg-surface-container-low text-on-surface hover:bg-surface-container dark:hover:bg-white/[0.08]'
                    }`}
                    style={{ fontFamily: FONT_STACKS[key] }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-col gap-1">
            <SettingSlider
              id="preview-font-size"
              label="Cỡ chữ"
              value={settings.fontSize}
              display={`${settings.fontSize}px`}
              min={LIMITS.fontSize[0]}
              max={LIMITS.fontSize[1]}
              step={1}
              onChange={(fontSize) => update({ fontSize })}
            />
            <SettingSlider
              id="preview-line-height"
              label="Khoảng cách dòng"
              value={settings.lineHeight}
              display={settings.lineHeight.toFixed(1)}
              min={LIMITS.lineHeight[0]}
              max={LIMITS.lineHeight[1]}
              step={0.1}
              onChange={(lineHeight) => update({ lineHeight })}
            />
            <SettingSlider
              id="preview-letter-spacing"
              label="Khoảng cách chữ"
              value={settings.letterSpacing}
              display={`${Math.round(settings.letterSpacing * 100)}%`}
              min={LIMITS.letterSpacing[0]}
              max={LIMITS.letterSpacing[1]}
              step={0.005}
              onChange={(letterSpacing) => update({ letterSpacing })}
            />
          </div>
        </div>

        {/* Cột xem trước: trang đọc mini nổi trong thẻ, bo đủ 4 góc, có bóng rõ */}
        <div className="flex h-[380px] min-h-0 flex-col p-6 lg:h-auto lg:py-10 lg:pl-2 lg:pr-10">
          <article
            aria-label="Trang đọc xem trước"
            className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-card shadow-lift transition-colors"
            style={{ backgroundColor: theme.bg, color: theme.fg }}
          >
            <div
              tabIndex={0}
              role="region"
              aria-label="Nội dung xem trước, có thể cuộn"
              className="min-h-0 flex-1 overflow-y-auto px-6 pt-6 pb-6 lg:px-8"
              style={{
                fontFamily: FONT_STACKS[settings.fontFamily],
                fontSize: `${settings.fontSize}px`,
                lineHeight: settings.lineHeight,
                letterSpacing: `${settings.letterSpacing}em`,
                wordSpacing: `${ASSIST_DEFAULTS.wordSpacing}em`,
                scrollbarColor: `${theme.borderStrong} transparent`,
              }}
            >
              <p className="font-strong" style={{ fontSize: '1.2em', lineHeight: 1.4 }}>
                Văn bản sẽ trông như thế này
              </p>
              <p className="mt-4">
                Mỗi người đọc có một nhịp riêng. Chữ to hơn một chút, dòng thưa hơn một chút, nền dịu mắt hơn
                một chút là đủ để việc đọc bớt mệt và dễ theo dõi hơn.
              </p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
};
