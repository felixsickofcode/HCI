import React, { type ErrorInfo, type ReactNode } from 'react';
import { Button } from './Button';

export interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Chặn lỗi render hoặc lỗi tải chunk để tránh màn hình trắng, cho phép người dùng tải lại hoặc về trang chủ.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false });
    window.location.assign('/');
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12 text-on-surface">
        <div
          role="alert"
          className="w-full max-w-md rounded-panel bg-surface-container-lowest p-8 text-center shadow-ui-float"
        >
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-error-container text-on-error-container">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              error_outline
            </span>
          </div>
          <h1 className="font-headline text-2xl font-strong text-on-surface">
            Đã xảy ra lỗi hiển thị
          </h1>
          <p className="mt-3 font-body text-base leading-relaxed text-on-surface-variant">
            Trang gặp sự cố bất ngờ khi hiển thị nội dung. Bạn hãy thử tải lại trang hoặc quay về trang chủ.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button type="button" variant="primary" onClick={this.handleReload}>
              Tải lại trang
            </Button>
            <Button type="button" variant="secondary" onClick={this.handleGoHome}>
              Về trang chủ
            </Button>
          </div>
        </div>
      </main>
    );
  }
}
