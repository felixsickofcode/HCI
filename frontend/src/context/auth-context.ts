import { createContext, useContext } from 'react';
import type { AuthUser } from '../lib/api';

export interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  register: (email: string, fullName: string, password: string) => Promise<void>;
  logout: () => void;
  /** Cập nhật thông tin người dùng sau khi sửa hồ sơ (tên mới hiện ngay ở mọi nơi). */
  setCurrentUser?: (user: AuthUser) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
