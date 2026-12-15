import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../../context/auth-context';
import { DisplaySettingsProvider } from '../../context/DisplaySettingsProvider';
import { DocumentProvider } from '../../context/DocumentProvider';
import { ACHIEVEMENT_TOAST_ENABLED_KEY, BADGE_INFO, getBadgeActionRoute } from '../../data/achievements';
import type { AchievementProgress, AuthUser } from '../../lib/api';
import { Achievement } from './Achievement';

const api = vi.hoisted(() => ({
  getAchievementProgress: vi.fn(),
}));

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  ...api,
}));

const makeUser = (id: number): AuthUser => ({
  id,
  email: 'an@example.com',
  fullName: 'Nguyễn An',
  isActive: true,
  createdAt: '2026-11-02T00:00:00Z',
});

const makeAuthValue = (user: AuthUser | null): AuthContextValue => ({
  user,
  token: user ? 'token' : null,
  isLoading: false,
  login: async () => {},
  register: async () => {},
  logout: vi.fn(),
  loginWithGoogle: async () => {},
  setCurrentUser: vi.fn(),
});

const sampleProgress: AchievementProgress = {
  xp: 165,
  level: 4,
  maxLevel: 20,
  rankTitle: 'Người bạn của chữ',
  xpToNextLevel: 35,
  nextLevelXp: 200,
  levelProgressPercent: 47,
  streakDays: 5,
  lastLoginDate: '2026-12-15',
  completedLessons: ['bai-01', 'bai-02', 'bai-03'],
  totalStudySeconds: 2100,
  pdfUploadCount: 2,
  achievements: ['first_lesson', 'three_lessons', 'pdf_upload_1'],
  updatedAt: '2026-12-15T00:00:00Z',
};

function renderAchievement(user: AuthUser | null) {
  return render(
    <MemoryRouter initialEntries={['/achievement']}>
      <AuthContext.Provider value={makeAuthValue(user)}>
        <DisplaySettingsProvider>
          <DocumentProvider>
            <Achievement />
          </DocumentProvider>
        </DisplaySettingsProvider>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe('Achievement', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('shows sign-in prompt for guest users', () => {
    renderAchievement(null);
    const main = screen.getByRole('main');
    expect(within(main).getByRole('heading', { name: 'Đăng nhập để lưu tiến độ' })).toBeInTheDocument();
    expect(within(main).getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', '/login');
  });

  it('renders rank, XP, level, stats, and unlocked count for authenticated users', async () => {
    localStorage.setItem('achievement-spotlight-seen:10', JSON.stringify(sampleProgress.achievements));
    api.getAchievementProgress.mockResolvedValue(sampleProgress);
    renderAchievement(makeUser(10));

    expect(await screen.findByText('Người bạn của chữ')).toBeInTheDocument();
    expect(screen.getByText('165 XP')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cấp 4' })).toBeInTheDocument();
    expect(screen.getByText('3 / 28 bài đã học')).toBeInTheDocument();
    expect(screen.getByText('5 ngày')).toBeInTheDocument();
    expect(screen.getByText('35 phút')).toBeInTheDocument();
    expect(screen.getByText('3 đã mở khóa')).toBeInTheDocument();
  });

  it('filters badges by Đã đạt and Chưa đạt', async () => {
    localStorage.setItem('achievement-spotlight-seen:11', JSON.stringify(sampleProgress.achievements));
    api.getAchievementProgress.mockResolvedValue(sampleProgress);
    renderAchievement(makeUser(11));

    await screen.findByText('Người bạn của chữ');

    fireEvent.click(screen.getByRole('button', { name: 'Đã đạt' }));
    expect(screen.getByText('1 / 3')).toBeInTheDocument();

    const totalBadges = Object.keys(BADGE_INFO).length;
    fireEvent.click(screen.getByRole('button', { name: 'Chưa đạt' }));
    expect(screen.getByText(`1 / ${totalBadges - 3}`)).toBeInTheDocument();
  });

  it('toggles achievement notification switch and persists preference', async () => {
    localStorage.setItem('achievement-spotlight-seen:12', JSON.stringify(sampleProgress.achievements));
    api.getAchievementProgress.mockResolvedValue(sampleProgress);
    renderAchievement(makeUser(12));

    const toggle = await screen.findByRole('switch');
    expect(toggle).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(localStorage.getItem(ACHIEVEMENT_TOAST_ENABLED_KEY)).toBe('false');
  });

  it('opens spotlight Dialog for unseen unlocked badge and closes on Escape', async () => {
    api.getAchievementProgress.mockResolvedValue({
      ...sampleProgress,
      achievements: ['first_lesson'],
    });
    renderAchievement(makeUser(101));

    const dialog = await screen.findByRole('dialog', {
      name: /Thành tựu mới mở khóa: Bước đầu tiên/,
    });
    expect(dialog).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(
      () => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      },
      { timeout: 3000 },
    );
  });

  it('maps nearest-goal badge routes accurately', () => {
    expect(getBadgeActionRoute('pdf_upload_5')).toBe('/reading');
    expect(getBadgeActionRoute('tts_first')).toBe('/reading');
    expect(getBadgeActionRoute('highlight_first')).toBe('/reading');
    expect(getBadgeActionRoute('library_visit')).toBe('/reading');
    expect(getBadgeActionRoute('vocab_5')).toBe('/vocabulary');
    expect(getBadgeActionRoute('feedback_sent')).toBe('/gop-y');
    expect(getBadgeActionRoute('practice_first')).toBe('/phonics/practice');
    expect(getBadgeActionRoute('three_lessons')).toBe('/phonics');
  });
});
