import type { RefObject } from 'react';
import { Button, Dialog } from '../common';
import type { DocumentReplacement } from '../../hooks/useDocumentReplacement';
import { normalizePastedText } from '../../lib/document';

export const DOCUMENT_REPLACEMENT_TITLE = 'Mở văn bản mới?';

interface DocumentReplacementContentProps {
  replacement: DocumentReplacement;
  onCancel: () => void;
  onConfirm: () => void;
  cancelRef?: RefObject<HTMLButtonElement | null>;
}

export const DocumentReplacementContent: React.FC<DocumentReplacementContentProps> = ({ replacement, onCancel, onConfirm, cancelRef }) => {
  const characters = Array.from(normalizePastedText(replacement.previewText ?? ''));
  const preview = characters.slice(0, 180).join('') + (characters.length > 180 ? '…' : '');

  return <>
    <div className="overflow-y-auto px-6 py-5">
      <p className="break-words text-base leading-relaxed text-on-surface-variant">
        Bạn đang đọc <strong className="font-emphasis text-on-surface">{replacement.currentTitle}</strong>.
      </p>
      <p className="mt-2 break-words text-base leading-relaxed text-on-surface-variant">
        Mở <strong className="font-emphasis text-on-surface">{replacement.nextTitle}</strong> để thay văn bản hiện tại?
      </p>
      {preview && <p className="mt-4 rounded-control bg-surface-container-low px-4 py-3 text-sm leading-relaxed text-on-surface-variant">
        <span className="line-clamp-3 break-words">{preview}</span>
      </p>}
    </div>
    <div className="flex flex-wrap justify-end gap-3 border-t border-outline-variant px-6 py-4">
      <Button ref={cancelRef} type="button" variant="secondary" onClick={onCancel}>Giữ văn bản hiện tại</Button>
      <Button type="button" variant="primary-solid" onClick={onConfirm}>Mở văn bản mới</Button>
    </div>
  </>;
};

interface DocumentReplacementDialogProps {
  replacement: DocumentReplacement | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DocumentReplacementDialog: React.FC<DocumentReplacementDialogProps> = ({ replacement, onCancel, onConfirm }) => (
  <Dialog open={replacement !== null} onClose={onCancel} title={DOCUMENT_REPLACEMENT_TITLE} className="max-w-xl">
    {replacement && <DocumentReplacementContent replacement={replacement} onCancel={onCancel} onConfirm={onConfirm} />}
  </Dialog>
);
