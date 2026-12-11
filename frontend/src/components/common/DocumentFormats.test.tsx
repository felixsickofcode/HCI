import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { DocumentFormats } from './DocumentFormats';

it('keeps all supported formats and the privacy tooltip in order without adding controls', () => {
  render(<DocumentFormats data-reveal />);
  const strip = screen.getByRole('list', { name: 'Định dạng hỗ trợ' });
  const entries = within(strip).getAllByRole('listitem');
  expect(entries).toHaveLength(5);
  ['Word', 'PDF', 'Ảnh', 'Văn bản dán', 'Không lưu tệp'].forEach((label, index) => {
    expect(entries[index]).toHaveTextContent(label);
  });
  expect(within(strip).getByTitle('Tệp chỉ dùng để trích xuất chữ, không được lưu lại')).toHaveTextContent('Không lưu tệp');
  expect(within(strip).queryByRole('button')).not.toBeInTheDocument();
  expect(strip).toHaveAttribute('data-reveal');
});
