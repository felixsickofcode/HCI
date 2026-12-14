import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { Feedback } from './Feedback';

vi.mock('../../components/layout', () => ({ Header: () => null, Footer: () => null }));
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });
const receipt = () => new Response(JSON.stringify({ id: 17, createdAt: '2026-12-07T12:00:00Z' }), { status: 201 });
async function selectFeature(user: ReturnType<typeof userEvent.setup>, optionLabel: string) {
  await user.click(screen.getByRole('combobox', { name: /Phần liên quan/ }));
  await user.click(screen.getByRole('option', { name: optionLabel }));
}

it.each([
  { status: 422, detail: [{ loc: ['body', 'experience', 'replyEmail'], msg: 'value is not a valid email address' }], expected: 'Email chưa đúng định dạng.' },
  { status: 401, detail: 'Invalid or expired token', expected: 'Phiên đăng nhập đã hết hạn. Bạn hãy đăng nhập lại rồi gửi góp ý.' },
])('explains how to recover from API rejection $status without losing the email', async ({ status, detail, expected }) => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ detail }), { status })));
  const user = userEvent.setup(); render(<Feedback />);
  await selectFeature(user, 'Giao diện đọc');
  await user.click(screen.getByRole('button', { name: 'Dễ' }));
  await user.type(screen.getByLabelText(/Email để nhận phản hồi/), 'reader@example..com');
  await user.click(screen.getByRole('button', { name: 'Gửi góp ý' }));
  expect(await screen.findByText(expected)).toBeInTheDocument();
  expect(screen.getByLabelText(/Email để nhận phản hồi/)).toHaveValue('reader@example..com');
  if (status === 401) {
    const login = screen.getByRole('link', { name: /Đăng nhập lại/ });
    expect(login).toHaveAttribute('href', '/login');
    expect(login).toHaveAttribute('target', '_blank');
    expect(login).toHaveAttribute('rel', 'noopener noreferrer');
  }
});

it('requires a feature and a difficulty rating for experience feedback before contacting the server', async () => {
  const request = vi.fn(); vi.stubGlobal('fetch', request);
  const user = userEvent.setup(); render(<Feedback />);
  await user.click(screen.getByRole('button', { name: 'Gửi góp ý' }));
  expect(screen.getByText('Bạn hãy chọn phần muốn góp ý.')).toBeInTheDocument();
  await selectFeature(user, 'Giao diện đọc');
  await user.click(screen.getByRole('button', { name: 'Gửi góp ý' }));
  expect(screen.getByText('Bạn hãy chọn mức độ dễ sử dụng.')).toBeInTheDocument();
  expect(request).not.toHaveBeenCalled();
});

it('submits guest experience feedback directly without requiring a written message or email', async () => {
  const request = vi.fn(async () => receipt()); vi.stubGlobal('fetch', request);
  const user = userEvent.setup(); render(<Feedback />);
  await selectFeature(user, 'Giao diện đọc');
  await user.click(screen.getByRole('button', { name: 'Dễ' }));
  await user.click(screen.getByRole('button', { name: 'Gửi góp ý' }));
  expect(await screen.findByText(/Đã gửi góp ý/)).toBeInTheDocument();
  expect(request).toHaveBeenCalledTimes(1);
  const [url, init] = request.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toMatch(/\/api\/v1\/feedback$/);
  expect(init.method).toBe('POST');
  expect(JSON.parse(init.body as string)).toEqual({ kind: 'experience', feature: 'reading', easeRating: 4, message: '' });
});

it('retains the report after a failed request and blocks duplicate pending submissions', async () => {
  let finish!: (response: Response) => void;
  const request = vi.fn(() => new Promise<Response>(resolve => { finish = resolve; })); vi.stubGlobal('fetch', request);
  const user = userEvent.setup(); render(<Feedback />);
  await user.click(screen.getByRole('button', { name: 'Báo lỗi' }));
  await selectFeature(user, 'Tải tài liệu');
  await user.type(screen.getByLabelText(/Điều gì đã xảy ra/), 'Không mở được tệp PDF.');
  await user.click(screen.getByRole('button', { name: 'Gửi góp ý' }));
  expect(screen.getByRole('button', { name: /Đang gửi/ })).toBeDisabled();
  fireEvent.submit(screen.getByRole('button', { name: /Đang gửi/ }).closest('form')!);
  expect(request).toHaveBeenCalledTimes(1);
  finish(new Response(JSON.stringify({ detail: 'Unavailable' }), { status: 503 }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/Chưa gửi được/);
  expect(screen.getByLabelText(/Điều gì đã xảy ra/)).toHaveValue('Không mở được tệp PDF.');
  expect(screen.getByRole('button', { name: 'Gửi góp ý' })).toBeEnabled();
});

it('omits fields belonging to the previous feedback kind and trims the submitted content', async () => {
  const request = vi.fn(async () => receipt()); vi.stubGlobal('fetch', request);
  const user = userEvent.setup(); render(<Feedback />);
  await user.click(screen.getByRole('button', { name: 'Báo lỗi' }));
  await selectFeature(user, 'Nghe đọc');
  await user.type(screen.getByLabelText(/Bạn đã thao tác thế nào/), 'Bật nghe đọc.');
  await user.click(screen.getByRole('button', { name: 'Đề xuất cải tiến' }));
  await user.type(screen.getByLabelText(/Bạn muốn thay đổi điều gì/), '  Thêm giọng đọc.  ');
  await user.type(screen.getByLabelText(/Thay đổi này giúp bạn làm gì/), '  Dễ nghe hơn.  ');
  await user.type(screen.getByLabelText(/Email để nhận phản hồi/), 'reader@example.com');
  await user.click(screen.getByRole('button', { name: 'Gửi góp ý' }));
  await waitFor(() => expect(request).toHaveBeenCalledOnce());
  const [, init] = request.mock.calls[0] as unknown as [string, RequestInit];
  expect(JSON.parse(init.body as string)).toEqual({ kind: 'suggestion', feature: 'speech', message: 'Thêm giọng đọc.', benefit: 'Dễ nghe hơn.', replyEmail: 'reader@example.com' });
});

it('rejects whitespace-only bug descriptions and malformed optional email locally', async () => {
  const request = vi.fn(); vi.stubGlobal('fetch', request);
  const user = userEvent.setup(); render(<Feedback />);
  await user.click(screen.getByRole('button', { name: 'Báo lỗi' }));
  await selectFeature(user, 'Khác');
  await user.type(screen.getByLabelText(/Điều gì đã xảy ra/), '   ');
  await user.click(screen.getByRole('button', { name: 'Gửi góp ý' }));
  expect(screen.getByText('Bạn hãy viết nội dung góp ý.')).toBeInTheDocument();
  await user.type(screen.getByLabelText(/Điều gì đã xảy ra/), 'Lỗi hiển thị.');
  await user.type(screen.getByLabelText(/Email để nhận phản hồi/), 'not-an-email');
  await user.click(screen.getByRole('button', { name: 'Gửi góp ý' }));
  expect(screen.getByText('Email chưa đúng định dạng.')).toBeInTheDocument();
  expect(request).not.toHaveBeenCalled();
});

