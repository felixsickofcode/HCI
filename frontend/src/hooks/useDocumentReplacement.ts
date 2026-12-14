import { useRef, useState } from 'react';
import { useDocument } from '../context';

export interface DocumentReplacement {
  currentTitle: string;
  nextTitle: string;
  previewText?: string;
}

interface DocumentReplacementRequest {
  nextTitle: string;
  previewText?: string;
  onConfirm: () => void;
}

/** Giữ tài liệu hiện tại cho tới khi người đọc xác nhận mở tài liệu mới. */
export function useDocumentReplacement() {
  const { document } = useDocument();
  const [pendingReplacement, setPendingReplacement] = useState<DocumentReplacement | null>(null);
  const pendingAction = useRef<(() => void) | null>(null);

  function requestReplacement({ nextTitle, previewText, onConfirm }: DocumentReplacementRequest) {
    if (!document) {
      onConfirm();
      return;
    }
    pendingAction.current = onConfirm;
    setPendingReplacement({ currentTitle: document.title, nextTitle, previewText });
  }

  function cancelReplacement() {
    pendingAction.current = null;
    setPendingReplacement(null);
  }

  function confirmReplacement() {
    const action = pendingAction.current;
    cancelReplacement();
    action?.();
  }

  return { pendingReplacement, requestReplacement, cancelReplacement, confirmReplacement };
}
