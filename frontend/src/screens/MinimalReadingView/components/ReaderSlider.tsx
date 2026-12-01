import type { ReactNode } from 'react';

interface ReaderSliderProps {
  label: string;
  value: number;
  display: ReactNode;
  min: number;
  max: number;
  step: number;
  accent: string;
  muted: string;
  ink: string;
  ariaLabel: string;
  ariaValueText?: string;
  onChange: (v: number) => void;
}

// Thanh trượt theo mẫu "LexiEase Trang đọc": nhãn 13px muted, giá trị bên phải, accent màu chủ đạo.
export function ReaderSlider({
  label,
  value,
  display,
  min,
  max,
  step,
  accent,
  muted,
  ink,
  ariaLabel,
  ariaValueText,
  onChange,
}: ReaderSliderProps) {
  return (
    <label className="block">
      <span className="mb-1 flex items-baseline justify-between font-label text-[13px]" style={{ color: muted }}>
        <span>{label}</span>
        <span className="font-semibold" style={{ color: ink }}>{display}</span>
      </span>
      <input
        type="range"
        className="h-7 w-full"
        style={{ accentColor: accent }}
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
