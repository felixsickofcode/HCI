import React from 'react';
import { THEMES } from '../../context/DisplaySettingsProvider';
import type { ThemeName } from '../../lib/api';

/**
 * Hàng chọn màu nền, lấy cảm hứng từ React Bits "Dock" (https://reactbits.dev/components/dock):
 * mẫu màu hình tròn, rê chuột (hoặc Tab tới) thì riêng ô đó to lên và nhích lên trên, tên màu hiện phía trên;
 * chấm nhỏ bên dưới đánh dấu màu đang dùng. Không khay bọc, không viền.
 * Vùng bấm 44px, mẫu màu 32px. Bật giảm chuyển động thì không phóng/nhích.
 */
interface ThemeDockProps {
  value: ThemeName;
  onChange: (theme: ThemeName) => void;
  labelledBy?: string;
}

export const ThemeDock: React.FC<ThemeDockProps> = ({ value, onChange, labelledBy }) => {
  const keys = Object.keys(THEMES) as ThemeName[];

  return (
    <div role="group" aria-labelledby={labelledBy} className="flex flex-wrap items-end gap-x-2 gap-y-10 px-1 pt-10">
      {keys.map((key) => {
        const active = value === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            aria-pressed={active}
            aria-label={THEMES[key].label}
            className="group relative grid h-11 w-11 shrink-0 place-items-center rounded-full focus-visible:outline-none"
          >
            {/* Tên màu hiện phía trên khi rê chuột / Tab tới */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap rounded-control bg-inverse-surface px-2 py-1 text-sm font-label font-emphasis text-inverse-on-surface opacity-0 transition-opacity duration-150 group-first:left-0 group-first:translate-x-0 group-last:left-auto group-last:right-0 group-last:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
            >
              {THEMES[key].label}
            </span>

            {/* Mẫu màu tròn: chỉ ô đang rê chuột to lên và nhích lên */}
            <span
              aria-hidden="true"
              className="block h-8 w-8 rounded-full shadow-[0_2px_6px_-2px_rgb(0_0_0/0.3)] transition-transform duration-150 ease-out group-hover:-translate-y-1.5 group-hover:scale-125 group-focus-visible:-translate-y-1.5 group-focus-visible:scale-125 group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 motion-reduce:group-hover:scale-100 motion-reduce:group-focus-visible:translate-y-0 motion-reduce:group-focus-visible:scale-100"
              style={{ backgroundColor: THEMES[key].swatch.bg }}
            />

            {/* Chấm dưới ô đang chọn */}
            <span
              aria-hidden="true"
              className={`absolute bottom-0 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-on-surface ${active ? 'opacity-100' : 'opacity-0'}`}
            />
          </button>
        );
      })}
    </div>
  );
};
