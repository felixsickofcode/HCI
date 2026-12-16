import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../../context/auth-context';
import { DisplaySettingsProvider } from '../../context/DisplaySettingsProvider';
import { PageTransition } from './PageTransition';

const guest: AuthContextValue = {
  user: null,
  token: null,
  isLoading: false,
  login: async () => {},
  register: async () => {},
  logout: () => {},
  loginWithGoogle: async () => {},
};

describe('PageTransition', () => {
  const originalMatchMedia = window.matchMedia;
  const originalAnimate = HTMLElement.prototype.animate;
  let animateSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.removeItem('display-settings');
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: no-preference)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    animateSpy = vi.fn().mockReturnValue({ cancel: vi.fn() });
    HTMLElement.prototype.animate = animateSpy as unknown as typeof HTMLElement.prototype.animate;
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    HTMLElement.prototype.animate = originalAnimate;
    vi.restoreAllMocks();
  });

  it('skips full-page fade when navigating within /phonics routes and animates when entering from another route', () => {
    render(
      <AuthContext.Provider value={guest}>
        <DisplaySettingsProvider>
          <MemoryRouter initialEntries={['/phonics/bai-01']}>
            <PageTransition>
              <nav>
                <Link to="/phonics/bai-02">Bài 2</Link>
                <Link to="/phonics/progress">Tiến trình</Link>
                <Link to="/phonics/practice">Tự do</Link>
                <Link to="/reading">Đọc</Link>
                <Link to="/phonics/bai-03">Bài 3</Link>
              </nav>
              <Routes>
                <Route path="/phonics/*" element={<p>Phonics</p>} />
                <Route path="/reading" element={<p>Reading</p>} />
              </Routes>
            </PageTransition>
          </MemoryRouter>
        </DisplaySettingsProvider>
      </AuthContext.Provider>,
    );

    expect(animateSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('link', { name: 'Bài 2' }));
    fireEvent.click(screen.getByRole('link', { name: 'Tiến trình' }));
    fireEvent.click(screen.getByRole('link', { name: 'Tự do' }));
    expect(animateSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('link', { name: 'Đọc' }));
    expect(animateSpy).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('link', { name: 'Bài 3' }));
    expect(animateSpy).toHaveBeenCalledTimes(3);
  });
});
