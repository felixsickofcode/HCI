import React, { useRef, useState } from 'react';
import { Dialog } from '../common';
import { AccountTab } from './AccountTab';
import { AchievementTab } from './AchievementTab';
import { AppearanceTab } from './AppearanceTab';
import { SoundTab } from './SoundTab';

export type SettingsTab = 'account' | 'appearance' | 'sound' | 'achievements';

// Tài khoản gồm cả hồ sơ (như Settings → Account của Claude).
const TABS: { key: SettingsTab; label: string; icon: string }[] = [
  { key: 'account', label: 'Tài khoản', icon: 'person' },
  { key: 'appearance', label: 'Giao diện', icon: 'palette' },
  { key: 'sound', label: 'Âm thanh', icon: 'volume_up' },
  { key: 'achievements', label: 'Thành tựu', icon: 'workspace_premium' },
];

export interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  initialTab?: SettingsTab;
  /** Phần tử nhận lại focus khi đóng (nút đã mở). */
  returnFocusRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Cửa sổ Cài đặt (theo popup Settings của Claude): tab dọc bên trái, nội dung bên phải;
 * dưới 768px tab thành hàng ngang trên đầu. Mở từ nút bánh răng ở Header và thanh bên.
 */
export const SettingsDialog: React.FC<SettingsDialogProps> = ({ open, onClose, initialTab = 'account', returnFocusRef }) => (
  <Dialog
    open={open}
    onClose={onClose}
    title="Cài đặt"
    returnFocusRef={returnFocusRef}
    className="h-full sm:h-[min(640px,calc(100vh-3rem))] sm:max-w-[880px]"
  >
    {open && <SettingsBody initialTab={initialTab} onClose={onClose} />}
  </Dialog>
);

const SettingsBody: React.FC<{ initialTab: SettingsTab; onClose: () => void }> = ({ initialTab, onClose }) => {
  const tabs = TABS;
  const [active, setSelected] = useState<SettingsTab>(initialTab);
  const tabRefs = useRef(new Map<SettingsTab, HTMLButtonElement>());

  // Phím mũi tên chuyển tab (mẫu tablist WAI-ARIA, chọn ngay khi chuyển).
  const onTabKeyDown = (event: React.KeyboardEvent, index: number) => {
    const keys: Record<string, number> = {
      ArrowDown: index + 1,
      ArrowRight: index + 1,
      ArrowUp: index - 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: tabs.length - 1,
    };
    if (!(event.key in keys)) return;
    event.preventDefault();
    const next = tabs[(keys[event.key] + tabs.length) % tabs.length];
    setSelected(next.key);
    tabRefs.current.get(next.key)?.focus();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <div
        role="tablist"
        aria-label="Mục cài đặt"
        aria-orientation="vertical"
        className="flex shrink-0 gap-1 overflow-x-auto border-b border-outline-variant px-4 py-3 md:w-56 md:flex-col md:overflow-visible md:border-b-0 md:border-r md:py-4"
      >
        {tabs.map((tab, index) => {
          const isActive = tab.key === active;
          return (
            <button
              key={tab.key}
              ref={(element) => {
                if (element) tabRefs.current.set(tab.key, element);
                else tabRefs.current.delete(tab.key);
              }}
              type="button"
              role="tab"
              id={`settings-tab-${tab.key}`}
              aria-selected={isActive}
              aria-controls={`settings-panel-${tab.key}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => setSelected(tab.key)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
              className={`flex min-h-[44px] shrink-0 items-center gap-3 whitespace-nowrap rounded-control px-3 font-label text-[15px] font-emphasis transition-colors ${
                isActive
                  ? 'bg-surface-container-high text-on-surface'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface dark:hover:bg-white/[0.08]'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{tab.icon}</span>
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`settings-panel-${active}`}
        aria-labelledby={`settings-tab-${active}`}
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto px-6 pb-8 pt-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary md:pr-10 md:pt-6"
      >
        <div key={active} className="max-w-2xl animate-ui-fade">
          {active === 'account' && <AccountTab onNavigate={onClose} />}
          {active === 'appearance' && <AppearanceTab onNavigate={onClose} />}
          {active === 'sound' && <SoundTab />}
          {active === 'achievements' && <AchievementTab onNavigate={onClose} />}
        </div>
      </div>
    </div>
  );
};
