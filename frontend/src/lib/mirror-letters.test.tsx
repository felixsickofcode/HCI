import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderMirrorText } from './mirror-letters';

const classNamesOf = (text: string, mirrorLetters: boolean) => {
  const { container } = render(<p>{renderMirrorText(text, mirrorLetters)}</p>);
  return [...container.querySelectorAll('span')].map((span) => span.className);
};

describe('renderMirrorText', () => {
  it('trả về chuỗi thường khi tắt phân biệt chữ dễ nhầm', () => {
    const { container } = render(<p>{renderMirrorText('bắp', false)}</p>);
    expect(container.querySelector('p')?.textContent).toBe('bắp');
    expect(container.querySelectorAll('span')).toHaveLength(0);
  });

  it('không bọc span khi chuỗi không có b/d/p/q', () => {
    expect(classNamesOf('ăm xôi', true)).toEqual([]);
  });

  it('bọc đúng lớp màu cho từng ký tự thường và in hoa', () => {
    expect(classNamesOf('bdp', true)).toEqual([
      'reader-mirror-b',
      'reader-mirror-d',
      'reader-mirror-p',
    ]);
    expect(classNamesOf('QĐ', true)).toEqual(['reader-mirror-q']);
  });

  it('mỗi span bọc đúng một ký tự dễ nhầm', () => {
    const { container } = render(<p>{renderMirrorText('đồ bún', true)}</p>);
    const spans = [...container.querySelectorAll('span')];
    expect(spans).toHaveLength(1);
    expect(spans[0].textContent).toBe('b');
  });
});
