import type { DisplaySettings } from '../../../lib/api';
import { type Patch, type ReadingAssistSettings, type ThemePalette } from '../../../context/DisplaySettingsProvider';
import { ReaderSlider } from './ReaderSlider';

interface AssistSwitchProps {
  icon: string;
  label: string;
  help: string;
  checked: boolean;
  onFlip: () => void;
  theme: ThemePalette;
  children?: React.ReactNode;
}

// Công tắc của tab Hỗ trợ đọc; EyeTrackingPanel dùng lại để đồng bộ kiểu hiển thị.
export function AssistSwitch({ icon, label, help, checked, onFlip, theme, children }: AssistSwitchProps) {
  return (
    <div className="border-b pb-3" style={{ borderColor: theme.hair }}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onFlip}
        title={help}
        className="flex min-h-[56px] w-full items-center gap-3.5 text-left"
      >
        <span
          className="material-symbols-outlined flex h-5 w-5 shrink-0 items-center justify-center text-[20px]"
          style={{ color: checked ? theme.activeFg : theme.secondaryText }}
          aria-hidden="true"
        >
          {icon}
        </span>
        <span className="flex-1 font-label text-[15px]">{label}</span>
        <span
          className="flex h-[26px] w-[44px] shrink-0 items-center rounded-full p-[3px] transition-colors"
          style={{
            backgroundColor: checked ? theme.accent : theme.border,
            justifyContent: checked ? 'flex-end' : 'flex-start',
          }}
        >
          <span
            className="h-5 w-5 rounded-full shadow"
            style={{ backgroundColor: theme.card }}
          />
        </span>
      </button>
      {children}
    </div>
  );
}

interface ReadingAssistPanelProps {
  settings: DisplaySettings;
  assist: ReadingAssistSettings;
  theme: ThemePalette;
  onChange: (patch: Patch) => void;
  onAssistChange: (patch: Partial<ReadingAssistSettings>) => void;
}

// Nội dung tab "Hỗ trợ đọc": thước đọc, phân biệt b/d/p/q, chia đoạn đánh số.
export function ReadingAssistPanel({ settings: s, assist, theme, onChange, onAssistChange }: ReadingAssistPanelProps) {
  return (
    <>
      <AssistSwitch
        icon="view_day"
        label="Thước đọc"
        help="Dải sáng đứng yên. Bấm ↑ ↓ để đưa từng dòng vào thước."
        checked={s.focus.enabled}
        onFlip={() => onChange({ focus: { enabled: !s.focus.enabled } })}
        theme={theme}
      >
        {s.focus.enabled && (
          <div className="flex flex-col gap-3 pt-3" data-ruler-control>
            <fieldset className="flex gap-2">
              <legend className="sr-only">Số dòng nhìn rõ</legend>
              {([1, 2, 3] as const).map((count) => {
                const active = s.focus.lineCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ focus: { lineCount: count } })}
                    className={`min-h-[44px] flex-1 whitespace-nowrap rounded-full px-3 font-label text-sm transition-colors active:scale-press motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                      active
                        ? 'bg-on-surface font-emphasis text-surface'
                        : 'bg-surface-container-low text-on-surface hover:bg-surface-container dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    {count} dòng
                  </button>
                );
              })}
            </fieldset>
            <ReaderSlider
              label="Độ mờ vùng ngoài thước"
              value={Math.round(s.focus.dimOpacity * 100)}
              display={`${Math.round(s.focus.dimOpacity * 100)}%`}
              min={50}
              max={80}
              step={5}
              ariaLabel="Độ mờ vùng ngoài thước"
              ariaValueText={`${Math.round(s.focus.dimOpacity * 100)}%`}
              onChange={(v) => onChange({ focus: { dimOpacity: v / 100 } })}
            />
          </div>
        )}
      </AssistSwitch>

      <AssistSwitch
        icon="spellcheck"
        label="Phân biệt b, d, p, q"
        help="Mỗi chữ dễ nhầm có một màu nền riêng và in đậm."
        checked={assist.mirrorLetters}
        onFlip={() => onAssistChange({ mirrorLetters: !assist.mirrorLetters })}
        theme={theme}
      >
        <span className="mt-2 inline-flex items-center gap-1.5" aria-hidden="true">
          <span className="reader-mirror-b px-1.5 py-0.5 text-sm">b</span>
          <span className="reader-mirror-d px-1.5 py-0.5 text-sm">d</span>
          <span className="reader-mirror-p px-1.5 py-0.5 text-sm">p</span>
          <span className="reader-mirror-q px-1.5 py-0.5 text-sm">q</span>
        </span>
      </AssistSwitch>

      <AssistSwitch
        icon="view_agenda"
        label="Chia đoạn và đánh số"
        help="Đóng khung từng đoạn 01, 02 để đỡ ngợp chữ."
        checked={assist.paragraphCards}
        onFlip={() => onAssistChange({ paragraphCards: !assist.paragraphCards })}
        theme={theme}
      />
    </>
  );
}
