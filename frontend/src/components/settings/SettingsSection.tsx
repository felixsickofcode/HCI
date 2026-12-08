import React from 'react';
import { Link, useLocation } from 'react-router-dom';

// Tiêu đề tab (H3) + mô tả ngắn, dùng chung cho các tab trong cửa sổ Cài đặt.
export const SettingsHeading: React.FC<{ title: string; description?: string }> = ({ title, description }) => (
  <div className="mb-6">
    <h3 className="font-headline text-xl font-strong text-on-surface">{title}</h3>
    {description && <p className="mt-1 text-base text-on-surface-variant">{description}</p>}
  </div>
);

// Một nhóm cài đặt (như "Hồ sơ", "Phiên đăng nhập" trong Account của Claude): tiêu đề nhỏ + các dòng.
export const SettingsGroup: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section aria-label={title} className="mb-8 last:mb-0">
    <h4 className="mb-1 font-label text-[15px] font-strong text-on-surface">{title}</h4>
    <div className="divide-y divide-outline-variant border-y border-outline-variant">{children}</div>
  </section>
);

// Một dòng cài đặt kiểu Claude: nhãn (+ mô tả) bên trái, điều khiển bên phải; viền 1px `outline-variant` ngăn các dòng.
export const SettingsRow: React.FC<{ label: string; description?: string; children?: React.ReactNode; htmlFor?: string }> = ({
  label,
  description,
  children,
  htmlFor,
}) => (
  <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
    <div className="min-w-0">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="font-label text-[15px] font-emphasis text-on-surface">{label}</label>
      ) : (
        <p className="font-label text-[15px] font-emphasis text-on-surface">{label}</p>
      )}
      {description && <p className="mt-0.5 text-sm text-on-surface-variant">{description}</p>}
    </div>
    {children && <div className="min-w-0 shrink-0 sm:max-w-[60%]">{children}</div>}
  </div>
);

// Khách chưa đăng nhập: lời mời đăng nhập thay cho nội dung tab.
export const SignInPrompt: React.FC<{ message: string; onNavigate: () => void }> = ({ message, onNavigate }) => {
  const { pathname } = useLocation();
  return (
    <div className="rounded-card border border-outline-variant bg-surface-container-low p-6">
      <p className="text-base text-on-surface">{message}</p>
      <Link
        to="/login"
        state={{ from: pathname }}
        onClick={onNavigate}
        className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-primary px-5 font-label text-base font-emphasis text-on-primary transition-colors hover:bg-primary-container"
      >
        Đăng nhập
      </Link>
    </div>
  );
};
