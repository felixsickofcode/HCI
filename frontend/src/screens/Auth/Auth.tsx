import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button, Card } from '../../components/common';
import { useAuth } from '../../context';
import { AuthField, PasswordIcon } from './components/AuthField';

type AuthMode = 'login' | 'register';

export interface AuthProps {
  initialMode?: AuthMode;
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const friendlyError = (error: unknown): string => {
  const message = error instanceof Error ? error.message : '';
  const normalized = message.toLowerCase();

  if (normalized.includes('invalid credentials')) {
    return 'Email hoặc mật khẩu không đúng. Vui lòng thử lại.';
  }
  if (normalized.includes('already registered') || normalized.includes('conflict')) {
    return 'Email này đã được sử dụng. Hãy đăng nhập hoặc dùng email khác.';
  }
  if (normalized.includes('not authenticated')) {
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  }
  if (normalized.includes('invalid google token') || normalized.includes('not verified')) {
    return 'Không xác thực được tài khoản Google. Vui lòng thử lại.';
  }
  if (normalized.includes('not configured')) {
    return 'Đăng nhập bằng Google chưa được bật trên máy chủ.';
  }
  if (normalized.includes('failed to fetch') || normalized.includes('networkerror')) {
    return 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra kết nối và thử lại.';
  }
  return message || 'Đã có lỗi xảy ra. Vui lòng thử lại.';
};

export const Auth: React.FC<AuthProps> = ({ initialMode = 'login' }) => {
  const { user, isLoading, login, loginWithGoogle, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const googleButtonRef = useRef<HTMLDivElement>(null);

  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/';

  useEffect(() => {
    if (!isLoading && user) navigate(redirectTo, { replace: true });
  }, [isLoading, user, navigate, redirectTo]);

  // Nút Google của Google Identity Services: tải script một lần rồi render nút gốc của Google.
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !googleButtonRef.current) return;
    const container = googleButtonRef.current;
    let cancelled = false;

    const renderButton = () => {
      if (cancelled || !window.google || !container.isConnected) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => {
          setError('');
          setSubmitting(true);
          loginWithGoogle(response.credential).catch((err) => setError(friendlyError(err))).finally(() => setSubmitting(false));
        },
      });
      window.google.accounts.id.renderButton(container, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        locale: 'vi',
        width: container.clientWidth || 320,
      });
    };

    if (window.google) {
      renderButton();
      return () => { cancelled = true; };
    }
    const src = 'https://accounts.google.com/gsi/client';
    let script = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = src;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', renderButton);
    return () => {
      cancelled = true;
      script?.removeEventListener('load', renderButton);
    };
  }, [loginWithGoogle]);

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setError('');
    setPassword('');
    setConfirmPassword('');
    navigate(nextMode === 'login' ? '/login' : '/register', { replace: true, state: location.state });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || isLoading) return;

    setError('');
    const normalizedEmail = email.trim().toLowerCase();

    if (!emailPattern.test(normalizedEmail)) {
      setError('Vui lòng nhập một địa chỉ email hợp lệ.');
      return;
    }
    if (mode === 'register' && !fullName.trim()) {
      setError('Vui lòng nhập họ và tên của bạn.');
      return;
    }
    if (mode === 'register' && password.length < 8) {
      setError('Mật khẩu cần có ít nhất 8 ký tự.');
      return;
    }
    if (!password) {
      setError('Vui lòng nhập mật khẩu.');
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register(normalizedEmail, fullName.trim(), password);
      } else {
        await login(normalizedEmail, password);
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-svh bg-background font-body text-on-surface antialiased">
      <main className="flex min-h-svh min-w-0 flex-col px-6 py-6 sm:px-10 lg:px-14">
        <div className="flex items-center">
          <Link
            to="/"
            className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-2 text-sm font-emphasis text-on-surface-variant shadow-card-subtle transition-colors hover:border-outline hover:bg-surface-container-low hover:text-on-surface motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-5 w-5">
              <path d="M19 12H5m6 6-6-6 6-6" />
            </svg>
            Về trang chủ
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center py-10 sm:py-12">
          <div className="w-full max-w-[460px]">
            <Card hoverable={false} className="rounded-panel !p-6 sm:!p-9">
              <div className="inline-flex items-center gap-2 rounded-full bg-primary/5 px-3 py-1 text-sm font-strong text-primary">
                <span className="h-1.5 w-1.5 rounded-full bg-tertiary" aria-hidden="true" />
                {mode === 'login' ? 'Chào mừng trở lại' : 'Bắt đầu hành trình'}
              </div>
              <h1 className="mt-5 text-3xl font-strong leading-tight tracking-display">
                {mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
              </h1>
              <p className="mt-2 text-base leading-relaxed text-on-surface-variant">
                {mode === 'login'
                  ? 'Đăng nhập để tiếp tục đọc và lưu tài liệu.'
                  : 'Tạo tài khoản để lưu tài liệu và cài đặt đọc.'}
              </p>

              <nav aria-label="Chọn đăng nhập hoặc đăng ký" className="mt-6 grid grid-cols-2 gap-2 rounded-card bg-surface-container-low p-1">
                {(['login', 'register'] as const).map((tabMode) => (
                  <Link
                    key={tabMode}
                    to={tabMode === 'login' ? '/login' : '/register'}
                    state={location.state}
                    aria-current={mode === tabMode ? 'page' : undefined}
                    className={`flex min-h-11 items-center justify-center rounded-control px-4 py-2.5 text-sm font-emphasis transition-colors ${
                      mode === tabMode
                        ? 'bg-surface-container-lowest text-primary shadow-card-subtle'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {tabMode === 'login' ? 'Đăng nhập' : 'Đăng ký'}
                  </Link>
                ))}
              </nav>

              {GOOGLE_CLIENT_ID && (
                <div className="mt-5">
                  <div ref={googleButtonRef} className="flex min-h-[44px] justify-center" />
                  <div className="my-4 flex items-center gap-3" aria-hidden="true">
                    <span className="h-px flex-1 bg-outline-variant" />
                    <span className="font-body text-sm text-on-surface-variant">hoặc</span>
                    <span className="h-px flex-1 bg-outline-variant" />
                  </div>
                </div>
              )}

              {error && (
                <div role="alert" className="mt-6 rounded-card border border-error/15 bg-error-container px-4 py-3 text-sm text-on-error-container">
                  <p className="leading-relaxed">{error}</p>
                </div>
              )}

              <form noValidate onSubmit={handleSubmit} aria-busy={submitting} className="mt-5 space-y-4">
                {mode === 'register' && (
                  <AuthField
                    id="full-name"
                    label="Họ và tên"
                    icon="person"
                    value={fullName}
                    placeholder="Nguyễn Minh Anh"
                    autoComplete="name"
                    onChange={(value) => {
                      setFullName(value);
                      setError('');
                    }}
                  />
                )}

                <AuthField
                  id="email"
                  label="Email"
                  icon="mail"
                  type="email"
                  value={email}
                  placeholder="ban@example.com"
                  autoComplete="email"
                  onChange={(value) => {
                    setEmail(value);
                    setError('');
                  }}
                />

                <AuthField
                  id="password"
                  label="Mật khẩu"
                  icon="lock"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  placeholder={mode === 'register' ? 'Tối thiểu 8 ký tự' : 'Nhập mật khẩu'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  onChange={(value) => {
                    setPassword(value);
                    setError('');
                  }}
                  trailing={
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      aria-pressed={showPassword}
                      className="h-11 w-11 !px-0"
                    >
                      <PasswordIcon revealed={showPassword} />
                    </Button>
                  }
                />

                {mode === 'register' && (
                  <AuthField
                    id="confirm-password"
                    label="Xác nhận mật khẩu"
                    icon="lock"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    placeholder="Nhập lại mật khẩu"
                    autoComplete="new-password"
                    onChange={(value) => {
                      setConfirmPassword(value);
                      setError('');
                    }}
                    trailing={
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setShowConfirmPassword((current) => !current)}
                        aria-label={showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        title={showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        aria-pressed={showConfirmPassword}
                        className="h-11 w-11 !px-0"
                      >
                        <PasswordIcon revealed={showConfirmPassword} />
                      </Button>
                    }
                  />
                )}

                <Button
                  type="submit"
                  size="lg"
                  disabled={submitting || isLoading}
                  className="w-full !rounded-card"
                >
                  {submitting ? 'Đang xử lý…' : mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
                  {!submitting && (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-5 w-5">
                      <path d="M5 12h14m-6-6 6 6-6 6" />
                    </svg>
                  )}
                </Button>
              </form>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-x-1 text-sm text-on-surface-variant">
                <span>{mode === 'login' ? 'Chưa có tài khoản?' : 'Đã có tài khoản?'}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
                  className="px-2 text-primary underline-offset-4 hover:text-primary hover:underline"
                >
                  {mode === 'login' ? 'Đăng ký ngay' : 'Đăng nhập'}
                </Button>
              </div>
            </Card>

            <p className="mt-5 px-4 text-sm leading-relaxed text-outline sm:text-center">
              Bằng việc tiếp tục, bạn đồng ý với điều khoản sử dụng và chính sách bảo mật của
              LexiEase.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
