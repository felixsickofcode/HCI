import { useRef, useState, type ReactNode } from 'react';
import type { ReadingBlock } from '../../lib/document';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { ReadingTable } from './ReadingTable';

export function SnapshotFigure({ block, textContent }: { block: ReadingBlock; textContent: ReactNode }) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const zoomButtonRef = useRef<HTMLButtonElement>(null);
  const label = `${block.snapshotKind === 'table' ? 'Bảng' : 'Hình'}${block.pageNumber ? ` · Trang ${block.pageNumber}` : ''}`;
  const rows = block.rows?.length ? block.rows : undefined;

  return (
    <figure className="my-8 min-w-0 overflow-hidden rounded-card border border-outline-variant bg-surface-container-lowest" aria-label={label}>
      <figcaption className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant px-4 py-2 text-sm text-on-surface" style={{ letterSpacing: 'normal' }}>
        <span>{block.caption || label}</span>
        <Button
          ref={zoomButtonRef}
          type="button"
          variant="secondary"
          size="sm"
          icon="zoom_in"
          iconPosition="left"
          aria-label={`Phóng to ${label.toLowerCase()}`}
          onClick={() => setLightboxOpen(true)}
        >
          Phóng to
        </Button>
      </figcaption>
      <div className="max-w-full overflow-auto bg-surface-container-low" tabIndex={0} role="region" aria-label={label}>
        <img src={block.imageSrc} width={block.imageWidth} height={block.imageHeight} alt={`${label} giữ bố cục bản gốc`} loading="lazy" decoding="async" style={{ width: '100%', height: 'auto' }} />
      </div>
      {rows ? (
        <details className="border-t border-outline-variant px-4 py-3">
          <summary className="cursor-pointer text-sm" style={{ letterSpacing: 'normal' }}>Bảng dữ liệu để đọc và sao chép</summary>
          <div className="mt-3 text-[0.9em]">
            <ReadingTable rows={rows} label={block.caption || label} caption={block.caption} tableClassName="text-[1em]" />
          </div>
        </details>
      ) : block.text.trim() && (
        <details className="border-t border-outline-variant px-4 py-3">
          <summary className="cursor-pointer text-sm" style={{ letterSpacing: 'normal' }}>Văn bản để đọc và sao chép</summary>
          <div className="mt-3 whitespace-pre-wrap break-words text-[0.9em]">{textContent}</div>
        </details>
      )}
      <Dialog
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        title={block.caption || label}
        returnFocusRef={zoomButtonRef}
        className="max-h-[92vh] sm:max-w-[min(96vw,72rem)]"
      >
        <div
          className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-b border-outline-variant bg-surface-container-low px-6 py-2.5"
          role="group"
          aria-label={`Thu phóng ${label.toLowerCase()}`}
        >
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-label="Thu nhỏ ảnh"
            disabled={zoom === 1}
            onClick={() => setZoom(Math.max(1, zoom - 0.5))}
            className="min-w-[44px] !px-3"
          >
            −
          </Button>
          <output className="w-14 text-center text-sm font-emphasis tabular-nums text-on-surface" aria-live="polite">
            {zoom * 100}%
          </output>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-label="Phóng ảnh lớn hơn"
            disabled={zoom === 3}
            onClick={() => setZoom(Math.min(3, zoom + 0.5))}
            className="min-w-[44px] !px-3"
          >
            +
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto bg-surface-container-low p-4" tabIndex={0} role="region" aria-label={`${label}, có thể cuộn khi phóng to`}>
          <img src={block.imageSrc} width={block.imageWidth} height={block.imageHeight} alt={`${label} giữ bố cục bản gốc`} decoding="async" style={{ width: `${zoom * 100}%`, maxWidth: 'none', height: 'auto' }} />
        </div>
      </Dialog>
    </figure>
  );
}
