import { useLayoutEffect, useRef, useState } from 'react';
import { Button, DropZoneInput } from '../../../components/common';
import { DOCUMENT_REPLACEMENT_TITLE, DocumentReplacementContent } from '../../../components/reading/DocumentReplacementDialog';
import { useDocument } from '../../../context';
import { useDocumentReplacement } from '../../../hooks/useDocumentReplacement';
import { validateFile, validatePastedText } from '../../../lib/document';

export const NEW_DOCUMENT_LABEL = 'Đọc văn bản khác';

interface NewDocumentDialogProps {
  onDismiss: (documentOpened: boolean) => void;
}

const readErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Không thể mở tài liệu. Vui lòng thử lại.';

export function NewDocumentDialog({ onDismiss }: NewDocumentDialogProps) {
  const { submitPastedText, submitFile } = useDocument();
  const { pendingReplacement, requestReplacement, cancelReplacement, confirmReplacement } = useDocumentReplacement();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const confirmationCancelRef = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);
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

  useLayoutEffect(() => {
    if (pendingReplacement) {
      wasConfirming.current = true;
      confirmationCancelRef.current?.focus();
    } else if (wasConfirming.current) {
      wasConfirming.current = false;
      dialogRef.current?.querySelector('textarea')?.focus();
    }
  }, [pendingReplacement]);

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
    if (pendingReplacement) { cancelReplacement(); return; }
    cancelExtraction();
    finish(false);
  }

  function submitText() {
    if (extraction.current) return;
    const validationError = validatePastedText(value);
    if (validationError) { setError(validationError); return; }
    setError(null);
    requestReplacement({ nextTitle: 'Văn bản vừa dán', previewText: value, onConfirm: () => {
      try {
        submitPastedText(value);
        finish(true);
      } catch (error) {
        setError(readErrorMessage(error));
      }
    } });
  }

  function selectFile(file: File) {
    if (extraction.current) return;
    const validationError = validateFile(file);
    if (validationError) { setError(validationError); return; }
    setError(null);
    requestReplacement({ nextTitle: file.name, onConfirm: () => { void extractFile(file); } });
  }

  async function extractFile(file: File) {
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
      {pendingReplacement ? <>
        <div className="relative">
          <h2 id="new-document-title" className="flex min-h-[64px] items-center border-b border-outline-variant pl-6 pr-16 text-xl font-strong">{DOCUMENT_REPLACEMENT_TITLE}</h2>
          <Button type="button" variant="ghost" aria-label="Đóng" onClick={cancelReplacement} className="absolute right-3 top-2.5 h-11 w-11 !p-0">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">close</span>
          </Button>
        </div>
        <DocumentReplacementContent replacement={pendingReplacement} onCancel={cancelReplacement} onConfirm={confirmReplacement} cancelRef={confirmationCancelRef} />
      </> : <div className="p-4 sm:p-6">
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
      </div>}
    </dialog>
  );
}
