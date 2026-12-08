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
          <input
            id="settings-reduce-motion"
            type="checkbox"
            role="switch"
            checked={settings.reduceMotion}
            onChange={(event) => update({ reduceMotion: event.target.checked })}
            className="h-6 w-6 cursor-pointer accent-primary"
          />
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
