import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Input } from '../common';
import { useAuth } from '../../context/auth-context';
import { deleteUser, updateUser } from '../../lib/api';
import { initialsOf } from './initials';
import { SettingsGroup, SettingsHeading, SettingsRow, SignInPrompt } from './SettingsSection';

const formatDate = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' });
};

/**
 * Tab Tài khoản (như Settings → Account của Claude): hồ sơ, phiên đăng nhập và xoá tài khoản ở cùng một chỗ,
 * chia nhóm bằng viền 1px `outline-variant`.
 */
export const AccountTab: React.FC<{ onNavigate: () => void }> = ({ onNavigate }) => {
  const { user, logout, setCurrentUser } = useAuth();
  const navigate = useNavigate();
  const [nameDraft, setNameDraft] = useState<{ userId: number; value: string } | null>(null);
  const name = user && nameDraft?.userId === user.id ? nameDraft.value : (user?.fullName ?? '');
  const setName = (value: string) => {
    if (user) setNameDraft({ userId: user.id, value });
  };
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  if (!user) {
    return (
      <>
        <SettingsHeading title="Tài khoản" />
        <SignInPrompt message="Đăng nhập để xem hồ sơ, lưu tiến độ học và cài đặt trên mọi thiết bị." onNavigate={onNavigate} />
      </>
    );
  }

  const trimmed = name.trim();
  const canSave = saveStatus !== 'saving' && trimmed.length > 0 && trimmed.length <= 100 && trimmed !== user.fullName;
  const joined = formatDate(user.createdAt);

  const saveName = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    setSaveStatus('saving');
    try {
      const updated = await updateUser(user.id, { fullName: trimmed });
      setCurrentUser?.(updated);
      setName(updated.fullName);
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  };

  const signOut = () => {
    onNavigate();
    logout();
    navigate('/');
  };

  const removeAccount = async () => {
    if (typed.trim() !== user.email || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteUser(user.id);
      signOut();
    } catch {
      setDeleteError('Chưa xoá được tài khoản. Bạn thử lại sau ít phút.');
      setDeleting(false);
    }
  };

  return (
    <>
      <SettingsHeading title="Tài khoản" />

      <SettingsGroup title="Hồ sơ">
        <div className="flex items-center gap-4 py-4">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary font-label text-lg font-strong text-on-primary"
            aria-hidden="true"
          >
            {initialsOf(user.fullName || user.email)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-label text-base font-strong text-on-surface">{user.fullName}</p>
            {joined && <p className="text-sm text-on-surface-variant">Tham gia từ {joined}</p>}
          </div>
        </div>

        <form onSubmit={saveName} className="py-4">
          <label htmlFor="settings-full-name" className="font-label text-[15px] font-emphasis text-on-surface">
            Họ và tên
          </label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <Input
              id="settings-full-name"
              value={name}
              maxLength={100}
              autoComplete="name"
              onChange={(event) => {
                setName(event.target.value);
                if (saveStatus !== 'saving') setSaveStatus('idle');
              }}
              containerClassName="flex-1"
              aria-describedby="settings-full-name-status"
            />
            <Button type="submit" variant="secondary" disabled={!canSave}>
              {saveStatus === 'saving' ? 'Đang lưu…' : 'Lưu'}
            </Button>
          </div>
          <p id="settings-full-name-status" aria-live="polite" className="mt-2 min-h-6 text-sm">
            {saveStatus === 'saved' && <span className="text-success">Đã lưu tên mới.</span>}
            {saveStatus === 'error' && (
              <span role="alert" className="text-error">Chưa lưu được tên. Bạn kiểm tra kết nối rồi thử lại.</span>
            )}
            {saveStatus === 'idle' && trimmed.length === 0 && (
              <span className="text-on-surface-variant">Bạn hãy nhập họ và tên.</span>
            )}
          </p>
        </form>

        <SettingsRow label="Email" description="Dùng để đăng nhập, chưa đổi được.">
          <span className="block break-all text-base text-on-surface sm:text-right">{user.email}</span>
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Phiên đăng nhập">
        <SettingsRow label="Đăng xuất" description="Đăng xuất khỏi trình duyệt này.">
          <Button variant="secondary" size="sm" onClick={signOut}>
            Đăng xuất
          </Button>
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Dữ liệu tài khoản">
        <SettingsRow
          label="Xoá tài khoản"
          description="Xoá vĩnh viễn tài khoản, XP, tiến độ học và từ khó đã lưu. Không thể hoàn tác."
        >
          {!confirming && (
            <Button variant="secondary" size="sm" className="!text-error" onClick={() => setConfirming(true)}>
              Xoá tài khoản…
            </Button>
          )}
        </SettingsRow>
        {confirming && (
          <div className="flex flex-col gap-3 py-4">
            <label htmlFor="settings-delete-confirm" className="font-label text-sm font-emphasis text-on-surface">
              Gõ email <span className="break-all font-strong">{user.email}</span> để xác nhận
            </label>
            <Input
              id="settings-delete-confirm"
              value={typed}
              autoComplete="off"
              onChange={(event) => setTyped(event.target.value)}
            />
            {deleteError && <p role="alert" className="text-sm text-error">{deleteError}</p>}
            <div className="flex flex-wrap gap-2">
              <Button variant="danger" size="sm" disabled={typed.trim() !== user.email || deleting} onClick={removeAccount}>
                {deleting ? 'Đang xoá…' : 'Xoá vĩnh viễn'}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setConfirming(false);
                  setTyped('');
                  setDeleteError('');
                }}
              >
                Huỷ
              </Button>
            </div>
          </div>
        )}
      </SettingsGroup>
    </>
  );
};
