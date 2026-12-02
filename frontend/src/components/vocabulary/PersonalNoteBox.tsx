import { useEffect, useRef, useState } from 'react';
import type { ThemePalette } from '../../context/DisplaySettingsProvider';
import { DEFAULT_VOCABULARY_THEME } from './vocabulary-theme';
import type { MutationResult } from '../../types/vocabulary';

export interface PersonalNoteBoxProps {
  term: string;
  note: string | null;
  busy?: boolean;
  theme?: ThemePalette;
  onSaveNote: (nextNote: string | null) => MutationResult<unknown> | Promise<MutationResult<unknown>>;
}

export function PersonalNoteBox({
  term,
  note,
  busy = false,
  theme = DEFAULT_VOCABULARY_THEME,
  onSaveNote,
}: PersonalNoteBoxProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [localError, setLocalError] = useState('');
  const [saving, setSaving] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const editing = draft !== null;
  const disabled = busy || saving;

  useEffect(() => {
    if (editing) inputRef.current?.focus({ preventScroll: true });
  }, [editing]);

  const closeEditor = () => {
    setDraft(null);
    setLocalError('');
    requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
  };

  return (
    <div
      className="rounded-2xl p-4"
      style={{
        backgroundColor: theme.bg,
        border: `1px dashed ${theme.borderStrong}`,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="font-label text-[11px] font-bold uppercase tracking-wider"
          style={{ color: theme.secondaryText }}
        >
          Ghi chú cá nhân
        </span>
        {!editing && (
          <button
            ref={triggerRef}
            type="button"
            disabled={disabled}
            onClick={() => {
              setLocalError('');
              setDraft(note ?? '');
            }}
            className="inline-flex items-center gap-1 font-label text-xs font-semibold transition-opacity hover:opacity-85 disabled:opacity-50"
            style={{ color: theme.activeFg }}
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">edit</span>
            <span>{note ? 'Sửa ghi chú' : 'Thêm ghi chú'}</span>
          </button>
        )}
      </div>

      {!editing ? (
        note ? (
          <p className="vocabulary-reading-text mt-2 whitespace-pre-wrap break-words" style={{ color: theme.fg }}>
            {note}
          </p>
        ) : (
          <p className="mt-1.5 text-xs leading-relaxed" style={{ color: theme.secondaryText }}>
            Chưa có ghi chú riêng. Bấm “Thêm ghi chú” để viết mẹo nhớ theo cách hiểu của bạn.
          </p>
        )
      ) : (
        <form
          className="mt-2.5 space-y-2.5"
          onSubmit={async (event) => {
            event.preventDefault();
            if (disabled) return;
            setLocalError('');
            setSaving(true);
            try {
              const result = await onSaveNote(draft.trim() || null);
              if (result.ok) closeEditor();
              else setLocalError(result.message);
            } catch (err) {
              setLocalError(err instanceof Error ? err.message : 'Chưa lưu được ghi chú.');
            } finally {
              setSaving(false);
            }
          }}
        >
          <label className="block text-xs font-label" style={{ color: theme.secondaryText }}>
            <span className="sr-only">Ghi chú cho “{term}”</span>
            <textarea
              ref={inputRef}
              rows={2}
              value={draft}
              maxLength={2000}
              disabled={disabled}
              placeholder="Ví dụ: liên tưởng gốc từ, từ trái nghĩa hoặc mẹo dễ nhớ…"
              onChange={(event) => setDraft(event.target.value)}
              className="vocabulary-reading-text mt-1 block w-full rounded-xl px-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                backgroundColor: theme.panelBg,
                border: `1px solid ${theme.borderStrong}`,
                color: theme.fg,
              }}
            />
          </label>
          {localError && (
            <p role="alert" className="text-xs font-label font-medium" style={{ color: theme.errorFg }}>
              {localError}
            </p>
          )}
          <div className="flex items-center gap-2.5 font-label text-xs">
            <button
              type="submit"
              disabled={disabled}
              className="rounded-full px-4 py-1.5 font-semibold transition-opacity hover:opacity-95 disabled:opacity-50"
              style={{ backgroundColor: theme.accent, color: theme.accentFg }}
            >
              {disabled ? 'Đang lưu…' : 'Lưu thay đổi'}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={closeEditor}
              className="rounded-full px-3.5 py-1.5 font-medium transition-colors"
              style={{
                backgroundColor: theme.surfaceBg,
                border: `1px solid ${theme.border}`,
                color: theme.fg,
              }}
            >
              Hủy
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
