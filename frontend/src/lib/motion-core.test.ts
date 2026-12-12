import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { revealPage } from './motion-core';

let changeListener: (() => void) | undefined;
const cancel = vi.fn();
const animate = vi.fn(() => ({ cancel }));
const media = {
  matches: true,
  addEventListener: vi.fn((_event: string, listener: () => void) => { changeListener = listener; }),
  removeEventListener: vi.fn(),
};
const element = { animate } as unknown as HTMLElement;

beforeEach(() => {
  vi.clearAllMocks();
  media.matches = true;
  changeListener = undefined;
  vi.stubGlobal('matchMedia', vi.fn(() => media));
});

afterEach(() => {
  document.documentElement.classList.remove('reduce-motion');
  vi.unstubAllGlobals();
});

it('reveals the page briefly and leaves no animation or listener after cleanup', () => {
  const cleanup = revealPage(element);

  expect(animate).toHaveBeenCalledOnce();
  cleanup?.();
  expect(cancel).toHaveBeenCalledOnce();
  expect(media.removeEventListener).toHaveBeenCalledWith('change', changeListener);
});

it.each(['system', 'settings'])('shows the page immediately when %s reduces motion', (source) => {
  if (source === 'system') media.matches = false;
  else document.documentElement.classList.add('reduce-motion');

  expect(revealPage(element)).toBeUndefined();
  expect(animate).not.toHaveBeenCalled();
});

it('stops an active transition when the system enables reduced motion', () => {
  const cleanup = revealPage(element);
  media.matches = false;
  changeListener?.();
  expect(cancel).toHaveBeenCalledOnce();
  cleanup?.();
});

it('keeps the page visible if the browser cannot animate elements', () => {
  expect(revealPage({} as HTMLElement)).toBeUndefined();
  expect(animate).not.toHaveBeenCalled();
});
