import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLayoutEffect } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../../context/auth-context';
import { DocumentProvider, useDocument } from '../../context';
import { DisplaySettingsProvider } from '../../context/DisplaySettingsProvider';
import { MinimalReadingView } from './MinimalReadingView';

const { stop } = vi.hoisted(() => ({ stop: vi.fn() }));
vi.mock('./useReaderSpeech', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./useReaderSpeech')>();
  return { useReaderSpeech: (...args: Parameters<typeof actual.useReaderSpeech>) => ({ ...actual.useReaderSpeech(...args), stop }) };
});

const guest: AuthContextValue = {
  user: null,
  token: null,
  isLoading: false,
  login: vi.fn(),
  loginWithGoogle: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
};

function OpenInitialDocument() {
  const { document, submitArticle } = useDocument();
  useLayoutEffect(() => {
    submitArticle('Tài liệu đang đọc', 'Đây là nội dung đang đọc.');
  }, [submitArticle]);
  return document ? <MinimalReadingView /> : null;
}

function renderReader(narrow = false, viewport?: { narrow: boolean; listener?: () => void }) {
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
    matches: (viewport?.narrow ?? narrow) && query.includes('max-width'),
    addEventListener: vi.fn((_type: string, listener: () => void) => {
      if (viewport && query === '(max-width: 767px)') viewport.listener = listener;
    }),
    removeEventListener: vi.fn(),
  })));
  return render(
    <AuthContext.Provider value={guest}>
      <DocumentProvider>
        <DisplaySettingsProvider>
          <MemoryRouter initialEntries={['/reading']}>
            <Routes>
              <Route path="/reading" element={<OpenInitialDocument />} />
              <Route path="/" element={<h1>Trang chủ</h1>} />
            </Routes>
          </MemoryRouter>
        </DisplaySettingsProvider>
      </DocumentProvider>
    </AuthContext.Provider>,
  );
}

const dialogName = 'Đọc văn bản khác';

it('collapses an expanded sidebar on a narrow viewport while keeping the manual toggle available', () => {
  localStorage.setItem('reader-nav-collapsed', '0');
  const viewport = { narrow: false, listener: undefined as (() => void) | undefined };
  renderReader(false, viewport);
  expect(screen.getByRole('button', { name: 'Thu gọn thanh bên' })).toBeInTheDocument();
  act(() => { viewport.narrow = true; viewport.listener?.(); });
  const trigger = screen.getByRole('button', { name: 'Mở rộng thanh bên' });
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(trigger);
  expect(screen.getByRole('button', { name: 'Thu gọn thanh bên' })).toHaveAttribute('aria-expanded', 'true');
});

it('keeps word explanation open for a queued scroll event with no movement, and closes on a new scroll', async () => {
  const view = renderReader();
  const area = screen.getByLabelText('Nội dung tài liệu', { exact: true });
  const word = view.container.querySelector<HTMLElement>('[data-token-start="0"]')!;
  await userEvent.click(word);
  const popup = screen.getByRole('dialog', { name: 'Giải nghĩa Đây' });
  expect(popup).toBeInTheDocument();
  fireEvent.scroll(area);
  expect(popup).toBeInTheDocument();
  area.scrollTop = 40;
  fireEvent.scroll(area);
  expect(screen.queryByRole('dialog', { name: 'Giải nghĩa Đây' })).not.toBeInTheDocument();
});

beforeEach(() => {
  stop.mockClear();
  localStorage.clear();
  vi.stubGlobal('ResizeObserver', class {
    observe() { /* jsdom không bố trí màn hình */ }
    disconnect() { /* jsdom không bố trí màn hình */ }
  });
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([false, true])('mở hộp thoại từ thanh công cụ, Escape giữ nguyên bài và trả focus (màn nhỏ: %s)', async (narrow) => {
  const user = userEvent.setup();
  renderReader(narrow);
  const tool = within(screen.getByRole('toolbar', { name: 'Công cụ đọc' })).getByRole('button', { name: dialogName });
  await user.click(tool);

  const dialog = screen.getByRole('dialog', { name: dialogName });
  expect(within(dialog).getByRole('textbox')).toHaveFocus();
  fireEvent(dialog, new Event('cancel', { cancelable: true }));

  expect(screen.queryByRole('dialog', { name: dialogName })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Tài liệu đang đọc' })).toBeInTheDocument();
  expect(tool).toHaveFocus();
  expect(stop).not.toHaveBeenCalled();
});

it('đóng bảng giải nghĩa khi mở tài liệu khác bằng bàn phím để Escape đóng đúng hộp thoại', async () => {
  const user = userEvent.setup();
  renderReader();
  await user.click(screen.getByRole('button', { name: 'Chọn Đây để giải nghĩa' }));
  expect(screen.getByRole('dialog', { name: /Giải nghĩa/ })).toBeInTheDocument();

  const tool = within(screen.getByRole('toolbar')).getByRole('button', { name: dialogName });
  tool.focus();
  await user.keyboard('{Enter}');

  expect(screen.queryByRole('dialog', { name: /Giải nghĩa/ })).not.toBeInTheDocument();
  const dialog = screen.getByRole('dialog', { name: dialogName });
  fireEvent(dialog, new Event('cancel', { cancelable: true }));
  expect(dialog).not.toBeInTheDocument();
  expect(tool).toHaveFocus();
});

it('mở từ cuối bài rồi thay tài liệu đã dán và dừng giọng đọc cũ', async () => {
  const user = userEvent.setup();
  renderReader();
  await user.click(within(screen.getByRole('main')).getByRole('button', { name: dialogName }));

  const dialog = screen.getByRole('dialog', { name: dialogName });
  await user.type(within(dialog).getByRole('textbox'), 'Một câu mới để đọc.');
  await user.click(within(dialog).getByRole('button', { name: 'Đọc ngay' }));

  const confirmation = screen.getByRole('dialog', { name: 'Mở văn bản mới?' });
  expect(within(confirmation).getByText('Tài liệu đang đọc')).toBeInTheDocument();
  expect(within(confirmation).getByText('Một câu mới để đọc.')).toBeInTheDocument();
  expect(stop).not.toHaveBeenCalled();
  await user.click(within(confirmation).getByRole('button', { name: 'Mở văn bản mới' }));

  expect(screen.queryByRole('dialog', { name: dialogName })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Tài liệu đang đọc' })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Văn bản đã dán' })).toBeInTheDocument();
  expect(screen.getByLabelText('Nội dung tài liệu')).toHaveFocus();
  expect(stop).toHaveBeenCalledTimes(1);
});

it.each(['Giữ văn bản hiện tại', 'Đóng', 'Escape'])('hủy xác nhận bằng %s giữ bài cũ và khôi phục nội dung đang nhập', async (action) => {
  const user = userEvent.setup();
  renderReader();
  const previous = sessionStorage.getItem('lexiease:reading-document');
  await user.click(within(screen.getByRole('toolbar')).getByRole('button', { name: dialogName }));
  const dialog = screen.getByRole('dialog', { name: dialogName });
  await user.type(within(dialog).getByRole('textbox'), 'Đoạn văn vẫn còn khi hủy.');
  await user.click(within(dialog).getByRole('button', { name: 'Đọc ngay' }));
  const confirmation = screen.getByRole('dialog', { name: 'Mở văn bản mới?' });
  expect(within(confirmation).getByRole('button', { name: 'Giữ văn bản hiện tại' })).toHaveFocus();

  if (action === 'Escape') fireEvent(confirmation, new Event('cancel', { cancelable: true }));
  else await user.click(within(confirmation).getByRole('button', { name: action }));

  const input = within(screen.getByRole('dialog', { name: dialogName })).getByRole('textbox');
  expect(input).toHaveValue('Đoạn văn vẫn còn khi hủy.');
  expect(input).toHaveFocus();
  expect(sessionStorage.getItem('lexiease:reading-document')).toBe(previous);
  expect(stop).not.toHaveBeenCalled();
});

it('giữ tài liệu đang đọc và hiển thị lỗi khi tệp không trích xuất được', async () => {
  const user = userEvent.setup();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Mất kết nối.')));
  renderReader();
  await user.click(within(screen.getByRole('toolbar')).getByRole('button', { name: dialogName }));

  const dialog = screen.getByRole('dialog', { name: dialogName });
  await user.upload(within(dialog).getByLabelText('Chọn tệp Word DOCX, PDF hoặc ảnh'), new File(['%PDF-1.4'], 'loi.pdf', { type: 'application/pdf' }));
  await user.click(within(dialog).getByRole('button', { name: 'Mở văn bản mới' }));

  expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
  await user.click(within(dialog).getByRole('button', { name: 'Hủy' }));
  expect(screen.getByRole('heading', { name: 'Tài liệu đang đọc' })).toBeInTheDocument();
  expect(stop).not.toHaveBeenCalled();
});

it('hủy tệp đang xử lý, kể cả khi phản hồi đến sau thao tác hủy', async () => {
  const user = userEvent.setup();
  let resolveExtraction!: (response: Response) => void;
  const extract = vi.fn(() => new Promise<Response>(resolve => { resolveExtraction = resolve; }));
  vi.stubGlobal('fetch', extract);
  renderReader();
  await user.click(within(screen.getByRole('toolbar')).getByRole('button', { name: dialogName }));

  const dialog = screen.getByRole('dialog', { name: dialogName });
  await user.upload(within(dialog).getByLabelText('Chọn tệp Word DOCX, PDF hoặc ảnh'), new File(['%PDF-1.4'], 'moi.pdf', { type: 'application/pdf' }));
  await user.click(within(dialog).getByRole('button', { name: 'Mở văn bản mới' }));
  expect(extract).toHaveBeenCalledOnce();
  await user.click(within(dialog).getByRole('button', { name: 'Hủy' }));
  await act(async () => resolveExtraction(new Response(JSON.stringify({ text: 'Nội dung đến muộn', source: 'pdf' }))));

  expect(screen.getByRole('heading', { name: 'Tài liệu đang đọc' })).toBeInTheDocument();
  expect(stop).not.toHaveBeenCalled();
});

it('chỉ thay tài liệu bằng tệp mới sau khi trích xuất thành công', async () => {
  const user = userEvent.setup();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
    text: 'Nội dung được trích xuất.', source: 'pdf', pageCount: 1, ocrUsed: false,
  }))));
  renderReader();
  await user.click(within(screen.getByRole('toolbar')).getByRole('button', { name: dialogName }));

  const dialog = screen.getByRole('dialog', { name: dialogName });
  await user.upload(within(dialog).getByLabelText('Chọn tệp Word DOCX, PDF hoặc ảnh'), new File(['%PDF-1.4'], 'Tệp mới.pdf', { type: 'application/pdf' }));
  await user.click(within(dialog).getByRole('button', { name: 'Mở văn bản mới' }));

  expect(await screen.findByRole('heading', { name: 'Tệp mới' })).toBeInTheDocument();
  expect(dialog).not.toBeInTheDocument();
  expect(stop).toHaveBeenCalledTimes(1);
});
