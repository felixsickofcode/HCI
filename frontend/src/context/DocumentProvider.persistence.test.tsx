/** Lưu/khôi phục tài liệu qua sessionStorage: reload trang đọc không mất bài. */
import React, { useContext } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DocumentProvider } from './DocumentProvider';
import { DocumentContext } from './document-context';

const Probe: React.FC = () => {
  const context = useContext(DocumentContext);
  const document = context?.document ?? null;
  const submitPastedText = context?.submitPastedText ?? (() => {});
  const clearDocument = context?.clearDocument ?? (() => {});
  return (
    <div>
      <p data-testid="title">{document?.title ?? 'empty'}</p>
      <button onClick={() => submitPastedText('Xin chào')}>paste</button>
      <button onClick={() => context?.submitArticle('Bài luyện', 'Lan có mèo.', 'reading:chu-meo-cua-lan')}>lesson</button>
      <p data-testid="lesson-id">{document?.readingLessonId ?? 'none'}</p>
      <button onClick={clearDocument}>clear</button>
    </div>
  );
};

const renderWithProvider = () =>
  render(
    <DocumentProvider>
      <Probe />
    </DocumentProvider>,
  );

describe('DocumentProvider persistence', () => {
  beforeEach(() => sessionStorage.clear());

  it('preserves the authored lesson id across reload and removes it for pasted text', async () => {
    const first = renderWithProvider();
    await userEvent.click(screen.getByText('lesson'));
    expect(screen.getByTestId('lesson-id')).toHaveTextContent('reading:chu-meo-cua-lan');
    first.unmount();
    renderWithProvider();
    expect(screen.getByTestId('lesson-id')).toHaveTextContent('reading:chu-meo-cua-lan');
    await userEvent.click(screen.getByText('paste'));
    expect(screen.getByTestId('lesson-id')).toHaveTextContent('none');
  });

  it('khôi phục bài đọc đã lưu khi mount lại (giả lập reload)', async () => {
    const first = renderWithProvider();
    await userEvent.click(screen.getByText('paste'));
    expect(screen.getByTestId('title')).toHaveTextContent('Văn bản đã dán');
    expect(sessionStorage.getItem('lexiease:reading-document')).toContain('Xin chào');
    first.unmount();

    const second = renderWithProvider();
    expect(screen.getByTestId('title')).toHaveTextContent('Văn bản đã dán');
    second.unmount();
  });

  it('clearDocument xóa bài lưu: mount lại thì không còn tài liệu', async () => {
    const first = renderWithProvider();
    await userEvent.click(screen.getByText('paste'));
    await userEvent.click(screen.getByText('clear'));
    expect(sessionStorage.getItem('lexiease:reading-document')).toBeNull();
    first.unmount();

    renderWithProvider();
    expect(screen.getByTestId('title')).toHaveTextContent('empty');
  });

  it('bỏ qua sessionStorage bị lỗi thay vì văng exception', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => renderWithProvider()).not.toThrow();
    vi.restoreAllMocks();
  });
});
