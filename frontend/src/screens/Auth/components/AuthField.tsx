import React from 'react';
import { Input } from '../../../components/common';

export interface AuthFieldProps {
  id: string;
  label: string;
  icon: 'mail' | 'lock' | 'person';
  value: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  onChange: (value: string) => void;
  trailing?: React.ReactNode;
}

export const AuthField: React.FC<AuthFieldProps> = ({
  id, label, icon, value, type = 'text', placeholder, autoComplete, onChange, trailing,
}) => (
  <div>
    <label htmlFor={id} className="mb-2 block text-sm font-emphasis text-on-surface-variant">
      {label}
    </label>
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-outline">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-5 w-5">
          {icon === 'mail' && <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>}
          {icon === 'lock' && <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" /></>}
          {icon === 'person' && <><circle cx="12" cy="7" r="4" /><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2" /></>}
        </svg>
      </span>
      <Input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
        containerClassName="min-h-12"
        className={trailing ? 'py-2.5 pl-8 pr-12' : 'py-2.5 pl-8'}
      />
      {trailing && <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>}
    </div>
  </div>
);

export const PasswordIcon: React.FC<{ revealed: boolean }> = ({ revealed }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-5 w-5">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
    {revealed && <path d="m3 3 18 18" />}
  </svg>
);
