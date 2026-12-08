import type { SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

const classes = 'block w-full min-h-11 rounded-control border border-outline-variant bg-surface-container-lowest px-3.5 py-3 text-base leading-relaxed text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-surface-container disabled:text-on-surface-variant';
export const Textarea: React.FC<TextareaHTMLAttributes<HTMLTextAreaElement>> = ({ className = '', ...props }) => <textarea className={`${classes} resize-y ${className}`} {...props} />;
export const Select: React.FC<SelectHTMLAttributes<HTMLSelectElement>> = ({ className = '', ...props }) => <select className={`${classes} ${className}`} {...props} />;
