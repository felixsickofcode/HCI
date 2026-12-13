import React from 'react';
import { Link } from 'react-router-dom';
import { Button, ThemeDock } from '../common';
import { DEFAULTS, THEMES, useDisplaySettings } from '../../context/DisplaySettingsProvider';
import { SettingsGroup, SettingsHeading, SettingsRow } from './SettingsSection';

/**
 * Giao diện chung của cả app: màu nền và giảm chuyển động.
 * Phông, cỡ chữ, khoảng cách chỉ có tác dụng ở trang đọc và Từ khó nên chỉnh tại đó (xem trước trên chữ thật).
 */
export const AppearanceTab: React.FC<{ onNavigate: () => void }> = ({ onNavigate }) => {
  const { settings, update } = useDisplaySettings();
  const isDefault = settings.theme === DEFAULTS.theme && settings.reduceMotion === DEFAULTS.reduceMotion;

  return (
    <>
      <SettingsHeading title="Giao diện" />

      <SettingsGroup title="Màu và chuyển động">
        <div className="py-4">
          <p className="font-label text-[15px] font-emphasis text-on-surface">Màu nền</p>
          <p className="mt-0.5 text-sm text-on-surface-variant">
            Áp dụng cho mọi trang. Đang dùng: {THEMES[settings.theme].label}.
          </p>
          <div className="mt-4">
            <ThemeDock value={settings.theme} onChange={(theme) => update({ theme })} />
          </div>
        </div>

        <SettingsRow
          label="Luôn giảm chuyển động"
          description="Tắt hiệu ứng trượt, phóng to và đổi màu dần ở mọi trang. Khi tắt công tắc: theo cài đặt của thiết bị."
          htmlFor="settings-reduce-motion"
        >
          <div className="flex items-center gap-2.5 font-label text-sm">
            <span
              className={
                settings.reduceMotion
                  ? 'text-on-surface-variant'
                  : 'font-emphasis text-on-surface'
              }
            >
              Tắt
            </span>
            <button
              id="settings-reduce-motion"
              type="button"
              role="switch"
              aria-checked={settings.reduceMotion}
              onClick={() => update({ reduceMotion: !settings.reduceMotion })}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-[3px] transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                settings.reduceMotion
                  ? 'bg-primary'
                  : 'bg-surface-container-high'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-block h-[22px] w-[22px] rounded-full bg-surface-container-lowest shadow-card-subtle transition-transform duration-200 ${
                  settings.reduceMotion ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
            <span
              className={
                settings.reduceMotion
                  ? 'font-emphasis text-on-surface'
                  : 'text-on-surface-variant'
              }
            >
              Bật
            </span>
          </div>
        </SettingsRow>

        <SettingsRow label="Đặt lại mặc định" description="Đưa màu nền và chuyển động về như ban đầu.">
          <Button
            variant="secondary"
            size="sm"
            disabled={isDefault}
            onClick={() => update({ theme: DEFAULTS.theme, reduceMotion: DEFAULTS.reduceMotion })}
          >
            Đặt lại
          </Button>
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Chữ trong trang đọc">
        <SettingsRow
          label="Phông, cỡ chữ, khoảng cách"
          description="Chỉnh ngay trên bài đọc, ở bảng Giao diện bên phải trang Hỗ trợ đọc và Từ khó."
        >
          <Link
            to="/reading"
            onClick={onNavigate}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-1 font-label text-base font-emphasis text-primary transition-colors hover:text-primary-container"
          >
            Mở trang đọc
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_forward</span>
          </Link>
        </SettingsRow>
      </SettingsGroup>
    </>
  );
};
