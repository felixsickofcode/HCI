import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../../context/auth-context';
import { DisplaySettingsProvider } from '../../context/DisplaySettingsProvider';
import type { AchievementProgress, AuthUser } from '../../lib/api';
import { SettingsDialog } from './SettingsDialog';

const api = vi.hoisted(() => ({
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
  getAchievementProgress: vi.fn(),
}));
vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  ...api,
}));

const user: AuthUser = { id: 3, email: 'an@example.com', fullName: 'Nguyễn An', isActive: true, createdAt: '2026-11-02T00:00:00Z' };

const authValue = (current: AuthUser | null, extra: Partial<AuthContextValue> = {}): AuthContextValue => ({
  user: current,
  token: current ? 't' : null,
  isLoading: false,
  login: async () => {}, loginWithGoogle: async () => {},
  register: async () => {},
  logout: vi.fn(),
  setCurrentUser: vi.fn(),
  ...extra,
});

const renderSettings = (auth: AuthContextValue) =>
  render(
    <MemoryRouter>
      <AuthContext.Provider value={auth}>
        <DisplaySettingsProvider>
          <SettingsDialog open onClose={() => {}} />
        </DisplaySettingsProvider>
      </AuthContext.Provider>
    </MemoryRouter>,
  );

describe('SettingsDialog', () => {
  afterEach(() => vi.clearAllMocks());

  it('shows guests a sign-in prompt in the account tab', () => {
    renderSettings(authValue(null));

    expect(screen.getByRole('dialog', { name: 'Cài đặt' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'personTài khoản',
      'paletteGiao diện',
      'volume_upÂm thanh',
      'bar_chartThống kê',
    ]);
    expect(screen.getByRole('tab', { name: /Tài khoản/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('link', { name: 'Đăng nhập' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Giao diện/ }));
    // Chỉ cài đặt có tác dụng ở mọi trang; thanh trượt chữ nằm ở trang đọc.
    expect(screen.queryByRole('slider', { name: 'Cỡ chữ' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Mở trang đọc/ })).toHaveAttribute('href', '/reading');
  });

  it('keeps profile and account actions in one account tab and saves a new full name', async () => {
    const setCurrentUser = vi.fn();
    api.updateUser.mockResolvedValue({ ...user, fullName: 'Trần Bình' });
    renderSettings(authValue(user, { setCurrentUser }));

    expect(screen.getByRole('region', { name: 'Hồ sơ' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Phiên đăng nhập' })).toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Lưu' });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Họ và tên'), { target: { value: 'Trần Bình' } });
    fireEvent.click(save);

    await waitFor(() => expect(setCurrentUser).toHaveBeenCalledWith({ ...user, fullName: 'Trần Bình' }));
    expect(api.updateUser).toHaveBeenCalledWith(3, { fullName: 'Trần Bình' });
    expect(screen.getByText('Đã lưu tên mới.')).toBeInTheDocument();
  });

  it('loads statistics and moves between tabs with arrow keys', async () => {
    api.getAchievementProgress.mockResolvedValue({
      xp: 75, level: 3, maxLevel: 20, rankTitle: 'Mầm non đọc chữ',
      xpToNextLevel: 50, nextLevelXp: 125, levelProgressPercent: 0,
      streakDays: 2, lastLoginDate: null, completedLessons: ['bai-01'], totalStudySeconds: 600,
      pdfUploadCount: 4, achievements: ['first_lesson', 'vocab_5'], updatedAt: '',
    } satisfies AchievementProgress);
    renderSettings(authValue(user));

    const accountTab = screen.getByRole('tab', { name: /Tài khoản/ });
    accountTab.focus();
    fireEvent.keyDown(accountTab, { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getByRole('tab', { name: /Giao diện/ }), { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getByRole('tab', { name: /Âm thanh/ }), { key: 'ArrowDown' });
    expect(screen.getByRole('tab', { name: /Thống kê/ })).toHaveAttribute('aria-selected', 'true');

    expect(await screen.findByText('75 XP')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Thống kê' })).toBeInTheDocument();
    expect(screen.getByText('Cấp bậc')).toBeInTheDocument();
    expect(screen.queryByText('Danh hiệu hiện tại')).not.toBeInTheDocument();
    expect(screen.getAllByText('Mầm non đọc chữ').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Huy hiệu đã mở')).toBeInTheDocument();
    expect(screen.getByText('2/34')).toBeInTheDocument();
    expect(screen.queryByText('Lộ trình 9 mốc danh hiệu')).not.toBeInTheDocument();
    expect(screen.queryByText('Tài liệu PDF')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Xem tất cả thành tựu/ })).toHaveAttribute('href', '/achievement');
  });

  it('only deletes the account after typing the exact email', async () => {
    const logout = vi.fn();
    api.deleteUser.mockResolvedValue(undefined);
    renderSettings(authValue(user, { logout }));

    fireEvent.click(screen.getByRole('tab', { name: /Tài khoản/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Xoá tài khoản…' }));
    const confirm = screen.getByRole('button', { name: 'Xoá vĩnh viễn' });
    expect(confirm).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Gõ email/), { target: { value: 'an@example' } });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Gõ email/), { target: { value: 'an@example.com' } });
    fireEvent.click(confirm);

    await waitFor(() => expect(logout).toHaveBeenCalled());
    expect(api.deleteUser).toHaveBeenCalledWith(3);
  });

  it('turns on "always reduce motion" for the whole app and resets it', () => {
    localStorage.removeItem('display-settings');
    renderSettings(authValue(null));
    fireEvent.click(screen.getByRole('tab', { name: /Giao diện/ }));

    const toggle = screen.getByRole('switch', { name: 'Luôn giảm chuyển động' });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    expect(toggle).toBeChecked();
    expect(document.documentElement).toHaveClass('reduce-motion');

    fireEvent.click(screen.getByRole('button', { name: 'Đặt lại' }));
    expect(screen.getByRole('switch', { name: 'Luôn giảm chuyển động' })).not.toBeChecked();
    expect(document.documentElement).not.toHaveClass('reduce-motion');
  });

  it('keeps the volume control when the browser cannot read aloud', () => {
    renderSettings(authValue(null));
    fireEvent.click(screen.getByRole('tab', { name: /Âm thanh/ }));
    expect(screen.getByRole('status')).toHaveTextContent('Trình duyệt này chưa hỗ trợ giọng đọc');
    // Âm lượng vẫn chỉnh được vì âm mẫu bài phonics không cần giọng đọc của trình duyệt.
    const volume = screen.getByRole('slider', { name: 'Âm lượng' });
    fireEvent.change(volume, { target: { value: '0' } });
    expect(screen.getByText('Tắt tiếng')).toBeInTheDocument();
  });
});
