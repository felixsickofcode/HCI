import type { CSSProperties, ReactNode } from 'react';

interface ReaderSliderProps {
  label: string;
  value: number;
  display: ReactNode;
  min: number;
  max: number;
  step: number;
  ariaLabel: string;
  ariaValueText?: string;
  onChange: (v: number) => void;
}

// Thanh trượt của trang đọc, cùng kiểu với trang chủ (.range-slider trong index.css, kiểu shadcn):
// nhãn 14px màu chữ phụ, giá trị bên phải, phần đã kéo tô màu nhấn của theme.
export function ReaderSlider({ label, value, display, min, max, step, ariaLabel, ariaValueText, onChange }: ReaderSliderProps) {
  return (
    <label className="block">
      <span className="mb-1 flex items-baseline justify-between font-label text-sm text-on-surface-variant">
        <span>{label}</span>
        <span className="font-strong tabular-nums text-on-surface">{display}</span>
      </span>
      <input
        type="range"
        className="range-slider"
        style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel}
        aria-valuetext={ariaValueText}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}
