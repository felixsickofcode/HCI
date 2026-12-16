import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../../context/auth-context';
import { DisplaySettingsProvider } from '../../context/DisplaySettingsProvider';
import { allPhonicsLessons } from '../../data/lessons/allLessons';
import type { LearningItemResult, LearningSession } from '../../lib/learning-results';
import * as wordReadingApi from '../../lib/word-reading';
import type { WordPracticeCatalog } from '../../types/word-reading';
import { PHONICS_OPEN_CHAPTERS_KEY } from '../../components/layout';
import { getPhonicsSpeed, PHONICS_SPEED_STORAGE_KEY } from '../../lib/phonics-speed';
import { FreePracticeView } from './FreePracticeView';
import { PHONICS_SESSION_PREFIX } from './usePhonicsLearningSession';
import { PHONICS_GUEST_PROGRESS_KEY, PHONICS_STARS_GUEST_KEY } from './usePhonicsProgress';

const guest: AuthContextValue = {
  user: null,
  token: null,
  isLoading: false,
  login: async () => {},
  register: async () => {},
  logout: () => {},
  loginWithGoogle: async () => {},
};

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

const seedFinishedSession = (lessonId: string) => {
  const catalog = practiceCatalog(lessonId);
  const now = '2026-12-14T00:00:00.000Z';
  const definitions = [
    ...(catalog.learningItems ?? []),
    ...catalog.items.map((item, index) => ({ id: item.id, index, step: 5, kind: 'word_reading' })),
  ];
  const items: LearningItemResult[] = definitions.map((definition, index) => {
    const result = definition.step >= 3
      ? { outcome: definition.step === 5 ? 'matched' as const : 'correct' as const, actionId: `${lessonId}-${index}`, recordedAt: now }
      : null;
    return {
      itemId: definition.id,
      step: definition.step,
      kind: definition.kind,
      target: definition.id.split(':').slice(definition.step === 1 ? 2 : 1).join(':'),
      status: 'completed',
      attemptCount: result ? 1 : 0,
      listenCount: definition.step === 2 ? 1 : 0,
      automaticListenCount: 0,
      skipCount: 0,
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
    status: 'completed',
    currentStep: 5,
    currentItemId: catalog.items.at(-1)!.id,
    startedAt: now,
    updatedAt: now,
    finishedAt: now,
    items,
  };
  localStorage.setItem(`${PHONICS_SESSION_PREFIX}guest:${lessonId}`, JSON.stringify({ catalog, session, pending: [] }));
};

const renderFreePractice = () =>
  render(
    <AuthContext.Provider value={guest}>
      <DisplaySettingsProvider>
        <MemoryRouter initialEntries={['/phonics/practice']}>
          <Routes>
            <Route path="/phonics/practice" element={<FreePracticeView />} />
          </Routes>
        </MemoryRouter>
      </DisplaySettingsProvider>
    </AuthContext.Provider>,
  );

describe('FreePracticeView', () => {
  beforeEach(() => {
    localStorage.removeItem('reader-nav-collapsed');
    localStorage.removeItem('display-settings');
    localStorage.removeItem(PHONICS_GUEST_PROGRESS_KEY);
    localStorage.removeItem(PHONICS_STARS_GUEST_KEY);
    localStorage.removeItem(PHONICS_SPEED_STORAGE_KEY);
    sessionStorage.removeItem(PHONICS_OPEN_CHAPTERS_KEY);
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PHONICS_SESSION_PREFIX))
      .forEach((key) => localStorage.removeItem(key));
    vi.spyOn(wordReadingApi, 'getWordPracticeCatalog').mockImplementation(async (lessonId) => practiceCatalog(lessonId));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders ReadingNav left sidebar with active Luyện tập tự do, stars, and collapse toggle', async () => {
    seedFinishedSession('bai-01');
    renderFreePractice();

    expect(screen.getByRole('heading', { level: 1, name: 'Luyện tập tự do' })).toBeInTheDocument();
    const practiceLink = screen.getByRole('link', { name: /Luyện tập tự do/ });
    expect(practiceLink).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByRole('treeitem', { name: /Chương 1: Âm và chữ cơ bản/ }));
    const bai1Item = await screen.findByRole('treeitem', { name: /Bài 1:.*3 trên 3 sao/ });
    expect(bai1Item).not.toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByRole('button', { name: 'Thu gọn thanh bên' }));
    expect(screen.getByRole('button', { name: 'Mở rộng thanh bên' })).toBeInTheDocument();
    expect(screen.queryByRole('searchbox', { name: 'Tìm kiếm bài học' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mở rộng thanh bên' }));
    expect(screen.getByRole('searchbox', { name: 'Tìm kiếm bài học' })).toBeInTheDocument();
  });

  it('opens right PhonicsSettingsSidebar without Kiểu nét vẽ', () => {
    renderFreePractice();

    const trigger = screen.getAllByRole('button', { name: 'Tuỳ chỉnh giao diện và âm thanh' })[0];
    fireEvent.click(trigger);

    expect(screen.getByRole('heading', { name: 'Tuỳ chỉnh' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Tốc độ viết và đọc' })).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Âm lượng' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Kiểu nét vẽ')).not.toBeInTheDocument();
  });

  it('reuses Step4QuizSection in listen_pick mode with warm yellow feedback and score updates', () => {
    renderFreePractice();

    fireEvent.click(screen.getByRole('tab', { name: 'Nghe chọn từ' }));
    expect(screen.getByRole('button', { name: 'Câu tiếp theo' })).toBeDisabled();

    // Câu 1 là "cá", lựa chọn 1 là "cà" (sai).
    const wrongOption = screen.getByRole('button', { name: 'Lựa chọn 1: cà' });
    fireEvent.click(wrongOption);

    expect(wrongOption.className).toContain('bg-error-container');
    expect(wrongOption.className).not.toContain('bg-tertiary-fixed');
    expect(screen.getByRole('button', { name: 'Câu tiếp theo' })).toBeEnabled();
    expect(screen.getByText('Đúng: 0')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Câu tiếp theo' }));
    // Câu 2 là "cỏ", lựa chọn 2 là "cỏ" (đúng).
    fireEvent.click(screen.getByRole('button', { name: 'Lựa chọn 2: cỏ' }));
    expect(screen.getByText('Đúng: 1')).toBeInTheDocument();
    expect(screen.getByText('Chuỗi: 1')).toBeInTheDocument();
  });

  it('reuses ElkoninExercise in blend_word mode and checks answer', () => {
    renderFreePractice();

    fireEvent.click(screen.getByRole('tab', { name: 'Ghép âm' }));
    const checkBtn = screen.getByRole('button', { name: 'Kiểm tra' });
    expect(checkBtn).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Chip c' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô ghép âm 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chip a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ô ghép âm 2' }));
    fireEvent.drop(screen.getByRole('button', { name: /Ô ghép âm 2/ }), {
      dataTransfer: { getData: (type: string) => (type === 'application/tone' ? 'sắc' : '') },
    });

    expect(checkBtn).toBeEnabled();
    fireEvent.click(checkBtn);

    expect(screen.getByText('Đúng: 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Câu tiếp theo' })).toBeEnabled();
  });

  it('reuses ToneQuizSection in pick_tone mode with keyboard shortcut and warm yellow wrong state', () => {
    renderFreePractice();

    fireEvent.click(screen.getByRole('tab', { name: 'Chọn dấu thanh' }));
    expect(screen.getByRole('button', { name: /Lựa chọn 1: Không dấu/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lựa chọn 3: Sắc/ })).toBeInTheDocument();

    // Câu 1 là "cá" (dấu sắc = phím 3). Thử chọn phím 1 (Không dấu -> sai).
    fireEvent.keyDown(window, { key: '1' });
    const wrongBtn = screen.getByRole('button', { name: /Lựa chọn 1: Không dấu, bạn đã chọn/ });
    expect(wrongBtn.className).toContain('bg-error-container');
    expect(wrongBtn.className).not.toContain('bg-tertiary-fixed');
    expect(screen.getByText('cá')).toBeInTheDocument();

    // Sang câu 2 ("cỏ" = dấu hỏi = phím 4) và chọn đúng.
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: '4' });
    expect(screen.getByRole('button', { name: /Lựa chọn 4: Hỏi, đúng rồi/ })).toBeInTheDocument();
    expect(screen.getByText('cỏ')).toBeInTheDocument();
    expect(screen.getByText('Đúng: 1')).toBeInTheDocument();
  });

  it('omits the redundant slow listen button and syncs speech speed with the right settings sidebar', () => {
    renderFreePractice();

    expect(screen.queryByRole('button', { name: 'Nghe chậm' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đổi câu khác' })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Tuỳ chỉnh giao diện và âm thanh' })[0]);
    fireEvent.click(screen.getByRole('button', { name: '0.6×' }));
    expect(getPhonicsSpeed()).toBe(0.6);

    fireEvent.click(screen.getByRole('button', { name: '1.2×' }));
    expect(getPhonicsSpeed()).toBe(1.2);
  });
});
