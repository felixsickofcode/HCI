import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, DocumentProvider, useDocument } from '../../context';
import { ReadingHome } from './ReadingHome';
import { buildArticleDocument, MAX_PASTE_CHARS } from '../../lib/document';
import { readingLibraryHref } from '../../lib/reading-library';

vi.mock('../../components/layout/ReadingNav', () => ({ ReadingNav: () => <nav aria-label="Điều hướng" /> }));

const lesson = {
  id: 'reading:cat', title: 'Chú mèo của Lan', description: 'Cùng Lan chăm mèo.', icon: 'pets', contentVersion: 'v1',
  sentences: [{ id: 'sentence:1', text: 'Lan có một con mèo.' }],
  questions: [{ id: 'question:1', prompt: 'Ai có mèo?', options: ['Lan', 'Nam'], answer: 'Lan', sourceSentenceId: 'sentence:1' }],
};

function DocumentProbe() {
  const { document } = useDocument();
  const { search } = useLocation();
  return <><p>{document?.title} · {document?.readingLessonId ?? 'văn bản riêng'}</p><Link to={readingLibraryHref(search)}>Bài đọc mẫu</Link></>;
}

function setup(entry = '/reading') {
  return render(<MemoryRouter initialEntries={[entry]}><AuthProvider><DocumentProvider><Routes>
    <Route path="/reading" element={<ReadingHome />} />
    <Route path="/reading/document" element={<DocumentProbe />} />
  </Routes></DocumentProvider></AuthProvider></MemoryRouter>);
}

async function openOwnText() {
  await userEvent.click(screen.getByRole('button', { name: 'Khung nhập liệu' }));
  return screen.getByRole('textbox', { name: 'Văn bản cần đọc' });
}

beforeEach(() => {
  sessionStorage.clear(); localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ items: [lesson] }), { status: 200 })));
});

it('opens an authored reading with practice metadata', async () => {
  setup();
  expect(await screen.findByRole('heading', { name: 'Chú mèo của Lan' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Mở bài: Chú mèo của Lan' }));
  expect(screen.getByText(/reading:cat/)).toBeInTheDocument();
});

it('keeps the paste flow available beside the compact library', async () => {
  setup();
  const input = await openOwnText();
  await userEvent.type(input, 'Văn bản của riêng tôi.');
  const section = screen.getByRole('region', { name: 'Văn bản của bạn' });
  await userEvent.click(within(section).getByRole('button', { name: 'Đọc ngay' }));
  expect(screen.getByText(/văn bản riêng/)).toBeInTheDocument();
});

it('keeps the text input usable when the library is unavailable', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })));
  setup();
  expect(await screen.findByRole('button', { name: 'Tải lại bài đọc' })).toBeInTheDocument();
  await openOwnText();
  expect(screen.getByRole('textbox')).toBeEnabled();
});

it('uses the actual library count and opens a secondary lesson with its own metadata', async () => {
  const second = { ...lesson, id: 'reading:garden', title: 'Buổi sáng ở vườn', description: 'Một buổi sáng ngoài vườn.' };
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ items: [lesson, second] }), { status: 200 })));
  setup();
  expect(await screen.findByText('2 bài đọc')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'Thư viện bài đọc' })).toBeInTheDocument();
  const guide = screen.getByRole('list', { name: 'Các bước luyện bài đọc' });
  expect(within(guide).getAllByRole('listitem')).toHaveLength(4);
  expect(within(guide).queryByRole('button')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Mở bài: Buổi sáng ở vườn' }));
  expect(screen.getByText(/reading:garden/)).toBeInTheDocument();
});

it('shows continue only for an existing document and includes the original privacy strip', async () => {
  sessionStorage.setItem('lexiease:reading-document', JSON.stringify(buildArticleDocument('Bài đang đọc', 'Nội dung đang đọc.')));
  setup();
  await screen.findByRole('heading', { name: 'Chú mèo của Lan' });
  await openOwnText();
  const strip = screen.getByRole('list', { name: 'Định dạng hỗ trợ' });
  expect(within(strip).getByText('Văn bản dán')).toBeInTheDocument();
  expect(within(strip).getByText('Không lưu tệp')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('link', { name: 'Đọc tiếp' }));
  expect(screen.getByText(/Bài đang đọc/)).toBeInTheDocument();
});

it('keeps an empty library usable without inventing a fixed number of lessons', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ items: [] }), { status: 200 })));
  setup();
  expect(await screen.findByText('0 bài đọc')).toBeInTheDocument();
  expect(screen.queryByRole('article')).not.toBeInTheDocument();
  await openOwnText();
  expect(screen.getByRole('textbox')).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Đọc ngay' })).toBeDisabled();
  expect(screen.queryByRole('link', { name: 'Đọc tiếp' })).not.toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Vị trí trang' })).not.toBeInTheDocument();
});

it.each(['Giữ văn bản hiện tại', 'Đóng', 'Escape'])('keeps the existing document and returns focus when cancelling via %s', async (action) => {
  const user = userEvent.setup();
  const previous = JSON.stringify({
    ...buildArticleDocument('Bài đang đọc', 'Nội dung đang đọc.'),
    highlights: [{ segmentId: 'block-1', start: 0, end: 8 }],
  });
  sessionStorage.setItem('lexiease:reading-document', previous);
  setup();
  const open = await screen.findByRole('button', { name: 'Mở bài: Chú mèo của Lan' });
  await user.click(open);
  const dialog = screen.getByRole('dialog', { name: 'Mở văn bản mới?' });
  expect(within(dialog).getByText('Bài đang đọc')).toBeInTheDocument();
  expect(within(dialog).getByText(lesson.title)).toBeInTheDocument();
  expect(sessionStorage.getItem('lexiease:reading-document')).toBe(previous);

  if (action === 'Escape') await user.keyboard('{Escape}');
  else await user.click(within(dialog).getByRole('button', { name: action }));

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(open).toHaveFocus();
  expect(sessionStorage.getItem('lexiease:reading-document')).toBe(previous);
  await user.click(screen.getByRole('link', { name: 'Đọc tiếp' }));
  expect(screen.getByText(/Bài đang đọc/)).toBeInTheDocument();
});

it('only opens the selected library lesson after confirming replacement', async () => {
  sessionStorage.setItem('lexiease:reading-document', JSON.stringify(buildArticleDocument('Bài đang đọc', 'Nội dung đang đọc.')));
  setup();
  await userEvent.click(await screen.findByRole('button', { name: 'Mở bài: Chú mèo của Lan' }));
  const dialog = screen.getByRole('dialog', { name: 'Mở văn bản mới?' });
  expect(screen.getByRole('heading', { level: 1, name: 'Thư viện bài đọc' })).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Mở văn bản mới' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText(/reading:cat/)).toBeInTheDocument();
});

it('keeps a pasted draft on cancellation and submits it only after confirmation', async () => {
  const user = userEvent.setup();
  const previous = JSON.stringify(buildArticleDocument('Bài đang đọc', 'Nội dung đang đọc.'));
  sessionStorage.setItem('lexiease:reading-document', previous);
  setup();
  const input = await openOwnText();
  const draft = 'Một văn bản mới đang chờ được mở.';
  await user.type(input, draft);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  const open = screen.getByRole('button', { name: 'Đọc ngay' });
  await user.click(open);
  const dialog = screen.getByRole('dialog', { name: 'Mở văn bản mới?' });
  expect(within(dialog).getByText('Văn bản vừa dán')).toBeInTheDocument();
  expect(within(dialog).getByText(draft)).toBeInTheDocument();
  expect(sessionStorage.getItem('lexiease:reading-document')).toBe(previous);
  await user.click(within(dialog).getByRole('button', { name: 'Giữ văn bản hiện tại' }));
  expect(input).toHaveValue(draft);
  expect(open).toHaveFocus();
  expect(sessionStorage.getItem('lexiease:reading-document')).toBe(previous);

  await user.click(open);
  await user.click(screen.getByRole('button', { name: 'Mở văn bản mới' }));
  expect(screen.getByText(/Văn bản đã dán/)).toBeInTheDocument();
  expect(JSON.parse(sessionStorage.getItem('lexiease:reading-document')!).text).toBe(draft);
});

it('validates pasted text before offering to replace the current document', async () => {
  const previous = JSON.stringify(buildArticleDocument('Bài đang đọc', 'Nội dung đang đọc.'));
  sessionStorage.setItem('lexiease:reading-document', previous);
  setup();
  fireEvent.change(await openOwnText(), { target: { value: 'a'.repeat(MAX_PASTE_CHARS + 1) } });
  await userEvent.click(screen.getByRole('button', { name: 'Đọc ngay' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Văn bản quá dài');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(sessionStorage.getItem('lexiease:reading-document')).toBe(previous);
});

it('combines filters locally and keeps them when returning from an opened reading', async () => {
  const phone = { ...lesson, id: 'reading:phone', title: 'Điện thoại trong giờ học', description: 'Dùng điện thoại để học.', level: 'B2', topic: 'Học tập' };
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ items: [
    { ...lesson, level: 'A1', topic: 'Động vật' }, phone,
  ] }), { status: 200 })));
  const user = userEvent.setup();
  setup();
  await screen.findByText('2 bài đọc');
  await user.type(screen.getByRole('searchbox', { name: 'Tìm bài đọc' }), 'dien thoai');
  await user.click(screen.getByRole('button', { name: 'B2' }));
  await user.click(screen.getByRole('combobox', { name: 'Chủ đề' }));
  expect(screen.getByRole('option', { name: 'Học tập' })).toHaveAccessibleDescription('Sách vở, lớp học 1 bài');
  await user.click(screen.getByRole('option', { name: 'Học tập' }));
  expect(screen.getAllByRole('article')).toHaveLength(1);
  expect(screen.getByText('1 bài đọc')).toBeInTheDocument();
  expect(vi.mocked(fetch).mock.calls.filter(([url]) => String(url).includes('/reading-lessons'))).toHaveLength(1);
  await user.click(screen.getByRole('button', { name: `Mở bài: ${phone.title}` }));
  await user.click(screen.getByRole('link', { name: 'Bài đọc mẫu' }));
  await screen.findByRole('article', { name: phone.title });
  expect(screen.getByRole('searchbox')).toHaveValue('dien thoai');
  expect(screen.getByRole('button', { name: 'B2' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('combobox', { name: 'Chủ đề' })).toHaveTextContent('Học tập');
  await user.click(screen.getByRole('button', { name: 'Bỏ lọc' }));
  expect(screen.getAllByRole('article')).toHaveLength(2);
  await user.type(screen.getByRole('searchbox'), 'khong co bai nay');
  expect(screen.queryByRole('article')).not.toBeInTheDocument();
  expect(screen.getByText(/Không tìm thấy bài phù hợp/)).toBeInTheDocument();
  expect(screen.getByRole('searchbox')).toHaveValue('khong co bai nay');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('preserves a pasted draft while the input panel is collapsed', async () => {
  const user = userEvent.setup();
  setup();
  await user.type(await openOwnText(), 'Văn bản tôi đang soạn.');
  await user.click(screen.getByRole('button', { name: 'Khung nhập liệu' }));
  expect(screen.queryByRole('textbox', { name: 'Văn bản cần đọc' })).not.toBeInTheDocument();
  expect(await openOwnText()).toHaveValue('Văn bản tôi đang soạn.');
});

it('opens the same currently active lesson directly without showing replacement dialog', async () => {
  sessionStorage.setItem(
    'lexiease:reading-document',
    JSON.stringify(buildArticleDocument(lesson.title, 'Lan có một con mèo.', lesson.id)),
  );
  setup();
  await userEvent.click(await screen.findByRole('button', { name: 'Mở bài: Chú mèo của Lan' }));
  expect(screen.queryByRole('dialog', { name: 'Mở văn bản mới?' })).not.toBeInTheDocument();
  expect(screen.getByText(/reading:cat/)).toBeInTheDocument();
});
