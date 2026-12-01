import type { ReactNode } from 'react';

// Bản đồ ký tự dễ nhầm b/d/p/q sang lớp tô màu (xem .reader-mirror-* trong CSS).
export const MIRROR_CLASS: Record<string, string> = {
  b: 'reader-mirror-b',
  B: 'reader-mirror-b',
  d: 'reader-mirror-d',
  D: 'reader-mirror-d',
  p: 'reader-mirror-p',
  P: 'reader-mirror-p',
  q: 'reader-mirror-q',
  Q: 'reader-mirror-q',
};

// Bọc từng ký tự b/d/p/q trong span tô màu khi bật "Phân biệt chữ dễ nhầm".
// Dùng chung cho ReadingText và chế độ xem tóm tắt tập trung.
export function renderMirrorText(text: string, mirrorLetters: boolean): ReactNode {
  if (!mirrorLetters || !/[bBdDpPqQ]/.test(text)) return text;
  const nodes: ReactNode[] = [];
  let plain = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const cls = MIRROR_CLASS[ch];
    if (cls) {
      if (plain) {
        nodes.push(plain);
        plain = '';
      }
      nodes.push(<span key={i} className={cls}>{ch}</span>);
    } else {
      plain += ch;
    }
  }
  if (plain) nodes.push(plain);
  return nodes;
}
