import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { ActiveSpeechTarget, SpeakMode } from '../lib/vocabulary-speech';
import type { VocabularyId } from '../types/vocabulary';
import { useVocabularySpeech } from './useVocabularySpeech';

const controllers = vi.hoisted(() => [] as Array<{ destroy: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }>);
vi.mock('../lib/speech', () => ({ isSpeechSupported: () => true }));
vi.mock('../lib/vocabulary-speech', () => ({
  VocabularyPronouncer: class {
    private onChange: (target: ActiveSpeechTarget | null) => void;
    destroy = vi.fn();
    stop = vi.fn(() => this.onChange(null));
    constructor(onChange: (target: ActiveSpeechTarget | null) => void) {
      this.onChange = onChange;
      controllers.push(this);
    }
    speak(entryId: VocabularyId, _text: string, mode: SpeakMode) { this.onChange({ entryId, mode }); }
  },
}));

it('stops speech and clears the active target when switching accounts or leaving the page', () => {
  const { result, rerender, unmount } = renderHook(({ scope }) => useVocabularySpeech(scope), { initialProps: { scope: 'user:1' } });
  act(() => result.current.speak(7, 'sinh học', 'slow'));
  expect(result.current.active).toEqual({ entryId: 7, mode: 'slow' });
  rerender({ scope: 'user:2' });
  expect(controllers[0].destroy).toHaveBeenCalledOnce();
  expect(result.current.active).toBeNull();
  rerender({ scope: 'user:1' });
  expect(result.current.active).toBeNull();
  act(() => result.current.speak(8, 'quang hợp', 'normal'));
  act(() => result.current.stop());
  expect(result.current.active).toBeNull();
  unmount();
  expect(controllers[2].destroy).toHaveBeenCalledOnce();
});
