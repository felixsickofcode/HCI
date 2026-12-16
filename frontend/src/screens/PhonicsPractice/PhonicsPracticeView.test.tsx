import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FreePracticeView } from './FreePracticeView';
import { PhonicsPracticeView } from './PhonicsPracticeView';
import { PhonicsProgressView } from './PhonicsProgressView';
import { PHONICS_OPEN_CHAPTERS_KEY } from '../../components/layout';
import { PHONICS_GUEST_PROGRESS_KEY, PHONICS_STARS_GUEST_KEY } from './usePhonicsProgress';
import { PHONICS_SESSION_PREFIX } from './usePhonicsLearningSession';
import { AuthContext, type AuthContextValue } from '../../context/auth-context';
import { DisplaySettingsProvider } from '../../context/DisplaySettingsProvider';
import { GLYPH_FONT_LABELS, GLYPHS } from '../../data/phonics/glyphData';
import { StrokeGuide } from '../../components/phonics/StrokeGuide';
import { allPhonicsLessons } from '../../data/lessons/allLessons';
import * as wordReadingApi from '../../lib/word-reading';
import { deferred } from '../../test/word-recording-mock';
import type { WordPracticeCatalog } from '../../types/word-reading';
import type { LearningItemResult, LearningSession } from '../../lib/learning-results';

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
  logout: () => {},
  loginWithGoogle: async () => {},
};

const renderPhonics = (initialEntry = '/phonics/bai-01') =>
  render(
    <AuthContext.Provider value={guest}>
      <DisplaySettingsProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/phonics/practice" element={<FreePracticeView />} />
            <Route path="/phonics/progress" element={<PhonicsProgressView />} />
            <Route path="/phonics/:lessonId" element={<PhonicsPracticeView />} />
          </Routes>
        </MemoryRouter>
      </DisplaySettingsProvider>
    </AuthContext.Provider>,
  );

// Lượt học khách đã kết thúc bước 5; `complete` = mọi mục đều có bằng chứng, ngược lại từ đầu tiên bị bỏ qua.
const seedFinishedSession = (lessonId: string, complete: boolean) => {
  const catalog = practiceCatalog(lessonId);
  const now = '2026-12-14T00:00:00.000Z';
  const definitions = [
    ...(catalog.learningItems ?? []),
    ...catalog.items.map((item, index) => ({ id: item.id, index, step: 5, kind: 'word_reading' })),
  ];
  const items: LearningItemResult[] = definitions.map((definition, index) => {
    const skipped = !complete && definition.step === 5 && definition.index === 0;
    const result = definition.step >= 3 && !skipped
      ? { outcome: definition.step === 5 ? 'matched' as const : 'correct' as const, actionId: `${lessonId}-${index}`, recordedAt: now }
      : null;
    return {
      itemId: definition.id,
      step: definition.step,
      kind: definition.kind,
      target: definition.id.split(':').slice(definition.step === 1 ? 2 : 1).join(':'),
      status: skipped ? 'skipped' : 'completed',
      attemptCount: result ? 1 : 0,
      listenCount: definition.step === 2 ? 1 : 0,
      automaticListenCount: 0,
      skipCount: skipped ? 1 : 0,
      technicalErrorCount: 0,
      reviewRequested: false,
      firstResult: result,
      latestResult: result,
      latestValidResult: result,
      lastError: null,
      updatedAt: now,
    };
  });
  const session: LearningSession = {
    sessionId: `finished-${lessonId}`,
    lessonId,
    chapterId: catalog.chapterId,
    contentVersion: catalog.contentVersion,
    status: complete ? 'completed' : 'in_progress',
    currentStep: 5,
    currentItemId: catalog.items.at(-1)!.id,
    startedAt: now,
    updatedAt: now,
    finishedAt: now,
    items,
  };
  localStorage.setItem(`${PHONICS_SESSION_PREFIX}guest:${lessonId}`, JSON.stringify({ catalog, session, pending: [] }));
};

describe('PhonicsPracticeView', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    localStorage.removeItem('reader-nav-collapsed');
    localStorage.removeItem('display-settings');
    localStorage.removeItem(PHONICS_GUEST_PROGRESS_KEY);
    localStorage.removeItem(PHONICS_STARS_GUEST_KEY);
    sessionStorage.removeItem(PHONICS_OPEN_CHAPTERS_KEY);
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PHONICS_SESSION_PREFIX))
      .forEach((key) => localStorage.removeItem(key));
    vi.spyOn(wordReadingApi, 'getWordPracticeCatalog').mockImplementation(async (lessonId) => practiceCatalog(lessonId));
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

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

  it('renders the Bai 01 five-step shell', () => {
    renderPhonics();

    expect(screen.getByText('Bài 01 – Âm và chữ')).toBeInTheDocument();
    expect(screen.getAllByText('Học đa giác quan').length).toBeGreaterThan(0);
    expect(screen.getByText('Xem và nghe cách ghép')).toBeInTheDocument();
    expect(screen.getByText('Nghe và tự ghép')).toBeInTheDocument();
    expect(screen.getByText('Nghe và chọn từ')).toBeInTheDocument();
    expect(screen.getByText('Luyện đọc từ')).toBeInTheDocument();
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

  it('opens the right settings sidebar with theme, unified speed, volume, and GlideSelect stroke font controls', () => {
    localStorage.removeItem('display-settings');
    localStorage.removeItem('lexiease:phonics:speed');
    localStorage.removeItem('lexiease:phonics:stroke-font-style');
    renderPhonics();

    const trigger = screen.getAllByRole('button', { name: 'Tuỳ chỉnh giao diện và âm thanh' })[0];
    fireEvent.click(trigger);

    expect(screen.getByRole('heading', { name: 'Tuỳ chỉnh' })).toBeInTheDocument();
    const speedGroup = screen.getByRole('group', { name: 'Tốc độ viết và đọc' });
    expect(speedGroup).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1.0×' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: '0.8×' }));
    expect(screen.getByRole('button', { name: '0.8×' })).toHaveAttribute('aria-pressed', 'true');
    expect(JSON.parse(localStorage.getItem('display-settings') ?? '{}').speech?.rate).toBe(0.8);

    // Chuyển tab âm trong Bước 1 vẫn giữ nguyên tốc độ đã chọn
    fireEvent.click(screen.getByRole('tab', { name: /Âm c/i }));
    expect(screen.getByRole('button', { name: '0.8×' })).toHaveAttribute('aria-pressed', 'true');

    // Âm lượng đồng bộ với cài đặt chung
    const volumeSlider = screen.getByRole('slider', { name: 'Âm lượng' });
    fireEvent.change(volumeSlider, { target: { value: '60' } });
    expect(volumeSlider).toHaveValue('60');

    // Chọn kiểu nét vẽ bằng GlideSelect và lưu localStorage
    const strokeFontCombo = screen.getByRole('combobox', { name: 'Kiểu nét vẽ' });
    expect(strokeFontCombo).toHaveTextContent('Lexend');
    fireEvent.click(strokeFontCombo);
    fireEvent.click(screen.getByRole('option', { name: 'Không chân' }));
    expect(strokeFontCombo).toHaveTextContent('Không chân');
    expect(localStorage.getItem('lexiease:phonics:stroke-font-style')).toBe('sans');

    // Không còn ô chọn giọng đọc (chỉ giữ giọng nữ)
    expect(screen.queryByRole('combobox', { name: 'Giọng đọc' })).not.toBeInTheDocument();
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

    // Bước 3: gắn 1 âm đã cho phép Kiểm tra; sau khi bấm Enter kiểm tra 1 lần thì khoá câu (no-retry)
    fireEvent.click(screen.getByRole('button', { name: /Nghe và tự ghép/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Bài tập 4' }));
    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Chip c' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô ghép âm 1' }));
    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Chip a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô ghép âm 2' }));
    fireEvent.keyDown(document.activeElement as Element, { key: 'Enter' });
    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Bài tập 4, đã đúng/ })).toBeInTheDocument();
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
    expect(screen.getByText('Làm quen 4 dấu thanh')).toBeInTheDocument();
    expect(screen.getByText('huyền')).toBeInTheDocument();
    expect(screen.getByText('sắc')).toBeInTheDocument();
    expect(screen.getByText('hỏi')).toBeInTheDocument();
    expect(screen.getByText('nặng')).toBeInTheDocument();
    expect(screen.getByText('cà')).toBeInTheDocument();
    expect(screen.getByText('cá')).toBeInTheDocument();
    expect(screen.getByText('cỏ')).toBeInTheDocument();
    expect(screen.getByText('cọ')).toBeInTheDocument();
  });

  it('supports drag-and-drop tones in Step 3 and enforces single attempt (no retry) in Step 4 quiz', () => {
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

    // Bước 4: có thanh chọn 4 câu; chọn sai 1 lần thì khoá câu hỏi, hiện "Bạn đã chọn" & "Đáp án đúng", mở nút "Tiếp tục"
    expect(screen.getByRole('button', { name: 'Câu 1, đang chọn' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Câu 4' })).toBeInTheDocument();
    expect(screen.queryByText('Câu 1 / 4')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Lựa chọn 1: cà' }));
    expect(screen.getByRole('button', { name: 'Lựa chọn 1: cà, bạn đã chọn' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lựa chọn 2: cá, đáp án đúng' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeEnabled();
  });

  it('locks Step 3 exercise after a wrong check and preserves locked state on revisit', () => {
    renderPhonics();

    for (let tab = 0; tab < 6; tab += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Tiếp tục/ }));
    }

    // Bài tập 1 ("cà") nhưng không kéo dấu thanh -> sai
    fireEvent.click(screen.getByRole('button', { name: 'Chip c' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô ghép âm 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chip a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô ghép âm 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }));

    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Bài tập 1, chưa đúng, đang chọn' })).toBeInTheDocument();

    // Sang bài tập 2 rồi quay lại bài tập 1: vẫn bị khoá, không retry được
    fireEvent.click(screen.getByRole('button', { name: 'Bài tập 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bài tập 1, chưa đúng' }));
    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Chip c' })).toBeDisabled();
  });

  it('opens 3-star completion popup after finishing Step 5 and plays chapter transition clip', async () => {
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

    // Đã học xong các bài trước đó (kể cả 1 sao) -> hoàn thành bài 4 là hết Chương 1
    localStorage.setItem(PHONICS_STARS_GUEST_KEY, JSON.stringify({ 'bai-01': 1, 'bai-02': 2, 'bai-03': 3 }));

    renderPhonics('/phonics/bai-04');
    await waitFor(() => expect(wordReadingApi.getWordPracticeCatalog).toHaveBeenCalled());

    // Làm đúng 4 câu Bước 4 (4/8 đúng -> 2 sao) rồi sang Bước 5
    fireEvent.click(screen.getByRole('button', { name: /Nghe và chọn từ/ }));
    for (const ans of ['ghế', 'già', 'khô', 'mở']) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`Lựa chọn \\d+: ${ans}$`) }));
      fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    }

    // Hoàn thành Bước 5 (bỏ qua các từ mẫu trong test) -> mở popup 3 sao
    for (let i = 0; i < 5; i += 1) {
      fireEvent.click(await screen.findByRole('button', { name: 'Bỏ qua từ này' }));
    }

    const dialog = await screen.findByRole('dialog', { name: 'Hoàn thành bài học' });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole('status')).toHaveAttribute(
      'aria-label',
      'Đạt 2 trên 3 sao, đúng 4 trên 8 câu',
    );
    expect(screen.getByText('Đúng 4 / 8 câu · 2 / 3 sao')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Học lại' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Luyện tập tự do' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Về trang chủ' })).toBeInTheDocument();

    // Bấm "Sang vùng đất mới" -> chạy clip chuyển chương (từ Thung lũng Khởi đầu sang Rừng Âm Thanh)
    fireEvent.click(screen.getByRole('button', { name: 'Sang vùng đất mới' }));
    expect(screen.getByRole('dialog', { name: /Chuyển từ Thung lũng Khởi đầu sang Rừng Âm Thanh/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ qua' }));
    expect(await screen.findByText('Bài 05 – n, nh, ng, ngh')).toBeInTheDocument();
  }, 15000);

  it('skips chapter transition clip when reduceMotion is enabled', async () => {
    localStorage.setItem('display-settings', JSON.stringify({ reduceMotion: true }));
    localStorage.setItem(PHONICS_STARS_GUEST_KEY, JSON.stringify({ 'bai-01': 1, 'bai-02': 2, 'bai-03': 3 }));
    renderPhonics('/phonics/bai-04');
    await waitFor(() => expect(wordReadingApi.getWordPracticeCatalog).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: /Nghe và chọn từ/ }));
    for (const ans of ['ghế', 'già', 'khô', 'mở']) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`Lựa chọn \\d+: ${ans}$`) }));
      fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    }
    for (let i = 0; i < 5; i += 1) {
      fireEvent.click(await screen.findByRole('button', { name: 'Bỏ qua từ này' }));
    }

    fireEvent.click(await screen.findByRole('button', { name: 'Sang vùng đất mới' }));
    expect(screen.queryByRole('dialog', { name: /Chuyển từ/ })).not.toBeInTheDocument();
    expect(await screen.findByText('Bài 05 – n, nh, ng, ngh')).toBeInTheDocument();
  }, 15000);

  it('does not cross chapter when finishing bai-04 if earlier lessons in chapter 1 are unstudied', async () => {
    renderPhonics('/phonics/bai-04');
    await waitFor(() => expect(wordReadingApi.getWordPracticeCatalog).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: /Nghe và chọn từ/ }));
    for (const ans of ['ghế', 'già', 'khô', 'mở']) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`Lựa chọn \\d+: ${ans}$`) }));
      fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    }
    for (let i = 0; i < 5; i += 1) {
      fireEvent.click(await screen.findByRole('button', { name: 'Bỏ qua từ này' }));
    }

    expect(await screen.findByRole('dialog', { name: 'Hoàn thành bài học' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sang vùng đất mới' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Bài tiếp theo' }));
    expect(screen.queryByRole('dialog', { name: /Chuyển từ/ })).not.toBeInTheDocument();
    expect(await screen.findByText('Bài 05 – n, nh, ng, ngh')).toBeInTheDocument();
  }, 15000);

  it('triggers chapter transition clip when earlier lessons are completed in usePhonicsProgress without lessonStars', async () => {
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

    localStorage.setItem(PHONICS_GUEST_PROGRESS_KEY, JSON.stringify(['bai-01', 'bai-02', 'bai-03']));
    renderPhonics('/phonics/bai-04');
    await waitFor(() => expect(wordReadingApi.getWordPracticeCatalog).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: /Nghe và chọn từ/ }));
    for (const ans of ['ghế', 'già', 'khô', 'mở']) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`Lựa chọn \\d+: ${ans}$`) }));
      fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    }
    for (let i = 0; i < 5; i += 1) {
      fireEvent.click(await screen.findByRole('button', { name: 'Bỏ qua từ này' }));
    }

    fireEvent.click(await screen.findByRole('button', { name: 'Sang vùng đất mới' }));
    expect(screen.getByRole('dialog', { name: /Chuyển từ Thung lũng Khởi đầu sang Rừng Âm Thanh/ })).toBeInTheDocument();
  });

  it('does not trigger chapter transition when replaying an early lesson of an already completed chapter', async () => {
    localStorage.setItem(PHONICS_GUEST_PROGRESS_KEY, JSON.stringify(['bai-01', 'bai-02', 'bai-03', 'bai-04']));
    renderPhonics('/phonics/bai-01');
    await waitFor(() => expect(wordReadingApi.getWordPracticeCatalog).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: /Nghe và chọn từ/ }));
    for (let i = 0; i < 4; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: /^Lựa chọn 1:/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    }
    for (let i = 0; i < 5; i += 1) {
      fireEvent.click(await screen.findByRole('button', { name: 'Bỏ qua từ này' }));
    }

    expect(await screen.findByRole('dialog', { name: 'Hoàn thành bài học' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sang vùng đất mới' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Bài tiếp theo' }));
    expect(screen.queryByRole('dialog', { name: /Chuyển từ/ })).not.toBeInTheDocument();
    expect(await screen.findByText('Bài 02 – ơ, d, đ, e, ê, l')).toBeInTheDocument();
  });

  it('shows Tiến trình học link in sidebar and renders the static world map screen', () => {
    localStorage.setItem(PHONICS_GUEST_PROGRESS_KEY, JSON.stringify(['bai-01', 'bai-02', 'bai-03', 'bai-04']));
    localStorage.setItem(PHONICS_STARS_GUEST_KEY, JSON.stringify({ 'bai-01': 3, 'bai-02': 2 }));
    renderPhonics('/phonics/bai-01');

    const progressLink = screen.getByRole('link', { name: 'Tiến trình học' });
    expect(progressLink).toHaveAttribute('href', '/phonics/progress');
    const firstChapter = screen.getByRole('treeitem', { name: /Chương 1: Âm và chữ cơ bản/ });
    expect(firstChapter).toHaveAttribute('aria-expanded', 'false');
    expect(progressLink.compareDocumentPosition(firstChapter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    fireEvent.click(progressLink);
    expect(screen.getByRole('heading', { level: 1, name: 'Tiến trình học' })).toBeInTheDocument();
    expect(screen.getByText(/Vùng đất hiện tại:/)).toBeInTheDocument();
    expect(screen.getAllByText('Bạn đang ở đây').length).toBeGreaterThan(0);
  });

  it('renders the shared ReadingNav with the lesson tree and supports search and collapse', () => {
    renderPhonics();

    expect(screen.getByRole('searchbox', { name: 'Tìm kiếm bài học' })).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: /Chương 1: Âm và chữ cơ bản/ })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('treeitem', { name: 'Chương 2' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Bài tiếp theo')).not.toBeInTheDocument();
    expect(screen.queryByRole('treeitem', { name: 'Bài 1: a, c, o, ô' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('treeitem', { name: /Chương 1: Âm và chữ cơ bản/ }));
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

  it('has no chapter results entry in the lesson heading or the lesson tree', () => {
    renderPhonics();
    fireEvent.click(screen.getByRole('treeitem', { name: 'Chương 2' }));

    expect(screen.queryByRole('link', { name: /Kết quả Chương/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kết quả chương' })).not.toBeInTheDocument();
    expect(screen.queryByText('Kết quả chương')).not.toBeInTheDocument();
  });

  it('marks a step done only when every item of that step is done, not by position', async () => {
    renderPhonics();
    await waitFor(() => expect(wordReadingApi.getWordPracticeCatalog).toHaveBeenCalled());

    // Nhảy thẳng sang bước 3: bước 1, 2 chưa làm nên không có ✓.
    fireEvent.click(screen.getByRole('button', { name: /Nghe và tự ghép/ }));
    expect(screen.getByRole('button', { name: /Xem và nghe cách ghép/ })).not.toHaveTextContent('đã xong');
    expect(screen.getByRole('button', { name: /Học đa giác quan/ })).not.toHaveTextContent('đã xong');

    // Mở đủ các âm và dấu thanh của bước 1 thì bước 1 có ✓, bước 2 vẫn không.
    fireEvent.click(screen.getByRole('button', { name: /Học đa giác quan/ }));
    for (const name of [/Âm a/i, /Âm c/i, /Âm o \(/i, /Âm ô/i, /Dấu thanh/i]) {
      fireEvent.click(screen.getByRole('tab', { name }));
    }
    await waitFor(() => expect(screen.getByRole('button', { name: /Học đa giác quan/ })).toHaveTextContent('đã xong'));
    expect(screen.getByRole('button', { name: /Xem và nghe cách ghép/ })).not.toHaveTextContent('đã xong');
  });

  it('shows a short completion screen with the next lesson after finishing a lesson', async () => {
    seedFinishedSession('bai-01', true);
    renderPhonics();

    expect(await screen.findByRole('heading', { level: 1, name: 'Bạn đã học xong Bài 1' })).toBeInTheDocument();
    expect(screen.queryByText('Tiếp tục từ chỗ bạn đã học')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Học bài tiếp theo' }));

    expect(await screen.findByText(/^Bài 02 –/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('treeitem', { name: /Chương 1: Âm và chữ cơ bản/ }));
    expect(screen.getByRole('treeitem', { name: /^Bài 2:/ })).toHaveAttribute('aria-current', 'page');
  });

  it('opens Achievements after the last lesson and does not claim a lesson with skipped items is done', async () => {
    seedFinishedSession('bai-28', false);
    renderPhonics('/phonics/bai-28');

    expect(await screen.findByRole('heading', { level: 1, name: 'Bạn đã đi hết Bài 28' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xem thành tựu' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Học bài tiếp theo' })).not.toBeInTheDocument();
  });

  it('restarts a finished lesson from the completion screen', async () => {
    seedFinishedSession('bai-01', true);
    renderPhonics();

    fireEvent.click(await screen.findByRole('button', { name: 'Học lại bài này' }));

    expect(await screen.findByText('Bài 01 – Âm và chữ')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Học đa giác quan/ })).toHaveAttribute('aria-current', 'step');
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

    fireEvent.click(screen.getByRole('treeitem', { name: /Chương 1: Âm và chữ cơ bản/ }));
    expect(screen.getByRole('treeitem', { name: 'Bài 1: a, c, o, ô' })).toBeInTheDocument();
    expect(screen.queryByRole('treeitem', { name: /Bài 1:.*đã học xong/ })).not.toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: 'Bài 2: ơ, d, đ, e, ê, l' })).toBeInTheDocument();
  });

  it('shows derived stars in the sidebar when entering a lesson without localStorage star entries', async () => {
    seedFinishedSession('bai-01', true);
    renderPhonics('/phonics/bai-02');

    fireEvent.click(screen.getByRole('treeitem', { name: /Chương 1: Âm và chữ cơ bản/ }));
    expect(await screen.findByRole('treeitem', { name: /Bài 1:.*3 trên 3 sao/ })).toBeInTheDocument();
  });

  it('keeps ReadingNav mounted and preserves expanded chapters when switching lessons', async () => {
    renderPhonics('/phonics/bai-01');

    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' });
    const chapter1 = screen.getByRole('treeitem', { name: /Chương 1: Âm và chữ cơ bản/ });
    const chapter2 = screen.getByRole('treeitem', { name: 'Chương 2' });

    fireEvent.click(chapter1);
    fireEvent.click(chapter2);
    expect(chapter1).toHaveAttribute('aria-expanded', 'true');
    expect(chapter2).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('treeitem', { name: /^Bài 2:/ }));

    expect(await screen.findByText(/^Bài 02 –/)).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Điều hướng chính' })).toBe(nav);
    expect(screen.getByRole('treeitem', { name: /Chương 1: Âm và chữ cơ bản/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('treeitem', { name: 'Chương 2' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('treeitem', { name: /^Bài 2:/ })).toHaveAttribute('aria-current', 'page');
  });

  it('preserves expanded chapters when navigating between lessons, progress, and free practice', async () => {
    renderPhonics('/phonics/bai-01');

    fireEvent.click(screen.getByRole('treeitem', { name: /Chương 1: Âm và chữ cơ bản/ }));
    fireEvent.click(screen.getByRole('treeitem', { name: 'Chương 2' }));

    fireEvent.click(screen.getByRole('link', { name: /Tiến trình học/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Tiến trình học' })).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: /Chương 1: Âm và chữ cơ bản/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('treeitem', { name: 'Chương 2' })).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('link', { name: /Luyện tập tự do/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Luyện tập tự do' })).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: /Chương 1: Âm và chữ cơ bản/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('treeitem', { name: 'Chương 2' })).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('treeitem', { name: /^Bài 3:/ }));
    expect(await screen.findByText(/^Bài 03 –/)).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: /Chương 1: Âm và chữ cơ bản/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('treeitem', { name: 'Chương 2' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('treeitem', { name: /^Bài 3:/ })).toHaveAttribute('aria-current', 'page');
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
