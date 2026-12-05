import type { ThemePalette } from '../../context/DisplaySettingsProvider';
import type { VocabularyEntry } from '../../types/vocabulary';
import { DEFAULT_VOCABULARY_THEME } from './vocabulary-theme';

function extractContextSentence(text: string, start: number, end: number): [number, number] {
  // Both DOM Range offsets and Intl.Segmenter indices use UTF-16 code units.
  const sentences = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter('vi', { granularity: 'sentence' }).segment(text), (part) => part.index)
    : Array.from(text.matchAll(/[^.!?…\n]+[.!?…]*|\n+/gu), (match) => match.index);
  const left = sentences.findLast((index) => index <= start) ?? 0;
  const right = sentences.find((index) => index >= end) ?? text.length;
  return [left, right];
}

export interface WordContextProps {
  entry: VocabularyEntry;
  theme?: ThemePalette;
  speechSupported?: boolean;
  speakingSentence?: boolean;
  onSpeakSentence?: (sentence: string) => void;
}

export function WordContext({
  entry,
  theme = DEFAULT_VOCABULARY_THEME,
  speechSupported = false,
  speakingSentence = false,
  onSpeakSentence,
}: WordContextProps) {
  const { contextText: text, term } = entry;
  let { start, end } = entry;
  const unresolved = start == null || end == null || text.slice(start, end) !== term;

  if (unresolved) {
    // Older imports without offsets can be highlighted only if the match is unambiguous.
    const index = text.indexOf(term);
    if (index < 0 || index !== text.lastIndexOf(term)) {
      return (
        <div
          className="flex h-full flex-col justify-between rounded-2xl p-4"
          style={{
            backgroundColor: theme.surfaceBg,
            borderLeft: `3px solid ${theme.accent}`,
          }}
        >
          <div>
            <p
              className="mb-2 font-label text-[11px] font-bold uppercase tracking-wider"
              style={{ color: theme.secondaryText }}
            >
              Câu ngữ cảnh gặp từ
            </p>
            <blockquote className="vocabulary-reading-text whitespace-pre-wrap break-words">{text}</blockquote>
          </div>
          {speechSupported && onSpeakSentence && (
            <div className="mt-3 flex items-center justify-between pt-1 text-xs font-label">
              <button
                type="button"
                onClick={() => onSpeakSentence(text)}
                aria-pressed={speakingSentence}
                className="inline-flex items-center gap-1.5 font-semibold transition-opacity hover:opacity-85"
                style={{ color: theme.activeFg }}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {speakingSentence ? 'stop_circle' : 'volume_up'}
                </span>
                <span>{speakingSentence ? 'Dừng nghe câu' : 'Nghe câu'}</span>
              </button>
            </div>
          )}
        </div>
      );
    }
    start = index;
    end = index + term.length;
  }

  const validStart = start!;
  const validEnd = end!;
  const [left, right] = extractContextSentence(text, validStart, validEnd);
  const sentencePlain = text.slice(left, right).trim();
  const hasFullParagraph = Boolean(text.slice(0, left).trim() || text.slice(right).trim());

  const highlight = (
    <mark
      className="rounded px-1 py-0.5 font-semibold"
      style={{
        backgroundColor: theme.highlightBg,
        color: theme.highlightFg,
      }}
    >
      {text.slice(validStart, validEnd)}
    </mark>
  );

  return (
    <div
      className="flex h-full flex-col justify-between rounded-2xl p-4 whitespace-pre-wrap break-words leading-relaxed"
      style={{
        backgroundColor: theme.surfaceBg,
        borderLeft: `3px solid ${theme.accent}`,
      }}
    >
      <div>
        <p
          className="mb-2 font-label text-[11px] font-bold uppercase tracking-wider"
          style={{ color: theme.secondaryText }}
        >
          Câu ngữ cảnh gặp từ
        </p>
        <blockquote className="vocabulary-reading-text">{text.slice(left, validStart)}{highlight}{text.slice(validEnd, right).trimEnd()}</blockquote>
      </div>

      {(hasFullParagraph || (speechSupported && onSpeakSentence)) && (
        <div className="mt-3 pt-1 font-label text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {speechSupported && onSpeakSentence ? (
              <button
                type="button"
                onClick={() => onSpeakSentence(sentencePlain)}
                aria-pressed={speakingSentence}
                className="inline-flex items-center gap-1.5 font-semibold transition-opacity hover:opacity-85"
                style={{ color: theme.activeFg }}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {speakingSentence ? 'stop_circle' : 'volume_up'}
                </span>
                <span>{speakingSentence ? 'Dừng nghe câu' : 'Nghe câu'}</span>
              </button>
            ) : <span />}

            {hasFullParagraph && (
              <details className="w-full text-xs">
                <summary
                  className="cursor-pointer select-none text-right font-semibold"
                  style={{ color: theme.secondaryText }}
                >
                  Xem cả đoạn
                </summary>
                <blockquote
                  className="vocabulary-reading-text mt-2.5 rounded-xl p-3 text-left"
                  style={{
                    backgroundColor: theme.controlBg,
                    border: `1px solid ${theme.border}`,
                    color: theme.fg,
                  }}
                >
                  {text.slice(0, validStart)}{highlight}{text.slice(validEnd)}
                </blockquote>
              </details>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
