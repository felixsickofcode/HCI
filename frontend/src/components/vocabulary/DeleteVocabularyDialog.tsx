import { useEffect, useRef } from 'react';
import { Button } from '../common';

export interface DeleteVocabularyDialogProps {
  total?: number;
  signedIn: boolean;
  busy: boolean;
  error?: string;
  onDelete: () => void;
  onClose: () => void;
}

export const DeleteVocabularyDialog: React.FC<DeleteVocabularyDialogProps> = ({
  total,
  signedIn,
  busy,
  error,
  onDelete,
  onClose,
}) => {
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
      className="w-[calc(100%_-_2rem)] max-w-md rounded-panel border border-outline-variant bg-surface-container-lowest p-6 text-on-surface shadow-ui-float backdrop:bg-on-surface/40 dark:backdrop:bg-background/80"
    >
      <h2 id="delete-word-title" className="font-headline text-xl font-strong text-on-surface">
        Xóa {total === undefined ? 'toàn bộ từ' : `toàn bộ ${total} từ`} trong danh sách Từ khó{' '}
        {signedIn ? 'của tài khoản' : 'trên thiết bị này'}?
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-on-surface-variant">
        Mọi từ đã lưu và ghi chú cá nhân sẽ bị xóa vĩnh viễn. Thao tác này không thể hoàn tác.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm font-emphasis text-error">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <Button autoFocus type="button" variant="secondary" size="sm" onClick={onClose} disabled={busy}>
          Giữ lại
        </Button>
        <Button type="button" variant="danger" size="sm" onClick={onDelete} disabled={busy}>
          {busy ? 'Đang xóa…' : total === undefined ? 'Xóa toàn bộ' : `Xóa ${total} từ`}
        </Button>
      </div>
    </dialog>
  );
};
