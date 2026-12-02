import type { ThemePalette } from '../../context/DisplaySettingsProvider';
import { WORD_TYPES } from '../../lib/vocabulary-constants';
import type { EnrichedVocabularyEntry, MasteryLevel, MutationResult, WordType } from '../../types/vocabulary';
import type { ActiveSpeechTarget, SpeakMode } from '../../lib/vocabulary-speech';
import { PersonalNoteBox } from './PersonalNoteBox';
import { WordContext } from './WordContext';
import { DEFAULT_VOCABULARY_THEME } from './vocabulary-theme';

const MASTERY_OPTIONS: { value: MasteryLevel; label: string }[] = [
  { value: 'new', label: 'Mới lưu' },
  { value: 'practicing', label: 'Đang ôn' },
  { value: 'mastered', label: 'Đã nhớ' },
];

function masteryActiveStyle(level: MasteryLevel, theme: ThemePalette): React.CSSProperties {
  if (level === 'new') {
    return {
      backgroundColor: theme.warningBg,
      color: theme.warningFg,
      fontWeight: 700,
    };
  }
  if (level === 'practicing') {
    return {
      backgroundColor: theme.accentSoft,
      color: theme.activeFg,
      fontWeight: 700,
    };
  }
  return theme.isDark
    ? { backgroundColor: '#1B4332', color: '#86EFAC', fontWeight: 700 }
    : { backgroundColor: '#DCFCE7', color: '#166534', fontWeight: 700 };
}

const formatSavedDate = (iso: string) => {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return '';
  return new Date(time).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

export interface WordCardProps {
  item: EnrichedVocabularyEntry;
  theme?: ThemePalette;
  busy?: boolean;
  speechSupported?: boolean;
  activeSpeech?: ActiveSpeechTarget | null;
  onSpeak?: (entryId: string | number, text: string, mode: SpeakMode) => void;
  onChangeMastery: (id: string | number, level: MasteryLevel) => void;
  onTogglePin: (id: string | number, nextPinned: boolean) => void;
  onChangeWordType: (id: string | number, wordType: WordType) => void;
  onSavePersonalNote: (id: string | number, note: string | null) => MutationResult<unknown> | Promise<MutationResult<unknown>>;
  onDelete: (id: string | number) => void;
}

export function WordCard({
  item,
  theme = DEFAULT_VOCABULARY_THEME,
  busy = false,
  speechSupported = false,
  activeSpeech = null,
  onSpeak,
  onChangeMastery,
  onTogglePin,
  onChangeWordType,
  onSavePersonalNote,
  onDelete,
}: WordCardProps) {
  const savedDate = formatSavedDate(item.createdAt);
  const speakingNormal = activeSpeech?.entryId === item.id && activeSpeech.mode === 'normal';
  const speakingSlow = activeSpeech?.entryId === item.id && activeSpeech.mode === 'slow';
  const speakingSentence = activeSpeech?.entryId === item.id && activeSpeech.mode === 'sentence';

  return (
    <li
      className="rounded-3xl p-5 sm:p-6 transition-shadow duration-200"
      style={{
        backgroundColor: theme.panelBg,
        border: `1px solid ${theme.border}`,
        boxShadow: theme.isDark
          ? '0 10px 28px rgba(0, 0, 0, 0.28)'
          : '0 12px 30px -15px rgba(27, 28, 29, 0.05)',
      }}
    >
      {/* Hàng tiêu đề thẻ: Từ khóa, Loại từ, Phát âm, Ngày lưu, Mức độ nhớ, Ghim, Xóa */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h2
            className="break-words font-headline text-xl sm:text-[23px] font-semibold leading-snug"
            style={{ color: theme.activeFg }}
          >
            {item.term}
          </h2>

          <label className="inline-flex items-center">
            <span className="sr-only">Loại từ của {item.term}</span>
            <select
              aria-label={`Loại từ của ${item.term}`}
              value={item.resolvedWordType}
              onChange={(event) => onChangeWordType(item.id, event.target.value as WordType)}
              className="cursor-pointer rounded-full px-2.5 py-1 font-label text-xs font-medium focus:outline-none"
              style={{
                backgroundColor: theme.surfaceBg,
                border: `1px solid ${theme.border}`,
                color: theme.secondaryText,
              }}
            >
              {WORD_TYPES.map((wt) => (
                <option key={wt} value={wt}>
                  {wt}
                </option>
              ))}
            </select>
          </label>

          {speechSupported && onSpeak && (
            <div className="inline-flex items-center gap-1.5 font-label text-xs">
              <button
                type="button"
                aria-label={`Nghe từ ${item.term}`}
                aria-pressed={speakingNormal}
                onClick={() => onSpeak(item.id, item.term, 'normal')}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold transition-transform active:scale-95"
                style={{
                  backgroundColor: speakingNormal ? theme.accent : theme.accentSoft,
                  color: speakingNormal ? theme.accentFg : theme.activeFg,
                }}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  {speakingNormal ? 'stop' : 'volume_up'}
                </span>
                <span>Nghe</span>
              </button>

              <button
                type="button"
                aria-label={`Nghe chậm từ ${item.term}`}
                aria-pressed={speakingSlow}
                onClick={() => onSpeak(item.id, item.term, 'slow')}
                className="inline-flex items-center rounded-full px-2.5 py-1 font-medium transition-transform active:scale-95"
                style={{
                  backgroundColor: speakingSlow ? theme.accent : theme.surfaceBg,
                  color: speakingSlow ? theme.accentFg : theme.secondaryText,
                  border: `1px solid ${speakingSlow ? theme.accent : theme.border}`,
                }}
              >
                0.75x Chậm
              </button>
            </div>
          )}

          {savedDate && (
            <span className="font-label text-xs" style={{ color: theme.secondaryText }}>
              Lưu {savedDate}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={`Mức độ nhớ của ${item.term}`}
            className="inline-flex items-center rounded-full p-0.5 font-label text-xs"
            style={{
              backgroundColor: theme.surfaceBg,
              border: `1px solid ${theme.border}`,
            }}
          >
            {MASTERY_OPTIONS.map((opt) => {
              const active = item.masteryLevel === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeMastery(item.id, opt.value)}
                  className="rounded-full px-2.5 py-1 transition-colors"
                  style={
                    active
                      ? masteryActiveStyle(opt.value, theme)
                      : { color: theme.secondaryText }
                  }
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-label={item.isPinned ? `Bỏ ghim từ ${item.term}` : `Ghim từ ${item.term}`}
            aria-pressed={item.isPinned}
            title={item.isPinned ? 'Bỏ ghim ưu tiên' : 'Ghim từ quan trọng lên đầu'}
            onClick={() => onTogglePin(item.id, !item.isPinned)}
            className="flex h-8 w-8 items-center justify-center rounded-full transition-colors"
            style={{
              backgroundColor: item.isPinned ? theme.warningBg : 'transparent',
              color: item.isPinned ? theme.warningFg : theme.secondaryText,
            }}
          >
            <span
              className="material-symbols-outlined text-[19px]"
              style={item.isPinned ? { fontVariationSettings: "'FILL' 1" } : undefined}
              aria-hidden="true"
            >
              star
            </span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onDelete(item.id)}
            aria-label={`Xóa từ ${item.term}`}
            title="Xóa từ này"
            className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:opacity-85 disabled:opacity-45"
            style={{ color: theme.secondaryText }}
          >
            <span className="material-symbols-outlined text-[19px]" aria-hidden="true">delete</span>
          </button>
        </div>
      </div>

      {/* Thân thẻ 2 cột: Trái = Câu ngữ cảnh gặp từ | Phải = Nghĩa theo ngữ cảnh + Ghi chú cá nhân */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <WordContext
            entry={item}
            theme={theme}
            speechSupported={speechSupported}
            speakingSentence={speakingSentence}
            onSpeakSentence={onSpeak ? (sentence) => onSpeak(item.id, sentence, 'sentence') : undefined}
          />
        </div>

        <div className="flex flex-col gap-3 lg:col-span-6">
          <div
            className="rounded-2xl p-4"
            style={{ backgroundColor: theme.surfaceBg }}
          >
            <p
              className="font-label text-[11px] font-bold uppercase tracking-wider"
              style={{ color: theme.secondaryText }}
            >
              Nghĩa theo ngữ cảnh
            </p>
            {item.meaning ? (
              <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed" style={{ color: theme.fg }}>
                {item.meaning}
              </p>
            ) : (
              <p className="mt-1.5 text-xs italic leading-relaxed" style={{ color: theme.secondaryText }}>
                Từ này chưa có giải nghĩa tự động kèm theo.
              </p>
            )}

            {item.example && (
              <p
                className="mt-2.5 whitespace-pre-wrap break-words pt-2 text-xs leading-relaxed"
                style={{
                  borderTop: `1px solid ${theme.border}`,
                  color: theme.secondaryText,
                }}
              >
                <strong className="font-semibold" style={{ color: theme.fg }}>Ví dụ:</strong> {item.example}
              </p>
            )}
          </div>

          <PersonalNoteBox
            term={item.term}
            note={item.personalNote}
            busy={busy}
            theme={theme}
            onSaveNote={(nextNote) => onSavePersonalNote(item.id, nextNote)}
          />
        </div>
      </div>
    </li>
  );
}
