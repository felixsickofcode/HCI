import { useEffect, useRef } from 'react';
import type { ThemePalette } from '../../context/DisplaySettingsProvider';
import { DEFAULT_VOCABULARY_THEME } from './vocabulary-theme';

export interface DeleteVocabularyDialogProps {
  total?: number;
  signedIn: boolean;
  busy: boolean;
  error?: string;
  theme?: ThemePalette;
  onDelete: () => void;
  onClose: () => void;
}

export function DeleteVocabularyDialog({
  total,
  signedIn,
  busy,
  error,
  theme = DEFAULT_VOCABULARY_THEME,
  onDelete,
  onClose,
}: DeleteVocabularyDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    const previous = document.activeElement;
    el?.showModal();
    return () => {
      el?.close();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        if (busy) event.preventDefault();
        else onClose();
      }}
      aria-labelledby="delete-word-title"
      className="w-[calc(100%_-_2rem)] max-w-md rounded-panel p-6 shadow-ui-float backdrop:bg-black/35"
      style={{
        backgroundColor: theme.panelBg,
        color: theme.fg,
        border: `1px solid ${theme.border}`,
      }}
    >
      <h2 id="delete-word-title" className="font-headline text-lg font-strong">
        Xóa {total === undefined ? 'toàn bộ từ' : `toàn bộ ${total} từ`} trong danh sách Từ khó{' '}
        {signedIn ? 'của tài khoản' : 'trên thiết bị này'}?
      </h2>
      <p className="mt-3 text-sm leading-relaxed" style={{ color: theme.secondaryText }}>
        Mọi từ đã lưu, ghi chú cá nhân và từ đang chờ hoàn tác đều sẽ bị xóa vĩnh viễn. Thao tác này không thể hoàn tác.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm font-emphasis" style={{ color: theme.errorFg }}>
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3 font-label text-sm">
        <button
          autoFocus
          type="button"
          onClick={onClose}
          disabled={busy}
          className="rounded-full px-5 py-2.5 font-emphasis"
          style={{
            backgroundColor: theme.surfaceBg,
            border: `1px solid ${theme.border}`,
            color: theme.fg,
          }}
        >
          Giữ lại
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={busy}
          className="rounded-full bg-error px-5 py-2.5 font-strong text-on-error disabled:opacity-50"
        >
          {busy ? 'Đang xóa…' : total === undefined ? 'Xóa toàn bộ' : `Xóa ${total} từ`}
        </button>
      </div>
    </dialog>
  );
}
