import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, DocumentProvider, useDocument } from '../../context';
import { ReadingHome } from './ReadingHome';
import { buildArticleDocument } from '../../lib/document';

vi.mock('../../components/layout/ReadingNav', () => ({ ReadingNav: () => <nav aria-label="Điều hướng" /> }));

const lesson = {
  id: 'reading:cat', title: 'Chú mèo của Lan', description: 'Cùng Lan chăm mèo.', icon: 'pets', contentVersion: 'v1',
  sentences: [{ id: 'sentence:1', text: 'Lan có một con mèo.' }],
  questions: [{ id: 'question:1', prompt: 'Ai có mèo?', options: ['Lan', 'Nam'], answer: 'Lan', sourceSentenceId: 'sentence:1' }],
};

function DocumentProbe() {
  const { document } = useDocument();
  return <p>{document?.title} · {document?.readingLessonId ?? 'văn bản riêng'}</p>;
}

function setup() {
  return render(<MemoryRouter initialEntries={['/reading']}><AuthProvider><DocumentProvider><Routes>
    <Route path="/reading" element={<ReadingHome />} />
    <Route path="/reading/document" element={<DocumentProbe />} />
  </Routes></DocumentProvider></AuthProvider></MemoryRouter>);
}

beforeEach(() => {
  sessionStorage.clear(); localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ items: [lesson] }), { status: 200 })));
});

it('opens an authored reading with practice metadata', async () => {
  setup();
  expect(await screen.findByRole('heading', { name: 'Chú mèo của Lan' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Đọc bài này: Chú mèo của Lan' }));
  expect(screen.getByText(/reading:cat/)).toBeInTheDocument();
});

it('keeps the paste flow available beside the compact library', async () => {
  setup();
  const input = screen.getByRole('textbox');
  await userEvent.type(input, 'Văn bản của riêng tôi.');
  const section = screen.getByRole('region', { name: 'Văn bản của bạn' });
  await userEvent.click(within(section).getByRole('button', { name: 'Đọc ngay' }));
  expect(screen.getByText(/văn bản riêng/)).toBeInTheDocument();
});

it('keeps the text input usable when the library is unavailable', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })));
  setup();
  expect(await screen.findByRole('button', { name: 'Tải lại bài đọc' })).toBeInTheDocument();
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
  expect(screen.getByRole('textbox')).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Đọc ngay' })).toBeDisabled();
  expect(screen.queryByRole('link', { name: 'Đọc tiếp' })).not.toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Vị trí trang' })).not.toBeInTheDocument();
});
