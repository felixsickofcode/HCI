import { render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from './auth-context';
import { DEFAULTS, DisplaySettingsProvider, useDisplaySettings } from './DisplaySettingsProvider';
import { ThemeDock } from '../components/common/ThemeDock';

const guest: AuthContextValue = {
  user: null,
  token: null,
  isLoading: false,
  login: vi.fn(),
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
