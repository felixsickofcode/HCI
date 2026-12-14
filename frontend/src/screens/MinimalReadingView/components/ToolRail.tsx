import type { MutableRefObject } from 'react';
import { Button } from '../../../components/common';

export interface ToolRailItem {
  key: string;
  label: string;
  icon: string;
  opensDialog?: boolean;
}

interface ToolRailProps {
  tools: ToolRailItem[];
  activeKey: string | null;
  onPick: (key: string, trigger: HTMLButtonElement) => void;
  buttonRefs?: MutableRefObject<Record<string, HTMLButtonElement | null>>;
  ariaLabel?: string;
}

// Rail công cụ dọc bên phải (76px).
export function ToolRail({ tools, activeKey, onPick, buttonRefs, ariaLabel = 'Công cụ đọc' }: ToolRailProps) {
  return (
    <div
      role="toolbar"
      aria-label={ariaLabel}
      aria-orientation="vertical"
      className="flex w-[76px] shrink-0 flex-col items-center gap-4 px-3 pt-[18px]"
    >
      {tools.map((tool) => {
        const active = tool.key === activeKey;
        return (
          <Button
            key={tool.key}
            type="button"
            variant="ghost"
            size="sm"
            ref={(el) => {
              if (buttonRefs) buttonRefs.current[tool.key] = el;
            }}
            onClick={(event) => onPick(tool.key, event.currentTarget)}
            aria-pressed={tool.opensDialog ? undefined : active}
            aria-haspopup={tool.opensDialog ? 'dialog' : undefined}
            aria-label={tool.label}
            title={tool.label}
            className="h-[52px] w-[52px] !rounded-card !p-0 !text-on-surface active:scale-95 aria-pressed:!bg-primary aria-pressed:!text-on-primary"
          >
            <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
              {tool.icon}
            </span>
          </Button>
        );
      })}
    </div>
  );
}
