import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AUTH_EXPIRED_EVENT,
  ApiError,
  clearPendingXpEvents,
  getMe,
  login as loginRequest,
  loginWithGoogle as loginWithGoogleRequest,
  register as registerRequest,
  tokenStore,
} from '../lib/api';
import type { AuthUser } from '../lib/api';
import { AuthContext } from './auth-context';

export interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() => tokenStore.get());
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(tokenStore.get()));

  useEffect(() => {
    let active = true;
    const stored = tokenStore.get();

    if (!stored) return;

    getMe()
      .then((currentUser) => {
        if (!active || tokenStore.get() !== stored) return;
        setUser(currentUser);
        setToken(stored);
      })
      .catch((err: unknown) => {
        if (!active || tokenStore.get() !== stored) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          tokenStore.clear();
          clearPendingXpEvents();
          setUser(null);
          setToken(null);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== 'token' && event.key !== null) return;
      const stored = tokenStore.get();
      // Clear the previous account immediately, before loading a different account.
      setUser(null);
      setToken(stored);
      setIsLoading(Boolean(stored));
      if (!stored) return;
      getMe().then(currentUser => {
        if (active && tokenStore.get() === stored) setUser(currentUser);
      }).catch((err: unknown) => {
        if (!active || tokenStore.get() !== stored) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          tokenStore.clear();
          clearPendingXpEvents();
          setToken(null);
        }
      }).finally(() => {
        if (active && (tokenStore.get() === stored || tokenStore.get() === null)) setIsLoading(false);
      });
    };
    window.addEventListener('storage', onStorage);
    return () => { active = false; window.removeEventListener('storage', onStorage); };
  }, []);

  useEffect(() => {
    const onAuthExpired = (event: Event) => {
      const expiredToken = (event as CustomEvent<{ token?: string }>).detail?.token;
      if (expiredToken && tokenStore.get() !== expiredToken) return;
      tokenStore.clear();
      clearPendingXpEvents();
      setUser(null);
      setToken(null);
      setIsLoading(false);
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onAuthExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onAuthExpired);
  }, []);

  const adoptToken = useCallback(async (accessToken: string) => {
    setUser(null);
    setIsLoading(true);
    tokenStore.set(accessToken);
    setToken(accessToken);
    try {
      const currentUser = await getMe();
      if (tokenStore.get() !== accessToken) throw new DOMException('Account changed', 'AbortError');
      setUser(currentUser);
    } catch (error) {
      if (tokenStore.get() === accessToken) {
        tokenStore.clear();
        setToken(null);
        setUser(null);
      }
      throw error;
    } finally {
      if (tokenStore.get() === accessToken || tokenStore.get() === null) setIsLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await loginRequest(email, password);
    await adoptToken(response.access_token);
  }, [adoptToken]);

  const loginWithGoogle = useCallback(async (idToken: string) => {
    const response = await loginWithGoogleRequest(idToken);
    await adoptToken(response.access_token);
  }, [adoptToken]);

  const register = useCallback(async (email: string, fullName: string, password: string) => {
    await registerRequest(email, fullName, password);
    await login(email, password);
  }, [login]);

  const logout = useCallback(() => {
    tokenStore.clear();
    clearPendingXpEvents();
    setToken(null);
    setUser(null);
    setIsLoading(false);
  }, []);

  const setCurrentUser = useCallback((next: AuthUser) => {
    setUser((current) => (current && current.id === next.id ? next : current));
  }, []);

  const value = useMemo(
    () => ({ user, token, isLoading, login, loginWithGoogle, register, logout, setCurrentUser }),
    [user, token, isLoading, login, loginWithGoogle, register, logout, setCurrentUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
