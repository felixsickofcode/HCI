import type { MutableRefObject } from 'react';
import type { ThemePalette } from '../../../context/DisplaySettingsProvider';

export interface ToolRailItem {
  key: string;
  label: string;
  icon: string;
}

interface ToolRailProps {
  tools: ToolRailItem[];
  activeKey: string | null;
  onPick: (key: string) => void;
  theme: ThemePalette;
  buttonRefs?: MutableRefObject<Record<string, HTMLButtonElement | null>>;
}

// Rail công cụ dọc bên phải (76px): Giao diện / Hỗ trợ đọc / Tóm tắt.
export function ToolRail({ tools, activeKey, onPick, theme, buttonRefs }: ToolRailProps) {
  return (
    <div
      role="toolbar"
      aria-label="Công cụ đọc"
      aria-orientation="vertical"
      className="flex w-[76px] shrink-0 flex-col items-center gap-4 px-3 pt-[18px]"
    >
      {tools.map((tool) => {
        const active = tool.key === activeKey;
        return (
          <button
            key={tool.key}
            type="button"
            ref={(el) => {
              if (buttonRefs) buttonRefs.current[tool.key] = el;
            }}
            onClick={() => onPick(tool.key)}
            aria-pressed={active}
            aria-label={tool.label}
            title={tool.label}
            className="flex h-[52px] w-[52px] items-center justify-center rounded-card transition-all active:scale-95"
            style={{
              backgroundColor: active ? theme.accent : 'transparent',
              color: active ? theme.accentFg : theme.fg,
            }}
          >
            <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
              {tool.icon}
            </span>
          </button>
        );
      })}
    </div>
  );
}
