import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../../context/auth-context';
import { DisplaySettingsProvider } from '../../context/DisplaySettingsProvider';
import type { AchievementProgress, AuthUser } from '../../lib/api';
import { ReadingNav } from './ReadingNav';

const api = vi.hoisted(() => ({
  getAchievementProgress: vi.fn(),
}));
vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  ...api,
}));

const user: AuthUser = {
  id: 3,
  email: 'an@example.com',
  fullName: 'Nguyễn An',
  isActive: true,
  createdAt: '2026-11-02T00:00:00Z',
};

const authValue: AuthContextValue = {
  user,
  token: 't',
  isLoading: false,
  login: async () => {},
  register: async () => {},
  logout: vi.fn(),
  loginWithGoogle: async () => {},
  setCurrentUser: vi.fn(),
};

const progress: AchievementProgress = {
  xp: 75,
  level: 3,
  maxLevel: 20,
  rankTitle: 'Mầm non đọc chữ',
  xpToNextLevel: 50,
  nextLevelXp: 125,
  levelProgressPercent: 60,
  streakDays: 2,
  lastLoginDate: null,
  completedLessons: ['bai-01'],
  totalStudySeconds: 600,
  pdfUploadCount: 0,
  achievements: ['first_lesson'],
  updatedAt: '',
};

describe('ReadingNav', () => {
  afterEach(() => vi.clearAllMocks());

  it('shows rank title, Cài đặt, Thành tựu học tập, and Đăng xuất in the account menu', async () => {
    api.getAchievementProgress.mockResolvedValue(progress);
    render(
      <MemoryRouter initialEntries={['/phonics']}>
        <AuthContext.Provider value={authValue}>
          <DisplaySettingsProvider>
            <ReadingNav collapsed={false} onToggleCollapsed={vi.fn()} user={user} onLogout={vi.fn()} />
          </DisplaySettingsProvider>
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    const accountButton = screen.getByRole('button', { name: /Nguyễn An/ });
    expect(await within(accountButton).findByText('Mầm non đọc chữ')).toBeInTheDocument();

    // jsdom returns zero rects unless mocked; toggleProfileMenu checks getBoundingClientRect().
    accountButton.getBoundingClientRect = () =>
      ({ left: 16, top: 600, right: 260, bottom: 644, width: 244, height: 44, x: 16, y: 600, toJSON: () => ({}) });

    fireEvent.click(accountButton);

    const menu = screen.getByRole('menu', { name: 'Tài khoản' });
    expect(within(menu).queryByText('an@example.com')).not.toBeInTheDocument();
    expect(within(menu).getByText('Mầm non đọc chữ')).toBeInTheDocument();
    expect(within(menu).getByText('Cấp 3')).toBeInTheDocument();
    expect(within(menu).getByText('75 XP')).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /Cài đặt/ })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /Thành tựu học tập/ })).toHaveAttribute('href', '/achievement');
    expect(within(menu).getByRole('menuitem', { name: /Đăng xuất/ })).toBeInTheDocument();
  });
});
