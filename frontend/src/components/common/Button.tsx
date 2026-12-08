import React from 'react';

// ComponentPropsWithRef: React 19 truyền `ref` như prop thường, dùng để trả focus về nút đã mở.
export interface ButtonProps extends React.ComponentPropsWithRef<'button'> {
  variant?: 'primary' | 'primary-solid' | 'secondary' | 'ghost' | 'icon' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  iconPosition?: 'left' | 'right';
  children?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'right',
  children,
  className = '',
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-label transition-all select-none motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface-container disabled:text-on-surface-variant disabled:border-transparent disabled:shadow-none';

  // Cỡ chữ tối thiểu cho nút là 16px, vùng bấm tối thiểu 44px (docs/design/DESIGN.md).
  const sizeStyles = {
    sm: 'min-h-[44px] px-4 py-2 text-sm font-emphasis gap-1.5',
    md: 'min-h-[44px] px-5 py-2.5 text-base font-emphasis gap-2',
    lg: 'min-h-[48px] px-7 py-3 text-base font-strong gap-2.5',
  };

  const variantStyles = {
    primary:
      'bg-primary text-on-primary rounded-full border border-primary shadow-card-subtle hover:bg-primary-container hover:border-primary-container active:scale-[0.98]',
    'primary-solid':
      'bg-primary text-on-primary rounded-full border border-primary hover:bg-primary-container hover:border-primary-container active:scale-[0.98]',
    secondary:
      'bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low dark:hover:bg-white/[0.08] hover:border-outline/40 rounded-full',
    ghost:
      'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low dark:hover:bg-white/[0.08] rounded-full',
    // Hành động không hoàn tác được (xoá tài khoản): nền đỏ, chỉ dùng sau bước xác nhận.
    danger:
      'bg-error text-on-error rounded-full border border-error hover:bg-error/90 active:scale-[0.98]',
    icon:
      'h-11 w-11 shrink-0 rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-primary hover:border-primary hover:text-on-primary p-0',
  };

  const currentSize = variant === 'icon' ? '' : sizeStyles[size];

  return (
    <button
      className={`${baseStyles} ${variantStyles[variant]} ${currentSize} ${className}`}
      {...props}
    >
      {icon && iconPosition === 'left' && (
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{icon}</span>
      )}
      {children}
      {icon && iconPosition === 'right' && (
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{icon}</span>
      )}
    </button>
  );
};
