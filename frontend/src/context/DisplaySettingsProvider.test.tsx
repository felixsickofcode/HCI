import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeDock } from '../components/common/ThemeDock';
import { getAppVolume } from '../lib/audio-volume';
import { AuthContext, type AuthContextValue } from './auth-context';
import { DEFAULTS, DisplaySettingsProvider, useDisplaySettings } from './DisplaySettingsProvider';

const guest: AuthContextValue = {
  user: null,
  token: null,
  isLoading: false,
  login: vi.fn(),
  loginWithGoogle: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
};

const legacy = { ...DEFAULTS, fontFamily: 'atkinson', theme: 'navy', fontSize: 24, letterSpacing: 0.06, focus: { ...DEFAULTS.focus, enabled: true } };
const normalized = { ...legacy, fontFamily: 'inter', theme: 'navy' };

function wrapperFor(auth: AuthContextValue) {
  return ({ children }: PropsWithChildren) => (
    <AuthContext.Provider value={auth}>
      <DisplaySettingsProvider>{children}</DisplaySettingsProvider>
    </AuthContext.Provider>
  );
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.theme;
  document.documentElement.classList.remove('dark');
});

it('chuẩn hóa phông cũ và giữ theme Đen cùng các tùy chỉnh đã lưu', () => {
  localStorage.setItem('display-settings', JSON.stringify(legacy));
  const { result } = renderHook(useDisplaySettings, { wrapper: wrapperFor(guest) });

  expect(result.current.settings).toEqual(normalized);
  expect(JSON.parse(localStorage.getItem('display-settings')!)).toEqual(normalized);
  expect(document.documentElement).toHaveAttribute('data-theme', 'navy');
  expect(document.documentElement).toHaveClass('dark');
});

it('giữ theme Đen trả về từ API và chuẩn hóa phông cũ khi đăng nhập', async () => {
  const user = { id: 1, email: 'reader@example.com', fullName: 'Người đọc', isActive: true, createdAt: '' };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ display: legacy }))));
  const { result } = renderHook(useDisplaySettings, { wrapper: wrapperFor({ ...guest, user }) });

  await waitFor(() => expect(result.current.settings).toEqual(normalized));
  expect(JSON.parse(localStorage.getItem('display-settings')!)).toEqual(normalized);
});

it('chọn Đen trong dock đổi nền trang và lưu đúng lựa chọn', async () => {
  const user = userEvent.setup();
  function Picker() {
    const { settings, update } = useDisplaySettings();
    return <ThemeDock value={settings.theme} onChange={theme => update({ theme })} />;
  }
  render(<Picker />, { wrapper: wrapperFor(guest) });
  await user.click(screen.getByRole('button', { name: 'Đen' }));
  expect(screen.getByRole('button', { name: 'Đen' })).toHaveAttribute('aria-pressed', 'true');
  expect(document.documentElement).toHaveAttribute('data-theme', 'navy');
  expect(document.documentElement).toHaveClass('dark');
  expect(JSON.parse(localStorage.getItem('display-settings')!).theme).toBe('navy');
});

describe('DisplaySettingsProvider sound and motion settings', () => {
  it('stores speech preferences and ignores unsupported rates', () => {
    const { result } = renderHook(() => useDisplaySettings(), { wrapper: wrapperFor(guest) });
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
    const { result } = renderHook(() => useDisplaySettings(), { wrapper: wrapperFor(guest) });
    act(() => result.current.update({ fontSize: 26, reduceMotion: true, speech: { rate: 0.8 } }));
    act(() => result.current.reset());

    expect(result.current.settings.fontSize).toBe(19);
    expect(result.current.settings.reduceMotion).toBe(true);
    expect(result.current.settings.speech.rate).toBe(0.8);
  });
});
