import React, { useEffect, useRef } from 'react';
import { SPEC_FONT_LABELS, type GlyphFontStyle } from '../../data/phonics/glyphData';
import { Button } from '../common';
import { STROKE_COLORS } from '../../types/phonics';

const BLUE_PALETTES = STROKE_COLORS;

export interface StrokeCustomizerProps {
  isOpen: boolean;
  onClose: () => void;
  strokeColor: string;
  onChangeColor: (color: string) => void;
  speed: number; // 0.5, 1.0, 2.0
  onChangeSpeed: (speed: number) => void;
  strokeWidth: number; // 8 .. 24
  onChangeStrokeWidth: (width: number) => void;
  fontStyle: GlyphFontStyle;
  onChangeFontStyle: (style: GlyphFontStyle) => void;
}

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

const SECTION_LABEL = 'font-label text-base font-strong text-on-surface';
const SCALE_LABELS = 'flex justify-between gap-2 pt-1 font-label text-sm text-on-surface-variant';

export const StrokeCustomizerModal: React.FC<StrokeCustomizerProps> = ({
  isOpen,
  onClose,
  strokeColor,
  onChangeColor,
  speed,
  onChangeSpeed,
  strokeWidth,
  onChangeStrokeWidth,
  fontStyle,
  onChangeFontStyle,
}) => {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Khi mở bảng, đưa focus vào tiêu đề để người dùng bàn phím bắt đầu từ đầu bảng.
  useEffect(() => {
    if (isOpen) headingRef.current?.focus();
  }, [isOpen]);

  if (!isOpen) return null;

  const fontOptions: Array<{ style: 'script' | 'sans' | 'mono'; label: string; selected: boolean }> = [
    { style: 'script', label: SPEC_FONT_LABELS.script, selected: fontStyle === 'script' || fontStyle === 'lexend' },
    { style: 'sans', label: SPEC_FONT_LABELS.sans, selected: fontStyle === 'sans' || fontStyle === 'arial' },
    { style: 'mono', label: SPEC_FONT_LABELS.mono, selected: fontStyle === 'mono' || fontStyle === 'verdana' },
  ];

  const speedFill = ((speed - 0.5) / 1.5) * 100;
  const widthFill = ((strokeWidth - 8) / 16) * 100;

  return (
    <div
      role="region"
      aria-labelledby="stroke-customizer-title"
      className="flex-1 min-h-0 bg-surface-container-lowest p-4 rounded-card border border-outline-variant flex flex-col gap-3 overflow-y-auto select-none animate-ui-enter"
    >
      {/* Tiêu đề & Nút đóng */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-outline-variant">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-card bg-primary-fixed flex items-center justify-center text-primary shrink-0" aria-hidden="true">
            <span className="material-symbols-outlined text-[22px]">palette</span>
          </div>
          <h2
            id="stroke-customizer-title"
            ref={headingRef}
            tabIndex={-1}
            className={`font-label font-strong text-xl text-on-surface leading-snug rounded-control ${FOCUS_RING}`}
          >
            Tuỳ chỉnh nét vẽ
          </h2>
        </div>
        <Button variant="icon" icon="close" onClick={onClose} aria-label="Đóng bảng tuỳ chỉnh nét" />
      </div>

      <div className="space-y-5">
        {/* A. 5 Ô TRÒN CHỌN MÀU NÉT */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-x-2 mb-2">
            <span className={SECTION_LABEL}>Màu sắc nét</span>
            <span className="font-label text-sm font-strong text-primary">
              {BLUE_PALETTES.find((p) => p.hex.toLowerCase() === strokeColor.toLowerCase())?.label || 'Tùy chỉnh'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Màu sắc nét vẽ">
            {BLUE_PALETTES.map((palette) => {
              const isSelected = palette.hex.toLowerCase() === strokeColor.toLowerCase();
              return (
                <button
                  key={palette.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={palette.label}
                  onClick={() => onChangeColor(palette.hex)}
                  title={palette.label}
                  style={{ backgroundColor: palette.hex }}
                  className={`w-11 h-11 rounded-full flex items-center justify-center text-white transition-ui active:scale-press ${FOCUS_RING} ${
                    isSelected
                      ? 'ring-2 ring-primary ring-offset-2 ring-offset-surface-container-lowest'
                      : 'hover:ring-2 hover:ring-outline-variant hover:ring-offset-2 hover:ring-offset-surface-container-lowest'
                  }`}
                >
                  {isSelected && (
                    <span className="material-symbols-outlined text-[20px] font-bold" aria-hidden="true">check</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* B. THANH TRƯỢT TỐC ĐỘ VẼ */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <span className={SECTION_LABEL}>Tốc độ vẽ mẫu</span>
            <span className="font-label text-sm font-strong text-primary">
              {speed === 0.5 ? '0.5x Chậm' : speed === 2.0 ? '2.0x Nhanh' : '1.0x Chuẩn'}
            </span>
          </div>
          <input
            type="range"
            min="0.5"
            max="2.0"
            step="0.5"
            value={speed}
            onChange={(e) => onChangeSpeed(parseFloat(e.target.value))}
            style={{ '--fill': `${speedFill}%` } as React.CSSProperties}
            className={`range-slider mt-1 ${FOCUS_RING}`}
            aria-label="Tốc độ vẽ mẫu"
          />
          <div className={SCALE_LABELS}>
            <span>0.5x Chậm</span>
            <span>1.0x Chuẩn</span>
            <span>2.0x Nhanh</span>
          </div>
        </div>

        {/* C. THANH TRƯỢT ĐỘ DÀY NÉT */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <span className={SECTION_LABEL}>Độ dày nét bút</span>
            <span className="font-label text-sm font-strong text-primary">{strokeWidth}px</span>
          </div>
          <input
            type="range"
            min="8"
            max="24"
            step="1"
            value={strokeWidth}
            onChange={(e) => onChangeStrokeWidth(parseInt(e.target.value, 10))}
            style={{ '--fill': `${widthFill}%` } as React.CSSProperties}
            className={`range-slider mt-1 ${FOCUS_RING}`}
            aria-label="Độ dày nét bút"
          />
          <div className={SCALE_LABELS}>
            <span>Mảnh 8px</span>
            <span>Vừa 14px</span>
            <span>Đậm 24px</span>
          </div>
        </div>

        {/* D. MENU 4 KIỂU FONT */}
        <div>
          <span className={`${SECTION_LABEL} block mb-2`}>Kiểu hiển thị chữ mẫu</span>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2" role="radiogroup" aria-label="Kiểu hiển thị chữ">
            {fontOptions.map((option) => (
              <button
                key={option.style}
                type="button"
                role="radio"
                aria-checked={option.selected}
                onClick={() => onChangeFontStyle(option.style)}
                className={`min-h-[44px] px-3 py-2 rounded-card flex items-center justify-between gap-2 font-label text-base text-left leading-snug transition-ui active:scale-press ${FOCUS_RING} ${
                  option.selected
                    ? 'bg-primary-fixed text-on-primary-fixed font-strong ring-2 ring-primary'
                    : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container dark:hover:bg-white/[0.08] hover:text-on-surface'
                }`}
              >
                <span>{option.label}</span>
                {option.selected && (
                  <span className="material-symbols-outlined text-[20px] text-primary shrink-0" aria-hidden="true">check</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* NÚT HOÀN TẤT TUỲ CHỈNH */}
      <Button
        variant="primary-solid"
        size="lg"
        icon="check_circle"
        iconPosition="left"
        onClick={onClose}
        className="w-full mt-auto"
      >
        Hoàn tất tuỳ chỉnh nét
      </Button>
    </div>
  );
};
