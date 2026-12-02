import { useCallback, useLayoutEffect, type RefObject } from 'react';
import type { WordSelection } from '../../lib/assist';
import { rangeRect } from '../../lib/text-selection';

const MARGIN = 12;
const GAP = 8;
const POPOVER_WIDTH = 390;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, Math.max(min, max)));

/** Re-measure async content without moving focus or scrolling the document. */
export function useWordPopoverPosition(
  selection: WordSelection,
  dialogRef: RefObject<HTMLDivElement | null>,
  bodyRef: RefObject<HTMLDivElement | null>,
  contentRef: RefObject<HTMLDivElement | null>,
  readingAreaRef?: RefObject<HTMLElement | null>,
) {
  const measure = useCallback(() => {
    const dialog = dialogRef.current;
    const body = bodyRef.current;
    if (!dialog || !body) return;
    const viewport = window.visualViewport;
    const visible = {
      left: (viewport?.offsetLeft ?? 0) + MARGIN,
      top: (viewport?.offsetTop ?? 0) + MARGIN,
      right: (viewport?.offsetLeft ?? 0) + (viewport?.width ?? window.innerWidth) - MARGIN,
      bottom: (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight) - MARGIN,
    };
    let bounds = { ...visible };
    const area = readingAreaRef?.current?.getBoundingClientRect();
    if (area && area.width > 0 && area.height > 0) {
      bounds = {
        left: Math.max(visible.left, area.left + MARGIN), top: Math.max(visible.top, area.top + MARGIN),
        right: Math.min(visible.right, area.right - MARGIN), bottom: Math.min(visible.bottom, area.bottom - MARGIN),
      };
    }
    dialog.style.width = `${Math.max(1, Math.min(POPOVER_WIDTH, bounds.right - bounds.left))}px`;
    const chromeHeight = dialog.offsetHeight - body.offsetHeight;
    const naturalHeight = Math.max(1, chromeHeight + body.scrollHeight);
    // Fall back to the viewport if an exceptionally short reader cannot hold controls.
    if (bounds.bottom - bounds.top < Math.min(naturalHeight, chromeHeight + 80)) bounds = visible;
    const width = Math.max(1, Math.min(POPOVER_WIDTH, bounds.right - bounds.left));
    dialog.style.width = `${width}px`;
    let anchor = selection.rect;
    try { anchor = rangeRect(selection.segmentId, selection.start, selection.end) ?? anchor; }
    catch { /* A detached range can still use the original selection rectangle. */ }
    const above = Math.max(0, Math.min(anchor.top, bounds.bottom) - GAP - bounds.top);
    const below = Math.max(0, bounds.bottom - Math.max(anchor.bottom, bounds.top) - GAP);
    let placement = below >= naturalHeight ? 'bottom' : above >= naturalHeight ? 'top' : above > below ? 'top' : 'bottom';
    let available = placement === 'top' ? above : below;
    if (available < Math.min(naturalHeight, chromeHeight + 80)) {
      placement = 'overlay';
      available = Math.max(1, bounds.bottom - bounds.top);
    }
    const height = Math.min(naturalHeight, available);
    const top = placement === 'top' ? anchor.top - GAP - height : placement === 'bottom' ? anchor.bottom + GAP : bounds.top;
    dialog.style.maxHeight = `${available}px`;
    dialog.style.left = `${clamp(anchor.left, bounds.left, bounds.right - width)}px`;
    dialog.style.top = `${clamp(top, bounds.top, bounds.bottom - height)}px`;
    dialog.style.visibility = 'visible';
    dialog.dataset.placement = placement;
    dialog.dataset.moreBelow = String(body.scrollTop + body.clientHeight < body.scrollHeight - 2);
  }, [selection, dialogRef, bodyRef, readingAreaRef]);

  useLayoutEffect(() => { measure(); });
  useLayoutEffect(() => {
    const body = bodyRef.current;
    const updateHint = () => {
      if (body && dialogRef.current) dialogRef.current.dataset.moreBelow = String(body.scrollTop + body.clientHeight < body.scrollHeight - 2);
    };
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    for (const element of [dialogRef.current, contentRef.current, readingAreaRef?.current]) if (element) observer?.observe(element);
    body?.addEventListener('scroll', updateHint, { passive: true });
    window.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('scroll', measure);
    document.fonts?.addEventListener('loadingdone', measure);
    return () => {
      observer?.disconnect();
      body?.removeEventListener('scroll', updateHint);
      window.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('scroll', measure);
      document.fonts?.removeEventListener('loadingdone', measure);
    };
  }, [measure, dialogRef, bodyRef, contentRef, readingAreaRef]);
}
