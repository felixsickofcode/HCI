import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthContext, type AuthContextValue } from './auth-context';
import { getAppVolume } from '../lib/audio-volume';
import { DisplaySettingsProvider, useDisplaySettings } from './DisplaySettingsProvider';

const guest: AuthContextValue = {
  user: null, token: null, isLoading: false,
  login: async () => {}, register: async () => {}, logout: () => {},
};

const wrapper = ({ children }: { children: ReactNode }) => (
  <AuthContext.Provider value={guest}>
    <DisplaySettingsProvider>{children}</DisplaySettingsProvider>
  </AuthContext.Provider>
);

describe('DisplaySettingsProvider sound and motion settings', () => {
  beforeEach(() => localStorage.removeItem('display-settings'));

  it('stores speech preferences and ignores unsupported rates', () => {
    const { result } = renderHook(() => useDisplaySettings(), { wrapper });
    expect(result.current.settings.speech).toEqual({ voiceUri: '', rate: 1, volume: 1 });

    act(() => result.current.update({ speech: { rate: 1.2 } }));
    act(() => result.current.update({ speech: { voiceUri: 'vi-voice' } }));
    act(() => result.current.update({ speech: { volume: 0.4 } }));
    expect(result.current.settings.speech).toEqual({ voiceUri: 'vi-voice', rate: 1.2, volume: 0.4 });
    expect(JSON.parse(localStorage.getItem('display-settings') ?? '{}').speech).toEqual({ voiceUri: 'vi-voice', rate: 1.2, volume: 0.4 });
    expect(getAppVolume()).toBe(0.4);

    act(() => result.current.update({ speech: { rate: 3 } }));
    expect(result.current.settings.speech.rate).toBe(1);
  });

  it('keeps speech and reduced motion when the reading panel resets its defaults', () => {
    const { result } = renderHook(() => useDisplaySettings(), { wrapper });
    act(() => result.current.update({ fontSize: 26, reduceMotion: true, speech: { rate: 0.8 } }));
    act(() => result.current.reset());

    expect(result.current.settings.fontSize).toBe(19);
    expect(result.current.settings.reduceMotion).toBe(true);
    expect(result.current.settings.speech.rate).toBe(0.8);
  });
});
