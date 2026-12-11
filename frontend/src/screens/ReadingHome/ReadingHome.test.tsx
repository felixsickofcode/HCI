import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, DocumentProvider, useDocument } from '../../context';
import { ReadingHome } from './ReadingHome';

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
  await userEvent.click(screen.getByRole('button', { name: 'Chọn bài Chú mèo của Lan' }));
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
