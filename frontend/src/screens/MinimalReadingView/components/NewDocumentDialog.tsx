import { useLayoutEffect, useRef, useState } from 'react';
import { Button, DropZoneInput } from '../../../components/common';
import { useDocument } from '../../../context';

export const NEW_DOCUMENT_LABEL = 'Đọc văn bản khác';

interface NewDocumentDialogProps {
  onDismiss: (documentOpened: boolean) => void;
}

const readErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Không thể mở tài liệu. Vui lòng thử lại.';

export function NewDocumentDialog({ onDismiss }: NewDocumentDialogProps) {
  const { submitPastedText, submitFile } = useDocument();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const extraction = useRef<AbortController | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector('textarea')?.focus();
    return () => {
      extraction.current?.abort();
      if (dialog.open) dialog.close();
    };
  }, []);

  function finish(documentOpened: boolean) {
    dialogRef.current?.close();
    onDismiss(documentOpened);
  }

  function cancelExtraction() {
    extraction.current?.abort();
    extraction.current = null;
    setFileName(null);
  }

  function dismiss() {
    cancelExtraction();
    finish(false);
  }

  function submitText() {
    if (extraction.current) return;
    try {
      submitPastedText(value);
      finish(true);
    } catch (error) {
      setError(readErrorMessage(error));
    }
  }

  async function selectFile(file: File) {
    if (extraction.current) return;
    const controller = new AbortController();
    extraction.current = controller;
    setFileName(file.name);
    setError(null);
    try {
      await submitFile(file, controller.signal);
      if (!controller.signal.aborted) finish(true);
    } catch (error) {
      if (!controller.signal.aborted) setError(readErrorMessage(error));
    } finally {
      if (extraction.current === controller) {
        extraction.current = null;
        setFileName(null);
      }
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="new-document-title"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto overflow-x-hidden rounded-panel border border-outline-variant bg-surface-container-lowest p-0 text-on-surface shadow-ui-float backdrop:bg-on-surface/30 dark:backdrop:bg-background/75"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div className="p-4 sm:p-6">
        <h2 id="new-document-title" className="mb-4 font-headline text-xl font-strong">{NEW_DOCUMENT_LABEL}</h2>
        <DropZoneInput
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          onSubmit={submitText}
          onFileSelect={(file) => void selectFile(file)}
          onCancel={cancelExtraction}
          isLoading={fileName !== null}
          error={error}
          fileName={fileName}
          uploadText="Chọn tệp"
        />
        <div className="mt-2 flex justify-end">
          <Button type="button" variant="ghost" onClick={dismiss}>Hủy</Button>
        </div>
      </div>
    </dialog>
  );
}
