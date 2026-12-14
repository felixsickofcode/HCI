import React from 'react';

export type DocumentFormatsProps = React.HTMLAttributes<HTMLUListElement>;

// Keep the homepage's format and privacy strip identical wherever it is used.
export const DocumentFormats: React.FC<DocumentFormatsProps> = ({ className = '', ...props }) => (
  <ul
    aria-label="Định dạng hỗ trợ"
    className={`mt-4 flex w-full max-w-3xl flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-label text-on-surface-variant select-none ${className}`}
    {...props}
  >
    {[
      { icon: 'description', label: 'Word' },
      { icon: 'picture_as_pdf', label: 'PDF' },
      { icon: 'image', label: 'Ảnh' },
      { icon: 'content_paste', label: 'Văn bản dán' },
    ].map(({ icon, label }) => (
      <li key={label} className="flex items-center gap-1.5">
        <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
          {icon}
        </span>
        {label}
      </li>
    ))}
    <li
      className="flex items-center gap-1.5 sm:border-l sm:border-outline-variant sm:pl-5"
      title="Tệp chỉ dùng để trích xuất chữ, không được lưu lại"
    >
      <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
        lock
      </span>
      Không lưu tệp
    </li>
  </ul>
);
