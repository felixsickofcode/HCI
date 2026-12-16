import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AUTH_EXPIRED_EVENT } from '../lib/api';
import { AuthProvider } from './AuthProvider';
import { useAuth } from './auth-context';

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const alice = { id: 1, email: 'a@example.com', fullName: 'A', isActive: true, createdAt: '' };
it('clears authenticated state when another tab logs out', async () => {
  localStorage.setItem('token', 'alice');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(alice))));
  const { result } = renderHook(useAuth, { wrapper: AuthProvider });
  await waitFor(() => expect(result.current.user?.id).toBe(1));
  act(() => {
    localStorage.removeItem('token');
    window.dispatchEvent(new StorageEvent('storage', { key: 'token', newValue: null }));
  });
  expect(result.current.user).toBeNull();
  expect(result.current.token).toBeNull();
});

it('does not restore the previous user from a delayed bootstrap response after logout', async () => {
  localStorage.setItem('token', 'alice');
  let resolve!: (value: Response) => void;
  vi.stubGlobal('fetch', vi.fn().mockImplementation(() => new Promise<Response>(r => { resolve = r; })));
  const { result } = renderHook(useAuth, { wrapper: AuthProvider });
  act(() => result.current.logout());
  await act(async () => { resolve(new Response(JSON.stringify(alice))); });
  expect(result.current.user).toBeNull();
  expect(localStorage.getItem('token')).toBeNull();
});

it('keeps stored token on transient network error and clears auth + pending XP on auth-expired event', async () => {
  localStorage.setItem('token', 'alice');
  localStorage.setItem('lexiease:pending-xp-events', JSON.stringify([{ eventKey: 'k1', eventType: 'tts_used' }]));
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
  const { result } = renderHook(useAuth, { wrapper: AuthProvider });
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(localStorage.getItem('token')).toBe('alice');
  expect(result.current.token).toBe('alice');

  act(() => {
    window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT, { detail: { token: 'alice' } }));
  });
  expect(result.current.token).toBeNull();
  expect(result.current.user).toBeNull();
  expect(localStorage.getItem('token')).toBeNull();
  expect(localStorage.getItem('lexiease:pending-xp-events')).toBeNull();
});
