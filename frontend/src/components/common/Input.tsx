import React, { useRef, useState } from 'react';
import { ACCEPT_ATTR } from '../../lib/document';
import { ClickSpark } from './ClickSpark';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon?: string;
  containerClassName?: string;
  /** `outline` (mặc định): nền sáng + viền mảnh. `filled`: nền xám nhạt, không viền, dùng cho ô tìm kiếm trong thanh bên. */
  variant?: 'outline' | 'filled';
}

const INPUT_VARIANTS = {
  outline:
    'bg-surface-container-lowest border border-outline-variant hover:border-outline/40 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20',
  filled:
    'bg-surface-container hover:bg-surface-container-high dark:bg-white/[0.06] dark:hover:bg-white/[0.08] focus-within:bg-surface-container-lowest dark:focus-within:bg-white/[0.08] focus-within:ring-2 focus-within:ring-primary/50',
} as const;

export const Input: React.FC<InputProps> = ({
  icon,
  className = '',
  containerClassName = '',
  variant = 'outline',
  ...props
}) => {
  return (
    <div
      className={`flex items-center gap-3 px-3.5 min-h-[44px] rounded-control transition-colors ${INPUT_VARIANTS[variant]} ${containerClassName}`}
    >
      {icon && (
        <span className="material-symbols-outlined text-outline text-[20px] select-none" aria-hidden="true">
          {icon}
        </span>
      )}
      <input
        className={`w-full bg-transparent text-base text-on-surface placeholder:text-outline focus:outline-none font-body disabled:cursor-not-allowed disabled:text-on-surface-variant ${className}`}
        {...props}
      />
    </div>
  );
};


export interface DropZoneInputProps {
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  onFileSelect?: (file: File) => void;
  onSubmit?: () => void;
  onCancel?: () => void;
  isLoading?: boolean;
  error?: string | null;
  fileName?: string | null;
  submitText?: string;
  uploadText?: string;
  className?: string;
}

export const DropZoneInput: React.FC<DropZoneInputProps> = ({
  value,
  onChange,
  placeholder = 'Dán văn bản cần đọc…',
  onFileSelect,
  onSubmit,
  onCancel,
  isLoading = false,
  error = null,
  fileName = null,
  submitText = 'Đọc ngay',
  uploadText = 'Tải file',
  className = '',
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const pickFile = (file?: File) => {
    if (file && onFileSelect) onFileSelect(file);
  };

  const canSubmit = !isLoading && (value ?? '').trim().length > 0;
  // Nút tròn 36px nằm giữa vùng bấm 44px (kiểu ô hỏi của Notion: ít chữ, chỉ icon).
  const iconButton =
    'group grid h-11 w-11 shrink-0 place-items-center rounded-full disabled:cursor-not-allowed';
  const iconFace = 'grid h-9 w-9 place-items-center rounded-full transition-colors';

  return (
    <div className={`relative w-full max-w-2xl ${className}`}>
      {/* Ô nhập kích thước cố định: ô chữ ở trên, thanh icon ở dưới. Dán dài thì cuộn bên trong;
          kéo thả tệp chỉ đổi màu viền/nền, không đổi kích thước. */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isLoading) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (!isLoading) pickFile(e.dataTransfer.files[0]);
        }}
        className={`rounded-panel border bg-surface-container-lowest shadow-card-subtle transition-colors ${
          isDragging
            ? 'border-primary bg-primary-fixed/30'
            : 'border-outline-variant hover:border-outline/40 focus-within:border-primary'
        }`}
      >
        <textarea
          rows={2}
          value={value}
          onChange={onChange}
          placeholder={isDragging ? 'Thả tệp vào đây…' : placeholder}
          disabled={isLoading}
          aria-label="Văn bản cần đọc"
          className="block h-[76px] w-full resize-none overflow-y-auto bg-transparent px-4 pt-3.5 font-body text-base leading-6 text-on-surface placeholder:text-outline focus:outline-none disabled:cursor-not-allowed"
        />

        <div className="flex items-center gap-1 px-1.5 pb-1.5">
          {onFileSelect && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept={ACCEPT_ATTR}
                hidden
                aria-label="Chọn tệp Word DOCX, PDF hoặc ảnh"
                onChange={(e) => {
                  pickFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={isLoading}
                onClick={() => fileRef.current?.click()}
                aria-label={`${uploadText}: Word DOCX, PDF hoặc ảnh`}
                title={`${uploadText} (DOCX, PDF, ảnh)`}
                className={iconButton}
              >
                <span className={`${iconFace} text-on-surface-variant group-hover:bg-surface-container dark:group-hover:bg-white/[0.08] group-hover:text-on-surface group-disabled:opacity-50`}>
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">add</span>
                </span>
              </button>
            </>
          )}

          {/* Giữa thanh: tên tệp đang xử lý (một dòng, không làm ô cao lên) */}
          <p className="min-w-0 flex-1 truncate px-1 text-sm font-label text-on-surface-variant" title={isLoading && fileName ? fileName : undefined}>
            {isLoading ? `Đang xử lý${fileName ? ` “${fileName}”` : ''}…` : ''}
          </p>

          {isLoading && onCancel ? (
            <button type="button" onClick={onCancel} aria-label="Hủy xử lý tệp" title="Hủy" className={iconButton}>
              <span className={`${iconFace} bg-surface-container-high text-on-surface group-hover:bg-surface-container-highest`}>
                <span className="material-symbols-outlined text-[18px] [font-variation-settings:'FILL'_1]" aria-hidden="true">stop</span>
              </span>
            </button>
          ) : (
            // Bấm gửi: vài tia sáng ngắn bắn ra quanh nút (0.4s, tắt khi giảm chuyển động).
            <ClickSpark>
              <button
                type="button"
                onClick={onSubmit}
                disabled={!canSubmit}
                aria-label={submitText}
                title={submitText}
                className={iconButton}
              >
                <span
                  className={`${iconFace} ${
                    canSubmit
                      ? 'bg-primary text-on-primary group-hover:bg-primary-container group-active:scale-[0.96]'
                      : 'bg-surface-container-high text-outline'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_upward</span>
                </span>
              </button>
            </ClickSpark>
          )}
        </div>
      </div>

      {/* Dòng trạng thái: chỉ dùng cho lỗi; giữ sẵn một dòng để không đẩy nội dung bên dưới */}
      <div aria-live="polite" className="mt-2 min-h-6 text-center text-sm font-label">
        {isLoading ? (
          <span className="text-on-surface-variant">Tệp scan hoặc ảnh có thể mất vài chục giây.</span>
        ) : error ? (
          <span role="alert" className="text-error">
            {error}
          </span>
        ) : null}
      </div>
    </div>
  );
};
