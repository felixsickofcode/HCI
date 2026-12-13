import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PhonicsPracticeView } from './PhonicsPracticeView';
import { PHONICS_GUEST_PROGRESS_KEY } from './usePhonicsProgress';
import { PHONICS_SESSION_PREFIX } from './usePhonicsLearningSession';
import { AuthContext, type AuthContextValue } from '../../context/auth-context';
import { DisplaySettingsProvider } from '../../context/DisplaySettingsProvider';
import { GLYPH_FONT_LABELS, GLYPHS } from '../../data/phonics/glyphData';
import { StrokeGuide } from '../../components/phonics/StrokeGuide';
import { allPhonicsLessons } from '../../data/lessons/allLessons';
import * as wordReadingApi from '../../lib/word-reading';
import { deferred } from '../../test/word-recording-mock';
import type { WordPracticeCatalog } from '../../types/word-reading';

const practiceCatalog = (lessonId: string): WordPracticeCatalog => {
  const lesson = allPhonicsLessons[lessonId];
  const words = [...new Set([
    ...lesson.step2.examples.map((item) => item.result),
    ...lesson.step3.items.map((item) => item.word),
    ...lesson.step4.items.map((item) => item.answer),
  ])].slice(0, 5);
  return {
    lessonId,
    chapterId: 'chapter-1',
    contentVersion: `test-${lessonId}`,
    items: words.map((word) => ({ id: `step5:${word}`, word })),
    learningItems: [
      ...lesson.step1.sounds.map((item, index) => ({ id: `step1:sound:${item.symbol}`, step: 1, index, kind: 'sound' })),
      ...lesson.step1.tones.map((item, index) => ({ id: `step1:tone:${item.name}`, step: 1, index, kind: 'tone' })),
      ...lesson.step2.examples.map((item, index) => ({ id: `step2:${item.result}`, step: 2, index, kind: 'example' })),
      ...lesson.step3.items.map((item, index) => ({ id: `step3:${item.word}`, step: 3, index, kind: 'blend' })),
      ...lesson.step4.items.map((item, index) => ({ id: `step4:${item.answer}`, step: 4, index, kind: 'quiz' })),
    ],
  };
};

// Khách chưa đăng nhập: DisplaySettingsProvider gọi useAuth nên cần AuthContext.
const guest: AuthContextValue = {
  user: null,
  token: null,
  isLoading: false,
  login: async () => {},
  register: async () => {},
  logout: () => {}, loginWithGoogle: async () => {},
};

const renderPhonics = (initialEntry = '/phonics/bai-01') =>
  render(
    <AuthContext.Provider value={guest}>
      <DisplaySettingsProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/phonics/:lessonId" element={<PhonicsPracticeView />} />
          </Routes>
        </MemoryRouter>
      </DisplaySettingsProvider>
    </AuthContext.Provider>,
  );

describe('PhonicsPracticeView', () => {
  beforeEach(() => {
    localStorage.removeItem('reader-nav-collapsed');
    localStorage.removeItem(PHONICS_GUEST_PROGRESS_KEY);
    Object.keys(localStorage).filter((key) => key.startsWith(PHONICS_SESSION_PREFIX))
      .forEach((key) => localStorage.removeItem(key));
    vi.spyOn(wordReadingApi, 'getWordPracticeCatalog').mockImplementation(async (lessonId) => practiceCatalog(lessonId));
  });

  afterEach(() => vi.restoreAllMocks());

  it('keeps the step selected before the learning catalog finishes loading', async () => {
    const catalog = deferred<WordPracticeCatalog>();
    vi.mocked(wordReadingApi.getWordPracticeCatalog).mockReturnValue(catalog.promise);
    renderPhonics();

    fireEvent.click(screen.getByRole('button', { name: /Luyện đọc từ/ }));
    expect(screen.getByRole('button', { name: /Luyện đọc từ/ })).toHaveAttribute('aria-current', 'step');

    await act(async () => { catalog.resolve(practiceCatalog('bai-01')); });

    await waitFor(() => expect(screen.getByRole('button', { name: /Luyện đọc từ/ })).toHaveAttribute('aria-current', 'step'));
    expect(screen.getByRole('heading', { name: 'Luyện đọc từ' })).toBeInTheDocument();
  });

  it('renders four Elkonin exercises and the Step 3 footer controls', () => {
    renderPhonics();

    for (let tab = 0; tab < 6; tab += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Tiếp tục|Bài tập tiếp theo/ }));
    }

    expect(screen.getByText('Bài tập thực hành:', { exact: false })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quay lại' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Nghe lại/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ô ghép âm 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ô ghép âm 2' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chip c' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chip a' })).toBeInTheDocument();
    expect(screen.queryByText('phụ âm')).not.toBeInTheDocument();
    expect(screen.queryByText('nguyên âm')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Chip c' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô ghép âm 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chip a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô ghép âm 2' }));
    fireEvent.drop(screen.getByRole('button', { name: /Ô ghép âm 2/ }), {
      dataTransfer: { getData: (type: string) => (type === 'application/tone' ? 'huyền' : '') },
    });

    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeEnabled();
  });

  it('renders the Step 2 guided blending grid with four audio cards', () => {
    renderPhonics();

    for (let tab = 0; tab < 5; tab += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Tiếp tục/ }));
    }

    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Nghe cách ghép / })).toHaveLength(4);
    expect(screen.getByLabelText('ca')).toBeInTheDocument();
    expect(screen.getByLabelText('co')).toBeInTheDocument();
    expect(screen.getByLabelText('cô')).toBeInTheDocument();
    expect(screen.getByLabelText('cà')).toBeInTheDocument();
    expect(screen.queryByText('c - a - ca')).not.toBeInTheDocument();
  });

  it('renders the Bai 01 four-step shell', () => {
    renderPhonics();

    expect(screen.getByText('Bài 01 – Âm và chữ')).toBeInTheDocument();
    expect(screen.getAllByText('Học đa giác quan').length).toBeGreaterThan(0);
    expect(screen.getByText('Xem và nghe cách ghép')).toBeInTheDocument();
    expect(screen.getByText('Nghe và tự ghép')).toBeInTheDocument();
    expect(screen.getByText('Nghe và chọn từ')).toBeInTheDocument();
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

  it('renders the centered StrokeGuide animation without the right-side font picker panel', () => {
    renderPhonics();

    expect(screen.getByRole('img', { name: 'Hoạt hình hướng dẫn vẽ nét chữ a' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Phát lại' })).toBeInTheDocument();
    expect(screen.queryByText('Kiểu hiển thị chữ mẫu')).not.toBeInTheDocument();
    expect(screen.queryByText('Tuỳ chỉnh nét')).not.toBeInTheDocument();
  });

  it('opens the right settings sidebar with theme, unified speed, volume, and GlideSelect voice controls', () => {
    localStorage.removeItem('display-settings');
    localStorage.removeItem('lexiease:phonics:speed');
    renderPhonics();

    const trigger = screen.getAllByRole('button', { name: 'Tuỳ chỉnh giao diện và âm thanh' })[0];
    fireEvent.click(trigger);

    expect(screen.getByRole('heading', { name: 'Tuỳ chỉnh' })).toBeInTheDocument();
    const speedSlider = screen.getByRole('slider', { name: 'Tốc độ viết và đọc' });
    expect(speedSlider).toHaveValue('1');
    fireEvent.change(speedSlider, { target: { value: '0.7' } });
    expect(speedSlider).toHaveValue('0.7');
    expect(JSON.parse(localStorage.getItem('display-settings') ?? '{}').speech?.rate).toBe(0.7);

    // Chuyển tab âm trong Bước 1 vẫn giữ nguyên tốc độ đã chọn
    fireEvent.click(screen.getByRole('tab', { name: /Âm c/i }));
    expect(screen.getByRole('slider', { name: 'Tốc độ viết và đọc' })).toHaveValue('0.7');

    // Âm lượng đồng bộ với cài đặt chung
    const volumeSlider = screen.getByRole('slider', { name: 'Âm lượng' });
    fireEvent.change(volumeSlider, { target: { value: '60' } });
    expect(volumeSlider).toHaveValue('60');

    // Chọn giọng bằng GlideSelect
    const voiceCombo = screen.getByRole('combobox', { name: 'Giọng đọc' });
    fireEvent.click(voiceCombo);
    fireEvent.click(screen.getByRole('option', { name: 'Giọng nam' }));
    expect(voiceCombo).toHaveTextContent('Giọng nam');
  });

  it('handles ArrowRight, ArrowLeft, and Step 3 Enter shortcuts immediately across step switches', () => {
    renderPhonics();

    // Bước 1: mũi tên phải tiến sang âm tiếp theo, mũi tên trái lùi lại ngay khi vừa vào trang
    expect(screen.getByRole('tab', { name: /Âm a/i })).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Âm c/i })).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: /Âm a/i })).toHaveAttribute('aria-selected', 'true');

    // Chuyển từ Bước 2 sang Bước 1 bằng nút stepper rồi bấm mũi tên phải ngay không cần click nền
    const step2Button = screen.getByRole('button', { name: /Xem và nghe cách ghép/ });
    fireEvent.click(step2Button);
    const step1Button = screen.getByRole('button', { name: /Học đa giác quan/ });
    step1Button.focus();
    fireEvent.click(step1Button);
    fireEvent.keyDown(step1Button, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Âm c/i })).toHaveAttribute('aria-selected', 'true');

    // Bước 3: gắn 1 âm đã cho phép Kiểm tra; ghép đúng rồi nhấn Enter vẫn giữ nút Kiểm tra hoạt động
    fireEvent.click(screen.getByRole('button', { name: /Nghe và tự ghép/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Bài tập 4' }));
    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Chip c' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô ghép âm 1' }));
    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Chip a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô ghép âm 2' }));
    fireEvent.keyDown(document.activeElement as Element, { key: 'Enter' });
    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeEnabled();
    expect(screen.getAllByText('Đúng rồi!').length).toBeGreaterThan(0);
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

    // Kiểm tra các thẻ thanh điệu
    expect(screen.getByText('Làm quen 5 dấu thanh')).toBeInTheDocument();
    expect(screen.getByText('huyền')).toBeInTheDocument();
    expect(screen.getByText('sắc')).toBeInTheDocument();
    expect(screen.getByText('hỏi')).toBeInTheDocument();
    expect(screen.getByText('nặng')).toBeInTheDocument();
    expect(screen.getByText('cà')).toBeInTheDocument();
    expect(screen.getByText('cá')).toBeInTheDocument();
    expect(screen.getByText('cỏ')).toBeInTheDocument();
    expect(screen.getByText('cọ')).toBeInTheDocument();
  });

  it('supports drag-and-drop tones (including dấu nặng) in Step 3 and completes Step 4 quiz', () => {
    renderPhonics();

    for (let tab = 0; tab < 6; tab += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    }

    // Dấu thanh dùng kéo thả, bấm trực tiếp không tự áp dụng
    const huyenBtn = screen.getByRole('button', { name: 'huyền' });
    fireEvent.click(huyenBtn);
    expect(huyenBtn).toHaveAttribute('aria-pressed', 'false');

    // Kéo thả dấu huyền vào ô vuông 2, rồi bấm ô để bỏ
    fireEvent.drop(screen.getByRole('button', { name: 'Ô ghép âm 2' }), {
      dataTransfer: { getData: (type: string) => (type === 'application/tone' ? 'huyền' : '') },
    });
    expect(huyenBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Ô ghép âm 2: dấu huyền, bấm để bỏ' }));
    expect(huyenBtn).toHaveAttribute('aria-pressed', 'false');

    // Kéo thả dấu nặng vào ô vuông 2, rồi bấm ô để bỏ
    const nangBtn = screen.getByRole('button', { name: 'nặng' });
    fireEvent.drop(screen.getByRole('button', { name: 'Ô ghép âm 2' }), {
      dataTransfer: { getData: (type: string) => (type === 'application/tone' ? 'nặng' : '') },
    });
    expect(nangBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Ô ghép âm 2: dấu nặng, bấm để bỏ' }));
    expect(nangBtn).toHaveAttribute('aria-pressed', 'false');

    // Chuyển sang bài tập 4 ("ca", không dấu) và hoàn thành để sang Bước 4
    fireEvent.click(screen.getByRole('button', { name: 'Bài tập 4' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chip c' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô ghép âm 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chip a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô ghép âm 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));

    // Bước 4: có thanh chọn 4 câu, không còn pill "Câu 1 / 4"; chọn sai hiện "Đã thử", chọn đúng hiện "Đúng rồi" và chỉ có 1 nút "Tiếp tục"
    expect(screen.getByRole('button', { name: 'Câu 1, đang chọn' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Câu 4' })).toBeInTheDocument();
    expect(screen.queryByText('Câu 1 / 4')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lựa chọn 1: cà' }));
    expect(screen.getByRole('button', { name: 'Lựa chọn 1: cà, đã thử' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lựa chọn 2: cá' }));
    expect(screen.getByRole('button', { name: 'Lựa chọn 2: cá, đúng rồi' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Tiếp tục' })).toHaveLength(1);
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

  it('places each chapter result after its lessons and reflects returning to the current activity', async () => {
    renderPhonics();
    const result = screen.getByRole('link', { name: 'Kết quả Chương 1' });
    const lastLesson = screen.getByRole('treeitem', { name: 'Bài 4: gh, gi, k, kh, m' });
    expect(lastLesson.compareDocumentPosition(result) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(screen.getByRole('treeitem', { name: 'Chương 2' }));
    const secondResult = screen.getByRole('link', { name: 'Kết quả Chương 2' });
    const lastSecondLesson = screen.getByRole('treeitem', { name: /Bài 8:/ });
    expect(lastSecondLesson.compareDocumentPosition(secondResult) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(secondResult).toHaveAttribute('href', '/phonics/bai-05?results=chapter-2');

    fireEvent.click(result);
    await screen.findByRole('heading', { name: 'Tiếp tục từ chỗ bạn đã học' });
    expect(screen.getByRole('link', { name: 'Kết quả Chương 1' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('treeitem', { name: 'Bài 1: a, c, o, ô' })).not.toHaveAttribute('aria-current');
    fireEvent.click(screen.getByRole('button', { name: 'Trở lại bài đang học' }));
    expect(screen.getByRole('link', { name: 'Kết quả Chương 1' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('treeitem', { name: 'Bài 1: a, c, o, ô' })).toHaveAttribute('aria-current', 'page');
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

  it('does not infer evidence-based completion from an old XP completion flag', () => {
    localStorage.setItem(PHONICS_GUEST_PROGRESS_KEY, JSON.stringify(['bai-01']));
    renderPhonics();

    expect(screen.getByRole('treeitem', { name: 'Bài 1: a, c, o, ô' })).toBeInTheDocument();
    expect(screen.queryByRole('treeitem', { name: /Bài 1:.*đã học xong/ })).not.toBeInTheDocument();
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
