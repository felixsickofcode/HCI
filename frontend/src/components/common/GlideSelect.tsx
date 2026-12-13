import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

export interface GlideSelectOption {
  value: string;
  label: string;
}

export interface GlideSelectProps {
  id?: string;
  value: string;
  options: GlideSelectOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  disabled?: boolean;
  /** Hướng mở menu (mặc định mở xuống; dùng 'top' cho thanh nổi ở đáy màn hình). */
  placement?: 'bottom' | 'top';
  size?: 'default' | 'compact';
  title?: string;
  className?: string;
  /** Thời gian bung menu (ms), mặc định 180ms theo mẫu Glide Select. */
  popDuration?: number;
  /** Thời gian dải highlight trượt giữa các dòng (ms), mặc định 220ms. */
  glideDuration?: number;
  /** Giữ vị trí highlight ở dòng cuối con trỏ rời đi để lần vào lại trượt từ đó. */
  rememberPosition?: boolean;
}

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * Ô chọn thả xuống theo micro-interaction Glide Select (React Bits):
 * menu bung mượt từ góc và dải nền chọn trượt mượt theo con trỏ / bàn phím.
 */
export const GlideSelect: React.FC<GlideSelectProps> = ({
  id,
  value,
  options,
  onChange,
  ariaLabel,
  placeholder = 'Chọn...',
  disabled = false,
  placement = 'bottom',
  size = 'default',
  title,
  className = '',
  popDuration = 180,
  glideDuration = 220,
  rememberPosition = true,
}) => {
  const generatedId = useId();
  const triggerId = id ?? generatedId;
  const listboxId = `${triggerId}-listbox`;

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [highlightStyle, setHighlightStyle] = useState<{ top: number; height: number; visible: boolean }>({
    top: 0,
    height: 0,
    visible: false,
  });

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;
  const displayLabel = selectedOption?.label ?? placeholder;
  const isDisabled = disabled || options.length === 0;

  const measureHighlight = useCallback((index: number) => {
    const el = optionRefs.current[index];
    if (!el) {
      setHighlightStyle((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    setHighlightStyle({
      top: el.offsetTop,
      height: el.offsetHeight,
      visible: true,
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    const targetIdx = activeIndex >= 0 ? activeIndex : selectedIndex >= 0 ? selectedIndex : 0;
    measureHighlight(targetIdx);
  }, [open, activeIndex, selectedIndex, options.length, measureHighlight]);

  // Đóng khi bấm ra ngoài hoặc nhấn Esc.
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const openMenu = () => {
    if (isDisabled) return;
    const initial = selectedIndex >= 0 ? selectedIndex : 0;
    setActiveIndex(initial);
    setOpen(true);
  };

  const selectAt = (index: number) => {
    const chosen = options[index];
    if (!chosen) return;
    onChange(chosen.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (isDisabled) return;
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openMenu();
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => {
        const next = prev < 0 ? 0 : (prev + 1) % options.length;
        optionRefs.current[next]?.scrollIntoView?.({ block: 'nearest' });
        return next;
      });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => {
        const next = prev <= 0 ? options.length - 1 : prev - 1;
        optionRefs.current[next]?.scrollIntoView?.({ block: 'nearest' });
        return next;
      });
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const idx = activeIndex >= 0 ? activeIndex : selectedIndex >= 0 ? selectedIndex : 0;
      selectAt(idx);
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  const isCompact = size === 'compact';
  const menuPositionClass =
    placement === 'top'
      ? 'bottom-full mb-2 origin-bottom-left'
      : 'top-full mt-2 origin-top-left';

  return (
    <div
      ref={rootRef}
      className={`relative ${className}`}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={open && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined}
        disabled={isDisabled}
        title={title ?? displayLabel}
        onClick={() => (open ? setOpen(false) : openMenu())}
        className={`flex w-full items-center justify-between gap-2 rounded-control border border-outline-variant text-left font-label text-on-surface transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING} ${
          isCompact
            ? 'min-h-[36px] bg-surface-container-low hover:bg-surface-container dark:hover:bg-white/[0.08] px-2.5 py-1.5 text-sm font-emphasis'
            : 'min-h-[44px] bg-surface-container-lowest hover:bg-surface-container-low dark:hover:bg-white/[0.08] px-3.5 py-2.5 text-base'
        } ${open ? 'border-primary ring-2 ring-primary/20' : ''}`}
      >
        <span className="min-w-0 truncate">{displayLabel}</span>
        <span
          aria-hidden="true"
          className={`material-symbols-outlined shrink-0 text-on-surface-variant transition-transform duration-200 motion-reduce:transition-none ${
            isCompact ? 'text-[18px]' : 'text-[20px]'
          } ${open ? 'rotate-180 text-primary' : ''}`}
        >
          expand_more
        </span>
      </button>

      {/* Menu bung từ góc (popDuration) kèm dải nền trượt mượt (glideDuration) */}
      <div
        id={listboxId}
        role="listbox"
        aria-label={ariaLabel}
        aria-hidden={!open}
        style={{ transitionDuration: `${popDuration}ms` }}
        className={`absolute left-0 z-[70] min-w-full w-max max-w-[min(320px,86vw)] rounded-card border border-outline-variant bg-surface-container-lowest p-1.5 shadow-ui-float transition-[transform,opacity] ease-out motion-reduce:transition-none ${menuPositionClass} ${
          open
            ? 'pointer-events-auto scale-100 opacity-100'
            : 'pointer-events-none scale-95 opacity-0'
        }`}
        onMouseLeave={() => {
          if (!rememberPosition) {
            setHighlightStyle((prev) => ({ ...prev, visible: false }));
          }
        }}
      >
        <div ref={listRef} className="relative max-h-64 overflow-y-auto">
          {/* Dải highlight trượt giữa các dòng theo quy định hover của DESIGN.md */}
          <div
            aria-hidden="true"
            style={{
              transform: `translateY(${highlightStyle.top}px)`,
              height: `${highlightStyle.height}px`,
              opacity: highlightStyle.visible ? 1 : 0,
              transitionDuration: `${glideDuration}ms`,
            }}
            className="pointer-events-none absolute inset-x-0 top-0 rounded-control bg-surface-container-low dark:bg-white/[0.08] transition-[transform,height,opacity] ease-out motion-reduce:transition-none"
          />

          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isHighlighted = activeIndex === index;
            return (
              <button
                key={option.value || `__empty_${index}`}
                id={`${listboxId}-opt-${index}`}
                ref={(el) => {
                  optionRefs.current[index] = el;
                }}
                type="button"
                role="option"
                aria-selected={isSelected}
                tabIndex={-1}
                onMouseEnter={() => {
                  setActiveIndex(index);
                  measureHighlight(index);
                }}
                onClick={() => selectAt(index)}
                className={`relative z-10 flex w-full min-h-[44px] items-center justify-between gap-3 rounded-control px-3 py-2 text-left font-label text-sm leading-snug transition-colors ${
                  isSelected
                    ? 'font-strong text-on-surface'
                    : isHighlighted
                    ? 'font-normal text-on-surface'
                    : 'font-normal text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span className="min-w-0 truncate">{option.label}</span>
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined shrink-0 text-[18px] text-primary"
                  >
                    check
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
