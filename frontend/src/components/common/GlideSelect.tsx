import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

export interface GlideSelectOption {
  value: string;
  label: string;
  icon?: string;
  image?: string;
  description?: string;
  meta?: string;
}

export interface GlideSelectProps {
  id?: string;
  value: string;
  options: GlideSelectOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  disabled?: boolean;
  /** 'auto' chọn hướng và chiều cao menu theo chỗ trống trong màn hình. */
  placement?: 'bottom' | 'top' | 'auto';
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

const GLIDE_EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';

const GlideSelectVisual: React.FC<{ option: GlideSelectOption; compact?: boolean; trigger?: boolean }> = ({ option, compact, trigger }) => {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  if (!option.image && !option.icon) return null;
  const dimensions = compact ? 'h-6 w-6' : trigger ? 'h-[40px] w-[32px]' : 'h-[50px] w-[40px]';
  return <span aria-hidden="true" className={`flex shrink-0 items-center justify-center overflow-hidden rounded-control bg-surface-container-low text-on-surface ${dimensions}`}>
    {option.image && failedImage !== option.image
      ? <img src={option.image} alt="" width={40} height={50} decoding="async" loading={trigger ? 'eager' : 'lazy'}
          className="h-full w-full object-cover" onError={() => setFailedImage(option.image!)} />
      : <span className={`material-symbols-outlined ${compact ? 'text-[18px]' : 'text-[22px]'}`}>{option.icon || 'image'}</span>}
  </span>;
};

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
  const labelRef = useRef<HTMLSpanElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const snapHighlightRef = useRef(true);
  const scrubbingRef = useRef(false);
  const scrubStartYRef = useRef(0);
  const scrubMovedRef = useRef(false);

  const [open, setOpen] = useState(false);
  const [instantClose, setInstantClose] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [menuGeometry, setMenuGeometry] = useState<{ side: 'bottom' | 'top'; maxHeight: number }>({ side: 'bottom', maxHeight: 256 });
  const [highlightStyle, setHighlightStyle] = useState<{ top: number; height: number; visible: boolean; snap: boolean }>({
    top: 0,
    height: 0,
    visible: false,
    snap: true,
  });

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;
  const displayLabel = selectedOption?.label ?? placeholder;
  const hasSelectedDetails = Boolean(selectedOption?.image || selectedOption?.icon || selectedOption?.meta);
  const isDisabled = disabled || options.length === 0;
  const popOutDuration = Math.round((popDuration * 2) / 3);

  const measureHighlight = useCallback((index: number, snap = false) => {
    const el = optionRefs.current[index];
    if (!el) {
      setHighlightStyle((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    setHighlightStyle({
      top: el.offsetTop,
      height: el.offsetHeight,
      visible: true,
      snap,
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    const targetIdx = activeIndex >= 0 ? activeIndex : selectedIndex >= 0 ? selectedIndex : 0;
    const snap = snapHighlightRef.current;
    snapHighlightRef.current = false;
    measureHighlight(targetIdx, snap);
  }, [open, activeIndex, selectedIndex, options.length, measureHighlight]);

  useLayoutEffect(() => {
    if (!open || placement !== 'auto') return;
    const measureMenu = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const above = Math.max(0, rect.top - 16);
      const below = Math.max(0, window.innerHeight - rect.bottom - 16);
      const desired = Math.min(480, listRef.current?.scrollHeight || 256);
      const side = below >= desired || below >= above ? 'bottom' : 'top';
      const maxHeight = Math.max(44, Math.min(480, (side === 'bottom' ? below : above) - 12));
      setMenuGeometry(previous => previous.side === side && previous.maxHeight === maxHeight ? previous : { side, maxHeight });
    };
    measureMenu();
    window.addEventListener('resize', measureMenu);
    window.addEventListener('scroll', measureMenu, true);
    return () => {
      window.removeEventListener('resize', measureMenu);
      window.removeEventListener('scroll', measureMenu, true);
    };
  }, [open, placement, options.length]);

  // Đóng khi bấm ra ngoài hoặc nhấn Esc.
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setInstantClose(false);
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setInstantClose(true);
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
    snapHighlightRef.current = true;
    setInstantClose(false);
    setActiveIndex(initial);
    setOpen(true);
  };

  const triggerLabelSwap = () => {
    const el = labelRef.current;
    if (!el || typeof el.animate !== 'function') return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    el.animate(
      [
        { opacity: 0.55, filter: 'blur(2px)' },
        { opacity: 1, filter: 'blur(0px)' },
      ],
      { duration: 160, easing: 'ease' },
    );
  };

  const selectAt = (index: number, viaKey = false) => {
    const chosen = options[index];
    if (!chosen) return;
    const changed = chosen.value !== value;
    onChange(chosen.value);
    if (changed && !viaKey) {
      triggerLabelSwap();
    }
    setInstantClose(true);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const findOptionIndexAtY = (clientY: number): number => {
    for (let i = 0; i < options.length; i += 1) {
      const el = optionRefs.current[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (clientY >= rect.top && clientY <= rect.bottom) return i;
    }
    return -1;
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
      optionRefs.current[0]?.scrollIntoView?.({ block: 'nearest' });
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveIndex(options.length - 1);
      optionRefs.current[options.length - 1]?.scrollIntoView?.({ block: 'nearest' });
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const idx = activeIndex >= 0 ? activeIndex : selectedIndex >= 0 ? selectedIndex : 0;
      selectAt(idx, true);
    } else if (event.key === 'Tab') {
      setInstantClose(true);
      setOpen(false);
    }
  };

  const isCompact = size === 'compact';
  const resolvedPlacement = placement === 'auto' ? menuGeometry.side : placement;
  const menuPositionClass =
    resolvedPlacement === 'top'
      ? 'bottom-full mb-1.5 origin-bottom-left'
      : 'top-full mt-1.5 origin-top-left';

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
        aria-describedby={hasSelectedDetails ? `${triggerId}-current` : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={open && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined}
        disabled={isDisabled}
        title={title ?? displayLabel}
        onClick={() => {
          if (open) {
            setInstantClose(false);
            setOpen(false);
          } else {
            openMenu();
          }
        }}
        style={{
          transitionTimingFunction: GLIDE_EASE,
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-control bg-surface-container hover:bg-surface-container-high aria-expanded:bg-surface-container-high dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:aria-expanded:bg-white/[0.12] text-left font-label text-on-surface transition-[background-color,transform] duration-150 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING} ${
          isCompact
            ? 'min-h-[36px] px-2.5 py-1.5 text-sm font-emphasis'
            : 'min-h-[44px] px-3.5 py-2.5 text-base'
        }`}
      >
        <span className={`flex min-w-0 items-center ${hasSelectedDetails ? 'gap-[12px]' : 'gap-3'}`}>
          {selectedOption && <GlideSelectVisual option={selectedOption} compact={isCompact} trigger />}
          <span ref={labelRef} className="min-w-0">
            <span className={`block ${hasSelectedDetails ? 'break-words font-emphasis' : 'truncate'}`}>{displayLabel}</span>
            {selectedOption?.meta && <span className="mt-0.5 block text-sm font-normal leading-relaxed text-on-surface-variant">{selectedOption.meta}</span>}
          </span>
        </span>
        <span
          aria-hidden="true"
          style={{ transitionTimingFunction: GLIDE_EASE }}
          className={`material-symbols-outlined shrink-0 text-outline transition-transform duration-200 motion-reduce:transition-none ${
            isCompact ? 'text-[18px]' : 'text-[20px]'
          } ${open === (resolvedPlacement === 'top') ? 'rotate-180' : 'rotate-0'}`}
        >
          expand_more
        </span>
      </button>
      {hasSelectedDetails && <span id={`${triggerId}-current`} className="sr-only">{displayLabel}{selectedOption?.meta ? `, ${selectedOption.meta}` : ''}</span>}

      {/* Menu bung từ góc (popDuration) kèm dải nền trượt mượt (glideDuration) theo React Bits Glide Select */}
      <div
        id={listboxId}
        role="listbox"
        aria-label={ariaLabel}
        aria-hidden={!open}
        style={{
          transitionDuration: open ? `${popDuration}ms` : instantClose ? '0ms' : `${popOutDuration}ms`,
          transitionTimingFunction: GLIDE_EASE,
        }}
        className={`absolute left-0 z-[70] min-w-full w-max max-w-[min(320px,86vw)] rounded-card border border-outline-variant bg-surface-container-lowest p-1 shadow-ui-float transition-[transform,opacity] motion-reduce:transition-none ${menuPositionClass} ${
          open
            ? 'pointer-events-auto scale-100 opacity-100'
            : 'pointer-events-none scale-95 opacity-0'
        }`}
        onMouseLeave={() => {
          if (!scrubbingRef.current && !rememberPosition) {
            setHighlightStyle((prev) => ({ ...prev, visible: false }));
          }
        }}
      >
        <div
          ref={listRef}
          style={placement === 'auto' ? { maxHeight: menuGeometry.maxHeight } : undefined}
          className="relative grid gap-px max-h-64 overflow-y-auto overscroll-contain"
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            scrubbingRef.current = true;
            scrubStartYRef.current = event.clientY;
            scrubMovedRef.current = false;
          }}
          onPointerMove={(event) => {
            if (!scrubbingRef.current) return;
            if (Math.abs(event.clientY - scrubStartYRef.current) > 4) {
              scrubMovedRef.current = true;
            }
            if (!scrubMovedRef.current) return;
            const idx = findOptionIndexAtY(event.clientY);
            if (idx >= 0 && idx !== activeIndex) {
              setActiveIndex(idx);
              measureHighlight(idx, false);
            }
          }}
          onPointerUp={(event) => {
            if (!scrubbingRef.current) return;
            const didScrub = scrubMovedRef.current;
            scrubbingRef.current = false;
            scrubMovedRef.current = false;
            if (!didScrub) return;
            const idx = findOptionIndexAtY(event.clientY);
            if (idx >= 0) {
              selectAt(idx, false);
            }
          }}
          onPointerCancel={() => {
            scrubbingRef.current = false;
            scrubMovedRef.current = false;
          }}
        >
          {/* Dải highlight trượt mượt giữa các dòng (cubic-bezier 0.23, 1, 0.32, 1) */}
          <div
            aria-hidden="true"
            style={{
              transform: `translateY(${highlightStyle.top}px)`,
              height: `${highlightStyle.height}px`,
              opacity: highlightStyle.visible ? 1 : 0,
              transitionProperty: 'transform, height, opacity',
              transitionDuration: highlightStyle.snap ? '0ms, 0ms, 150ms' : `${glideDuration}ms, ${glideDuration}ms, 150ms`,
              transitionTimingFunction: `${GLIDE_EASE}, ${GLIDE_EASE}, ease`,
            }}
            className="pointer-events-none absolute inset-x-0 top-0 rounded-control bg-surface-container-high dark:bg-white/[0.12] motion-reduce:transition-none"
          />

          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isHighlighted = activeIndex === index;
            const hasDetails = Boolean(option.image || option.icon || option.description || option.meta);
            return (
              <button
                key={option.value || `__empty_${index}`}
                id={`${listboxId}-opt-${index}`}
                ref={(el) => {
                  optionRefs.current[index] = el;
                }}
                type="button"
                role="option"
                aria-label={option.label}
                aria-describedby={[
                  option.description ? `${listboxId}-description-${index}` : '',
                  option.meta ? `${listboxId}-meta-${index}` : '',
                ].filter(Boolean).join(' ') || undefined}
                aria-selected={isSelected}
                tabIndex={-1}
                onMouseEnter={() => {
                  setActiveIndex(index);
                  measureHighlight(index, false);
                }}
                onClick={(event) => {
                  if (open) {
                    selectAt(index, event.detail === 0);
                  }
                }}
                className={`relative z-10 flex w-full min-h-[44px] items-center justify-between rounded-control text-left font-label text-sm leading-snug transition-colors duration-150 ${hasDetails ? 'flex-wrap gap-[12px] px-[12px] py-[8px]' : 'gap-3 px-3 py-2'} ${
                  isSelected
                    ? `${hasDetails ? 'bg-primary-fixed' : highlightStyle.visible ? '' : 'bg-surface-container-low dark:bg-white/[0.06]'} font-strong text-on-surface`
                    : isHighlighted
                    ? 'font-normal text-on-surface'
                    : 'font-normal text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span className={`flex min-w-0 items-center ${hasDetails ? 'basis-[min(12em,100%)] grow gap-[12px]' : 'gap-3'}`}>
                  <GlideSelectVisual option={option} compact={isCompact} />
                  <span className="min-w-0">
                    <span className={`block ${hasDetails ? 'break-words text-base font-emphasis' : 'truncate'}`}>{option.label}</span>
                    {option.description && <span id={`${listboxId}-description-${index}`}
                      className="mt-0.5 block break-words text-sm font-normal leading-relaxed text-on-surface-variant">{option.description}</span>}
                  </span>
                </span>
                <span className={`flex shrink-0 items-center ${hasDetails ? 'ml-auto gap-[8px]' : 'gap-2'}`}>
                  {option.meta && <span id={`${listboxId}-meta-${index}`} className="whitespace-nowrap text-sm font-normal tabular-nums text-on-surface-variant">{option.meta}</span>}
                  {(isSelected || option.meta) && (
                    <span
                      aria-hidden="true"
                      className={`material-symbols-outlined shrink-0 text-[18px] text-primary ${option.meta ? 'inline-flex h-[20px] w-[20px] items-center justify-center' : ''}`}
                    >
                      {isSelected ? 'check' : ''}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
