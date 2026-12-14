import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PhonicsPracticeView } from './PhonicsPracticeView';
import { PhonicsProgressView } from './PhonicsProgressView';
import { PHONICS_GUEST_PROGRESS_KEY, PHONICS_STARS_GUEST_KEY } from './usePhonicsProgress';
import { AuthContext, type AuthContextValue } from '../../context/auth-context';
import { DisplaySettingsProvider } from '../../context/DisplaySettingsProvider';
import { GLYPH_FONT_LABELS, GLYPHS } from '../../data/phonics/glyphData';
import { StrokeGuide } from '../../components/phonics/StrokeGuide';

// Khách chưa đăng nhập: DisplaySettingsProvider gọi useAuth nên cần AuthContext.
const guest: AuthContextValue = {
  user: null,
  token: null,
  isLoading: false,
  login: async () => {},
  register: async () => {},
  logout: () => {},
};

const renderPhonics = (initialEntry = '/phonics/bai-01') =>
  render(
    <AuthContext.Provider value={guest}>
      <DisplaySettingsProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/phonics/progress" element={<PhonicsProgressView />} />
            <Route path="/phonics/:lessonId" element={<PhonicsPracticeView />} />
          </Routes>
        </MemoryRouter>
      </DisplaySettingsProvider>
    </AuthContext.Provider>,
  );

describe('PhonicsPracticeView', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    localStorage.removeItem('reader-nav-collapsed');
    localStorage.removeItem('display-settings');
    localStorage.removeItem(PHONICS_GUEST_PROGRESS_KEY);
    localStorage.removeItem(PHONICS_STARS_GUEST_KEY);
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  it('renders four Elkonin exercises and the Step 3 footer controls', () => {
    renderPhonics();

    for (let tab = 0; tab < 6; tab += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Tiếp tục|Bài tập tiếp theo/ }));
    }

    expect(screen.getByText('Bài tập thực hành:', { exact: false })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bài tập trước' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Bài tập tiếp theo' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Nghe lại âm thanh mẫu' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chip c' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chip a' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Chip c' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô phụ âm' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chip a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô nguyên âm' }));
    fireEvent.click(screen.getByRole('button', { name: 'huyền' }));

    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeEnabled();
  });

  it('renders the Step 2 guided blending grid with four audio cards', () => {
    renderPhonics();

    for (let tab = 0; tab < 5; tab += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Tiếp tục/ }));
    }

    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Nghe' })).toHaveLength(4);
    expect(screen.getByLabelText('ca')).toBeInTheDocument();
    expect(screen.getByLabelText('co')).toBeInTheDocument();
    expect(screen.getByLabelText('cô')).toBeInTheDocument();
    expect(screen.getByLabelText('cà')).toBeInTheDocument();
  });

  it('renders the Bai 01 four-step shell', () => {
    renderPhonics();

    expect(screen.getByText('Bài 01 – Âm và chữ')).toBeInTheDocument();
    expect(screen.getAllByText('Học đa giác quan').length).toBeGreaterThan(0);
    expect(screen.getByText('Xem và nghe cách ghép')).toBeInTheDocument();
    expect(screen.getByText('Nghe và tự ghép')).toBeInTheDocument();
    expect(screen.getByText('Tự đọc')).toBeInTheDocument();
  });

  it('shows the coming-soon state for an unknown lesson', () => {
    renderPhonics('/phonics/bai-99');

    expect(screen.getByText('Bài này sắp có')).toBeInTheDocument();
  });

  it('loads generated content for all 28 curriculum lessons', () => {
    renderPhonics('/phonics/bai-28');

    expect(screen.getByText('Bài 28 – oai, oay, uây và vần ít gặp')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Âm oai/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Âm oay/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Âm uây/i })).toBeInTheDocument();
  });

  it('offers the three stroke fonts directly without speed, width, or color controls', () => {
    renderPhonics();

    expect(screen.getByText('Kiểu hiển thị chữ mẫu')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Lexend' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Không chân' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Đều nét' })).toBeInTheDocument();
    expect(screen.queryByText('Tuỳ chỉnh nét')).not.toBeInTheDocument();
    expect(screen.queryByText('Tốc độ vẽ mẫu')).not.toBeInTheDocument();
    expect(screen.queryByText('Độ dày nét bút')).not.toBeInTheDocument();
    expect(screen.queryByText('Gia tốc')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Không chân' }));
    expect(screen.getByRole('radio', { name: 'Không chân' })).toHaveAttribute('aria-checked', 'true');
  });

  it('renders Step 1 sub-navigation with 5 tabs and switches to ToneCardsDisplay', () => {
    renderPhonics();

    // Kiểm tra đủ 5 tab
    expect(screen.getByRole('tab', { name: /Âm c/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Âm a/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Âm o/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Âm ô/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Dấu thanh/i })).toBeInTheDocument();

    // Chuyển sang tab Dấu thanh
    fireEvent.click(screen.getByRole('tab', { name: /Dấu thanh/i }));

    // Kiểm tra 4 thẻ thanh điệu theo spec
    expect(screen.getByText('Làm quen 4 dấu thanh tiếng Việt')).toBeInTheDocument();
    expect(screen.getByText('huyền')).toBeInTheDocument();
    expect(screen.getByText('sắc')).toBeInTheDocument();
    expect(screen.getByText('hỏi')).toBeInTheDocument();
    expect(screen.getByText('nặng')).toBeInTheDocument();
    expect(screen.getByText('cà')).toBeInTheDocument();
    expect(screen.getByText('cá')).toBeInTheDocument();
    expect(screen.getByText('cỏ')).toBeInTheDocument();
    expect(screen.getByText('cọ')).toBeInTheDocument();
  });

  it('enforces single attempt (no retry) in Step 4 quiz and shows the answer', () => {
    renderPhonics();

    for (let tab = 0; tab < 6; tab += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Tiếp tục|Bài tập tiếp theo/ }));
    }

    // Chọn rồi bấm lại để bỏ dấu thanh ở Bước 3
    const huyenBtn = screen.getByRole('button', { name: 'huyền' });
    fireEvent.click(huyenBtn);
    expect(huyenBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(huyenBtn);
    expect(huyenBtn).toHaveAttribute('aria-pressed', 'false');

    // Chuyển sang bài tập 4 ("ca", không dấu) và hoàn thành để sang Bước 4
    fireEvent.click(screen.getByRole('button', { name: 'Bài tập 4' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chip c' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô phụ âm' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chip a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô nguyên âm' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sang bước 4' }));

    // Bước 4: chọn sai 1 lần thì khoá câu hỏi, hiện "Bạn đã chọn" và "Đáp án đúng", mở nút "Câu tiếp theo"
    fireEvent.click(screen.getByRole('button', { name: 'Lựa chọn 1: cà' }));
    expect(screen.getByRole('button', { name: 'Lựa chọn 1: cà, bạn đã chọn' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lựa chọn 2: cá, đáp án đúng' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Câu tiếp theo' })).toBeEnabled();
  });

  it('locks Step 3 exercise after a wrong check and preserves locked state on revisit', () => {
    renderPhonics();

    for (let tab = 0; tab < 6; tab += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Tiếp tục|Bài tập tiếp theo/ }));
    }

    // Bài tập 1 ("cà") nhưng không chọn dấu thanh -> sai
    fireEvent.click(screen.getByRole('button', { name: 'Chip c' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô phụ âm' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chip a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô nguyên âm' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }));

    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Bài tập 1, chưa đúng, đang chọn' })).toBeInTheDocument();

    // Sang bài tập 2 rồi quay lại bài tập 1: vẫn bị khoá, không retry được
    fireEvent.click(screen.getByRole('button', { name: 'Bài tập 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bài tập 1, chưa đúng' }));
    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Chip c' })).toBeDisabled();
  });

  it('opens 3-star completion popup after finishing the last Step 4 question', () => {
    renderPhonics();

    // Chuyển thẳng sang Bước 4 qua stepper
    fireEvent.click(screen.getByRole('button', { name: /Tự đọc/ }));

    // Trả lời đúng cả 4 câu Bước 4 (Step 3 chưa làm -> 4/8 đúng = 2 sao)
    const answers = ['cá', 'cỏ', 'cọ', 'cô'];
    answers.forEach((ans, idx) => {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`Lựa chọn \\d+: ${ans}$`) }));
      if (idx < answers.length - 1) {
        fireEvent.click(screen.getByRole('button', { name: 'Câu tiếp theo' }));
      } else {
        fireEvent.click(screen.getAllByRole('button', { name: /^Tiếp tục$/ })[0]);
      }
    });

    const dialog = screen.getByRole('dialog', { name: 'Hoàn thành bài học' });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole('status')).toHaveAttribute(
      'aria-label',
      'Đạt 2 trên 3 sao, đúng 4 trên 8 câu',
    );
    expect(screen.getByText('Đúng 4 / 8 câu · 2 / 3 sao')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bài tiếp theo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Học lại' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Luyện tập tự do' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Về trang chủ' })).toBeInTheDocument();
  });

  it('plays chapter transition clip at end of chapter 1 when motion is allowed, and skips when reduceMotion is on', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: no-preference)' || query === '(min-width: 1024px)',
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));

    const { unmount } = renderPhonics('/phonics/bai-04');
    fireEvent.click(screen.getByRole('button', { name: /Tự đọc/ }));

    const answers = ['ghế', 'già', 'khô', 'mở'];
    answers.forEach((ans, idx) => {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`Lựa chọn \\d+: ${ans}$`) }));
      if (idx < answers.length - 1) {
        fireEvent.click(screen.getByRole('button', { name: 'Câu tiếp theo' }));
      } else {
        fireEvent.click(screen.getAllByRole('button', { name: /^Tiếp tục$/ })[0]);
      }
    });

    fireEvent.click(screen.getByRole('button', { name: 'Sang vùng đất mới' }));
    expect(screen.getByRole('dialog', { name: /Chuyển từ Thung lũng Khởi đầu sang Rừng Âm Thanh/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ qua' }));
    expect(screen.getByText('Bài 05 – n, nh, ng, ngh')).toBeInTheDocument();
    unmount();

    // Khi bật giảm chuyển động: bỏ qua clip và chuyển thẳng sang Bài 05
    localStorage.setItem('display-settings', JSON.stringify({ reduceMotion: true }));
    renderPhonics('/phonics/bai-04');
    fireEvent.click(screen.getByRole('button', { name: /Tự đọc/ }));
    answers.forEach((ans, idx) => {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`Lựa chọn \\d+: ${ans}$`) }));
      if (idx < answers.length - 1) {
        fireEvent.click(screen.getByRole('button', { name: 'Câu tiếp theo' }));
      } else {
        fireEvent.click(screen.getAllByRole('button', { name: /^Tiếp tục$/ })[0]);
      }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sang vùng đất mới' }));
    expect(screen.queryByRole('dialog', { name: /Chuyển từ/ })).not.toBeInTheDocument();
    expect(screen.getByText('Bài 05 – n, nh, ng, ngh')).toBeInTheDocument();
  });

  it('shows Tiến trình học link in sidebar and renders the static world map screen', () => {
    localStorage.setItem(PHONICS_GUEST_PROGRESS_KEY, JSON.stringify(['bai-01', 'bai-02', 'bai-03', 'bai-04']));
    localStorage.setItem(PHONICS_STARS_GUEST_KEY, JSON.stringify({ 'bai-01': 3, 'bai-02': 2 }));
    renderPhonics('/phonics/bai-01');

    const progressLink = screen.getByRole('link', { name: 'Tiến trình học' });
    expect(progressLink).toHaveAttribute('href', '/phonics/progress');

    fireEvent.click(progressLink);
    expect(screen.getByRole('heading', { level: 1, name: 'Tiến trình học' })).toBeInTheDocument();
    expect(screen.getByText(/Vùng đất hiện tại:/)).toBeInTheDocument();
    expect(screen.getByText('Bạn đang ở đây')).toBeInTheDocument();
  });

  it('renders the shared ReadingNav with the lesson tree and supports search and collapse', () => {
    renderPhonics();

    expect(screen.getByRole('searchbox', { name: 'Tìm kiếm bài học' })).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: /Chương 1: Âm và chữ cơ bản/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('treeitem', { name: 'Chương 2' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Bài tiếp theo')).not.toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: 'Bài 1: a, c, o, ô' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', '/login');

    fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm kiếm bài học' }), {
      target: { value: 'oay' },
    });
    expect(screen.getByRole('treeitem', { name: /Bài 28: oai, oay, uây và vần ít gặp/ })).toBeInTheDocument();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm kiếm bài học' }), {
      target: { value: 'zzz' },
    });
    expect(screen.getByRole('status')).toHaveTextContent('Không có bài nào khớp');

    fireEvent.click(screen.getByRole('button', { name: 'Thu gọn thanh bên' }));
    expect(screen.getByRole('button', { name: 'Mở rộng thanh bên' })).toBeInTheDocument();
    expect(screen.queryByRole('searchbox', { name: 'Tìm kiếm bài học' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Hỗ trợ đọc' })).toHaveAttribute('href', '/reading');
    expect(screen.getByRole('link', { name: 'Từ khó' })).toHaveAttribute('href', '/vocabulary');
    expect(screen.getByRole('link', { name: 'Học đa giác quan' })).toHaveAttribute('href', '/phonics');
  });

  it('toggles the sidebar with Ctrl+B', () => {
    renderPhonics();

    fireEvent.keyDown(window, { key: 'b', ctrlKey: true });
    expect(screen.getByRole('button', { name: 'Mở rộng thanh bên' })).toHaveAttribute('aria-expanded', 'false');
    fireEvent.keyDown(window, { key: 'b', ctrlKey: true });
    expect(screen.getByRole('button', { name: 'Thu gọn thanh bên' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('moves through the lesson tree with arrow keys', () => {
    renderPhonics();

    const chapter2 = screen.getByRole('treeitem', { name: 'Chương 2' });
    chapter2.focus();
    fireEvent.keyDown(chapter2, { key: 'ArrowRight' });
    expect(chapter2).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(chapter2, { key: 'ArrowRight' });
    expect(screen.getByRole('treeitem', { name: /Bài 5/ })).toHaveFocus();
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowLeft' });
    expect(chapter2).toHaveFocus();
    fireEvent.keyDown(chapter2, { key: 'ArrowLeft' });
    expect(chapter2).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows a check for lessons a guest has completed', () => {
    localStorage.setItem(PHONICS_GUEST_PROGRESS_KEY, JSON.stringify(['bai-01']));
    renderPhonics();

    expect(screen.getByRole('treeitem', { name: 'Bài 1: a, c, o, ô, đã học xong' })).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: 'Bài 2: ơ, d, đ, e, ê, l' })).toBeInTheDocument();
  });
});

describe('glyph stroke data', () => {
  it('provides corrected a, c, o, and ô glyph sets for all requested fonts', () => {
    expect(Object.keys(GLYPH_FONT_LABELS)).toEqual(['lexend', 'arial', 'verdana']);
    for (const font of Object.keys(GLYPH_FONT_LABELS) as Array<keyof typeof GLYPHS>) {
      expect(GLYPHS[font].a?.strokes.length).toBeGreaterThan(0);
      expect(GLYPHS[font].c?.strokes.length).toBeGreaterThan(0);
      expect(GLYPHS[font].o?.strokes.length).toBeGreaterThan(0);
      expect(GLYPHS[font].ô?.strokes.length).toBeGreaterThan(0);
    }
  });

  describe('StrokeGuide actions', () => {
    it('does not render an audio action', () => {
      render(<StrokeGuide symbol="a" />);

      fireEvent.click(screen.getByRole('button', { name: 'Phát lại' }));

      expect(screen.queryByRole('button', { name: /^nghe$/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Xóa nét' })).not.toBeInTheDocument();
    });

    it('updates the drawn string when symbol changes', () => {
      const { rerender } = render(<StrokeGuide symbol="a" />);
      rerender(<StrokeGuide symbol="c" />);

      expect(screen.getByRole('img', { name: 'Hoạt hình hướng dẫn vẽ nét chữ c' })).toBeInTheDocument();
    });
  });
});
