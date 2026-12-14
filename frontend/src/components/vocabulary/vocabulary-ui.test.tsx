import { MemoryRouter } from 'react-router-dom';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthContext } from '../../context/auth-context';
import { DisplaySettingsProvider } from '../../context/DisplaySettingsProvider';
import { DocumentProvider } from '../../context/DocumentProvider';
import { WordContext } from './WordContext';
import { Vocabulary } from '../../screens/Vocabulary/Vocabulary';
import { VOCABULARY_KEY, readGuestVocabulary, saveGuestVocabulary } from '../../lib/vocabulary-guest-storage';
import { VOCABULARY_META_KEY, vocabularyMetaStore } from '../../lib/vocabulary-meta';

const guest = {
  user: null,
  token: null,
  isLoading: false,
  login: async () => {},
  register: async () => {},
  logout: () => {}, loginWithGoogle: async () => {},
};

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })));
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const renderShelf = () =>
  render(
    <MemoryRouter initialEntries={['/vocabulary']}>
      <AuthContext.Provider value={guest}>
        <DisplaySettingsProvider>
          <DocumentProvider>
            <Vocabulary />
          </DocumentProvider>
        </DisplaySettingsProvider>
      </AuthContext.Provider>
    </MemoryRouter>,
  );

it('shows the sentence of the selected occurrence, even after an emoji', () => {
  const text = '🌱 Em học sinh học. Em thích sinh học!';
  const term = 'sinh học';
  const start = text.lastIndexOf(term);
  const { container } = render(
    <WordContext
      entry={{
        term,
        contextText: text,
        segmentId: 'paragraph-0',
        start,
        end: start + term.length,
        id: 1,
        createdAt: '',
      }}
    />,
  );
  expect(container.querySelector('blockquote')?.textContent).toBe('Em thích sinh học!');
  expect(container.querySelector('mark')?.textContent).toBe(term);
});

it('renders clean empty state without filter clutter when no words are saved', async () => {
  renderShelf();
  expect(await screen.findByRole('heading', { name: /Chưa có từ khó nào/i })).toBeTruthy();
  expect(screen.queryByRole('searchbox')).toBeNull();
  expect(screen.queryByText('Quản lý danh sách')).toBeNull();
  expect(screen.getByRole('navigation', { name: 'Điều hướng chính' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Từ khó' })).toHaveAttribute('aria-current', 'page');
  expect(screen.queryByRole('button', { name: 'Cài đặt hiển thị' })).toBeNull();
  expect(screen.getByRole('button', { name: /^Giao diện$/ })).toBeTruthy();
});

it('searches personal notes beyond the first 100 saved words', async () => {
  const entries = Array.from({ length: 101 }, (_, index) => ({
    id: String(index),
    term: 'từ ' + index,
    contextText: 'Ngữ cảnh ' + index,
    createdAt: new Date(2026, 0, index + 1).toISOString(),
  }));
  localStorage.setItem(VOCABULARY_KEY, JSON.stringify({ version: 1, entries, lastRemoved: null }));
  vocabularyMetaStore.updateItem('guest', '0', { personalNote: 'Mẹo nhớ duy nhất' });
  renderShelf();
  const user = userEvent.setup();
  await user.type(await screen.findByRole('searchbox'), 'Mẹo nhớ duy nhất');
  expect(await screen.findByRole('heading', { name: 'từ 0' })).toBeTruthy();
  expect(screen.getByText('1 từ/cụm từ phù hợp')).toBeTruthy();
  expect(screen.getByText('101 từ')).toBeTruthy();
});

it('keeps AI meaning intact when editing personal notes, supports mastery/pin/undo, and clears all', async () => {
  const original = saveGuestVocabulary({
    term: 'sinh học',
    meaning: 'Khoa học về sự sống',
    contextText: 'Em học sinh học.',
    segmentId: 'paragraph-0',
    start: 7,
    end: 15,
  });
  saveGuestVocabulary({
    term: 'quang hợp',
    meaning: 'Quá trình tạo chất hữu cơ nhờ ánh sáng',
    contextText: 'Lá cây quang hợp.',
  });

  const user = userEvent.setup();
  const view = renderShelf();

  expect(screen.getByRole('link', { name: 'Mở văn bản' }).getAttribute('href')).toBe('/');
  await screen.findByRole('heading', { name: 'sinh học' });

  // Thêm rồi hủy bản nháp ghi chú cá nhân
  const addNoteButtons = screen.getAllByRole('button', { name: /Thêm ghi chú/i });
  await user.click(addNoteButtons[addNoteButtons.length - 1]);
  await user.type(screen.getByRole('textbox'), 'Bản nháp');
  await user.click(screen.getByRole('button', { name: 'Hủy' }));
  expect(vocabularyMetaStore.getItem('guest', original.id).personalNote).toBeNull();

  // Xử lý lỗi đầy bộ nhớ trình duyệt khi lưu ghi chú cá nhân mà không làm mất nháp hoặc nghĩa AI
  const addNoteAgain = screen.getAllByRole('button', { name: /Thêm ghi chú/i });
  await user.click(addNoteAgain[addNoteAgain.length - 1]);
  await user.type(screen.getByRole('textbox'), 'Mẹo nhớ riêng');
  const quota = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce((key) => {
    if (key === VOCABULARY_META_KEY) throw new DOMException('quota');
  });
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('Mẹo nhớ riêng');
  quota.mockRestore();

  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
  await screen.findByText('Mẹo nhớ riêng');
  // Nghĩa AI gốc hoàn toàn không bị ghi đè!
  expect(screen.getByText('Khoa học về sự sống')).toBeTruthy();
  expect(readGuestVocabulary().find((w) => w.id === original.id)?.meaning).toBe('Khoa học về sự sống');

  // Chuyển mức độ nhớ & ghim sao
  const masteryGroup = screen.getByRole('group', { name: 'Mức độ nhớ của sinh học' });
  await user.click(within(masteryGroup).getByRole('button', { name: 'Đang ôn' }));
  expect(vocabularyMetaStore.getItem('guest', original.id).masteryLevel).toBe('practicing');

  await user.click(screen.getByRole('button', { name: 'Ghim từ sinh học' }));
  expect(vocabularyMetaStore.getItem('guest', original.id).isPinned).toBe(true);

  // Xóa và hoàn tác qua lần mount mới
  await user.click(screen.getByRole('button', { name: 'Xóa từ sinh học' }));
  await screen.findByRole('button', { name: 'Hoàn tác' });
  view.unmount();

  renderShelf();
  await user.click(await screen.findByRole('button', { name: 'Hoàn tác' }));
  await screen.findByRole('heading', { name: 'sinh học' });
  expect(screen.getByText('Mẹo nhớ riêng')).toBeTruthy();
  expect(screen.getByText('Khoa học về sự sống')).toBeTruthy();

  // Tìm kiếm trực tiếp trong ghi chú cá nhân
  await user.type(screen.getByRole('searchbox'), 'Mẹo nhớ riêng');
  await screen.findByText('1 từ/cụm từ phù hợp');

  // Xóa toàn bộ danh sách từ khó và dọn sạch cả metadata
  await user.click(screen.getByText('Quản lý danh sách'));
  await user.click(await screen.findByRole('button', { name: 'Xóa toàn bộ từ khó' }));
  const dialog = screen.getByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: 'Xóa 2 từ' }));
  expect(readGuestVocabulary()).toEqual([]);
  expect(vocabularyMetaStore.getItem('guest', original.id).personalNote).toBeNull();
}, 15000);
