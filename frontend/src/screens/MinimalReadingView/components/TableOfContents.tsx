import type { ReadingBlock } from '../../../lib/document';
import type { ThemePalette } from '../../../context/DisplaySettingsProvider';

interface TableOfContentsProps {
  blocks: ReadingBlock[];
  open: boolean;
  onToggle: () => void;
  onJump: (blockId: string) => void;
  theme: ThemePalette;
}

// Nút "Mục lục" full-width dưới dòng meta + danh mục đề mục/đoạn, theo mẫu thiết kế.
export function TableOfContents({ blocks, open, onToggle, onJump, theme }: TableOfContentsProps) {
  const items = blocks
    .filter((block) => block.text.trim().length > 0 && ['heading', 'paragraph', 'quote'].includes(block.type));
  if (!items.length) return null;

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex min-h-[56px] w-full items-center gap-3 border-0 bg-transparent text-left font-label text-[15px] font-semibold transition-colors"
        style={{ borderBottom: `1px solid ${theme.hair}`, color: theme.fg }}
      >
        <span className="material-symbols-outlined text-[20px]" style={{ color: theme.secondaryText }} aria-hidden="true">
          toc
        </span>
        <span className="flex-1">Mục lục</span>
        <span
          className="material-symbols-outlined text-[20px]"
          style={{ color: theme.secondaryText }}
          aria-hidden="true"
        >
          {open ? 'expand_less' : 'expand_more'}
        </span>
      </button>
      {open && (
        <nav
          aria-label="Mục lục tài liệu"
          className="max-h-[320px] overflow-y-auto py-2 pl-8 font-label text-[15px] leading-[2.4]"
          style={{ borderBottom: `1px solid ${theme.hair}` }}
        >
          {items.map((block, index) => {
            const isHeading = block.type === 'heading';
            const text = block.text.trim();
            const label = isHeading
              ? text
              : `Đoạn ${index + 1} — ${text.length > 56 ? `${text.slice(0, 56)}…` : text}`;
            return (
              <button
                key={block.id}
                type="button"
                onClick={() => onJump(block.id)}
                className={`block w-full max-w-full truncate rounded px-2 text-left transition-opacity hover:opacity-80 ${
                  isHeading ? 'font-semibold' : ''
                }`}
                style={{ color: isHeading ? theme.fg : theme.secondaryText }}
                title={label}
              >
                {label}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
