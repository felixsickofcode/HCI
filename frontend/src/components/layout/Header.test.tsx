import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../../context/auth-context';
import { DisplaySettingsProvider } from '../../context/DisplaySettingsProvider';
import { DocumentProvider } from '../../context/DocumentProvider';
import type { AchievementProgress, AuthUser } from '../../lib/api';
import { Header } from './Header';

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

describe('Header', () => {
  afterEach(() => vi.clearAllMocks());

  it('shows rank title, level, XP, and navigation items in the top-right account menu', async () => {
    api.getAchievementProgress.mockResolvedValue(progress);
    render(
      <MemoryRouter initialEntries={['/library']}>
        <AuthContext.Provider value={authValue}>
          <DisplaySettingsProvider>
            <DocumentProvider>
              <Header />
            </DocumentProvider>
          </DisplaySettingsProvider>
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mở thực đơn tài khoản' }));

    expect(await screen.findByText('Mầm non đọc chữ')).toBeInTheDocument();
    expect(screen.queryByText('an@example.com')).not.toBeInTheDocument();
    expect(screen.getByText('Cấp 3')).toBeInTheDocument();
    expect(screen.getByText('75 XP')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cài đặt/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Thành tựu học tập/ })).toHaveAttribute('href', '/achievement');
    expect(screen.getByRole('button', { name: /Đăng xuất/ })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('button', { name: /Đăng xuất/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mở thực đơn tài khoản' })).toHaveFocus();
  });

  it('opens mobile navigation menu with all 4 links and closes on Escape', () => {
    api.getAchievementProgress.mockResolvedValue(progress);
    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthContext.Provider value={authValue}>
          <DisplaySettingsProvider>
            <DocumentProvider>
              <Header />
            </DocumentProvider>
          </DisplaySettingsProvider>
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    const toggle = screen.getByRole('button', { name: 'Mở menu điều hướng' });
    fireEvent.click(toggle);

    const mobileNav = screen.getByRole('navigation', { name: 'Điều hướng di động' });
    expect(within(mobileNav).getByRole('link', { name: 'Hỗ trợ đọc' })).toHaveAttribute('href', '/reading');
    expect(within(mobileNav).getByRole('link', { name: 'Học đa giác quan' })).toHaveAttribute('href', '/phonics');
    expect(within(mobileNav).getByRole('link', { name: 'Từ khó' })).toHaveAttribute('href', '/vocabulary');
    expect(within(mobileNav).getByRole('link', { name: 'Thành tựu' })).toHaveAttribute('href', '/achievement');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('navigation', { name: 'Điều hướng di động' })).not.toBeInTheDocument();
  });
});
