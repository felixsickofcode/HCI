import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { ReadingLesson } from '../src/lib/reading-lessons';
import type { LearningAction, LearningItemResult, LearningSession } from '../src/lib/learning-results';
import type { WordReadingOutcome } from '../src/types/word-reading';

const lessons: ReadingLesson[] = JSON.parse(readFileSync('../app/data/reading_lessons.json', 'utf8'))
  .map((lesson: ReadingLesson) => ({ ...lesson, contentVersion: 'e2e-v1' }));

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/reading-lessons', route => route.fulfill({ json: { items: lessons } }));
});

async function openFirst(page: Page) {
  await page.goto('/reading');
  await page.getByRole('button', { name: `Mở bài: ${lessons[0].title}`, exact: true }).click();
  await expect(page).toHaveURL(/\/reading\/document$/);
  await expect(page.getByRole('heading', { name: 'Luyện đọc thành tiếng' })).toBeVisible();
}

test('library, source review, comprehension results, reload and replay', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/reading');
  await expect(page.getByRole('heading', { name: 'Bài đọc mẫu' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('reading-home-desktop.png') });
  await openFirst(page);
  const passageBlocks = page.getByLabel('Nội dung tài liệu', { exact: true }).locator('.reading-body [data-block-type="paragraph"]');
  await expect(passageBlocks).toHaveCount(lessons[0].paragraphs!.length);
  await expect(passageBlocks.last()).toContainText(lessons[0].sentences.at(-1)!.text);
  await expect(page.getByRole('button', { name: 'Bấm để đọc', exact: true })).toBeDisabled();
  for (let i = 0; i < lessons[0].sentences.length; i += 1) await page.getByRole('button', { name: 'Bỏ qua câu này', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Câu hỏi đọc hiểu' })).toBeVisible();
  await page.getByRole('button', { name: 'Mẹ', exact: true }).click();
  await page.getByRole('button', { name: 'Kiểm tra đáp án' }).click();
  await expect(page.getByText('Bạn xem lại câu trong bài rồi chọn đáp án lần nữa nhé.')).toBeVisible();
  await page.getByRole('button', { name: 'Xem lại câu trong bài' }).click();
  await expect(page.getByRole('note').getByText('Buổi sáng, Lan cho mèo ăn.')).toBeVisible();
  await page.getByRole('button', { name: 'Lan', exact: true }).click();
  await page.getByRole('button', { name: 'Kiểm tra đáp án' }).click();
  await page.getByRole('button', { name: 'Câu hỏi tiếp theo' }).click();
  await page.getByRole('button', { name: 'Xem lại câu trong bài' }).click();
  await expect(page.getByRole('note')).toContainText(lessons[0].sentences.at(-1)!.text);
  await expect.poll(async () => (await passageBlocks.last().locator('.reader-summary-sentence').allTextContents()).join('')).toBe(lessons[0].sentences.at(-1)!.text);
  await page.getByRole('button', { name: 'Bỏ qua câu hỏi', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kết quả bài đọc' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Đọc thành tiếng', exact: true }).locator('..')
    .getByText('Đã bỏ qua, chưa tính là luyện đủ').locator('xpath=following-sibling::dd[1]')).toHaveText(`${lessons[0].sentences.length} câu`);
  const comprehension = page.getByRole('heading', { name: 'Đọc hiểu', exact: true }).locator('..');
  await expect(comprehension).toContainText('1 / 2');
  await expect(comprehension.getByText('Trả lời đúng ở lần gần nhất').locator('xpath=following-sibling::dd[1]')).toHaveText('1 câu');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Kết quả bài đọc' })).toBeVisible();
  await page.getByRole('button', { name: 'Luyện lại bài', exact: true }).click();
  await expect(page.getByText(`Câu 1 / ${lessons[0].sentences.length}`, { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('reading-practice-desktop.png') });
});

test('own text opens the existing reader, and support navigation returns to the library', async ({ page }) => {
  await page.goto('/reading');
  await page.getByRole('button', { name: 'Mở khung nhập văn bản', exact: true }).click();
  await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill('Đây là văn bản riêng của tôi.');
  await page.getByRole('button', { name: 'Đọc ngay', exact: true }).click();
  await expect(page).toHaveURL(/\/reading\/document$/);
  await expect(page.getByLabel('Nội dung tài liệu', { exact: true })).toContainText('Đây là văn bản riêng của tôi.');
  await expect(page.getByRole('heading', { name: 'Luyện đọc thành tiếng' })).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Hỗ trợ đọc', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Bài đọc mẫu' })).toBeVisible();
  await page.getByRole('link', { name: 'Đọc tiếp', exact: true }).click();
  await expect(page.getByLabel('Nội dung tài liệu', { exact: true })).toContainText('Đây là văn bản riêng của tôi.');
});

test('360px, all themes, reduced motion, keyboard and no horizontal clipping', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/reading');
  await expect(page.getByRole('button', { name: `Mở bài: ${lessons[0].title}` })).toBeVisible();
  for (const theme of ['white', 'cream', 'mint', 'blue', 'dark', 'navy']) {
    await page.evaluate(value => {
      document.documentElement.dataset.theme = value;
      document.documentElement.classList.toggle('dark', value === 'dark' || value === 'navy');
    }, theme);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const box = await page.getByRole('button', { name: `Mở bài: ${lessons[0].title}` }).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await page.screenshot({ path: testInfo.outputPath('reading-home-mobile-dark.png') });
  await page.getByRole('button', { name: `Mở bài: ${lessons[0].title}` }).focus();
  await page.keyboard.press('Enter');
  const skip = page.getByRole('button', { name: 'Bỏ qua câu này', exact: true });
  await skip.focus(); await page.keyboard.press('Enter');
  await expect(page.getByText(`Câu 2 / ${lessons[0].sentences.length}`, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('reading-practice-mobile-dark.png') });
});

async function authenticatedMicrophone(page: Page, speech?: { transcript: string; outcome: WordReadingOutcome }) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'reading-test-token');
    const streams: MediaStream[] = [];
    Object.defineProperty(window, '__readingStreams', { value: streams });
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { configurable: true, value: async () => {
      const context = new AudioContext();
      const oscillator = context.createOscillator();
      const output = context.createMediaStreamDestination();
      oscillator.connect(output); oscillator.start(); await context.resume();
      streams.push(output.stream); return output.stream;
    } });
  });
  const lesson = lessons[0];
  let session: LearningSession | null = null;
  let uploads = 0;
  const item = (itemId: string, target: string, kind: string, step: number): LearningItemResult => ({
    itemId, target, kind, step, status: 'not_started', attemptCount: 0, listenCount: 0, automaticListenCount: 0,
    skipCount: 0, technicalErrorCount: 0, reviewRequested: false, firstResult: null, latestResult: null,
    latestValidResult: null, lastError: null, updatedAt: new Date().toISOString(),
  });
  await page.route('**/api/v1/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace('/api/v1', '');
    if (path === '/reading-lessons') return route.fulfill({ json: { items: lessons } });
    if (path === '/auth/me') return route.fulfill({ json: { id: 7, email: 'reading@example.test', fullName: 'Người học thử', isActive: true } });
    if (path === '/me/display-settings') return route.fulfill({ json: { display: { theme: 'white', reduceMotion: true } } });
    if (path === '/me/learning-sessions' && request.method() === 'GET') return route.fulfill({ json: session });
    if (path === '/me/learning-sessions' && request.method() === 'POST') {
      const now = new Date().toISOString();
      session = { ...request.postDataJSON(), chapterId: 'reading-library', status: 'in_progress', currentStep: 5,
        currentItemId: 'sentence:1', startedAt: now, updatedAt: now, finishedAt: null, items: [
          ...lesson.sentences.map(sentence => item(sentence.id, sentence.text, 'sentence_reading', 5)),
          ...lesson.questions.map(question => item(question.id, question.answer, 'reading_question', 4)),
        ] };
      return route.fulfill({ json: session });
    }
    if (path === '/reading-lessons/speech-attempts') {
      uploads += 1;
      const body = request.postDataBuffer()!.toString('latin1');
      const field = (name: string) => body.match(new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]+)`))![1];
      expect(body).toContain('filename="reading.webm"');
      const target = session!.items.find(value => value.itemId === field('itemId'))!;
      const result = { attemptId: field('attemptId'), itemId: target.itemId, transcript: speech?.transcript ?? target.target,
        outcome: speech?.outcome ?? 'matched' as const, provider: 'test', model: 'test' };
      target.latestResult = { ...result, actionId: result.attemptId, recordedAt: new Date().toISOString() };
      target.firstResult ??= target.latestResult; target.attemptCount += 1; target.status = 'completed';
      return route.fulfill({ json: result });
    }
    if (path.endsWith('/actions')) {
      const action = request.postDataJSON() as LearningAction;
      const target = session!.items.find(item => item.itemId === action.itemId)!;
      if (action.actionType === 'skipped') target.status = 'skipped';
      return route.fulfill({ json: session });
    }
    if (path.startsWith('/me/learning-sessions/')) return route.fulfill({ json: session });
    return route.fulfill({ json: {} });
  });
  return () => uploads;
}

test('records synthetic audio through the existing speech flow and closes microphone on navigation', async ({ page }) => {
  const uploads = await authenticatedMicrophone(page);
  await openFirst(page);
  await page.getByRole('button', { name: 'Bấm để đọc', exact: true }).click();
  await expect(page.getByText('Micro đang thu. Bấm Dừng thu khi đọc xong.')).toBeVisible();
  await page.getByRole('button', { name: 'Dừng thu', exact: true }).click();
  await expect(page.getByText('Nội dung máy nghe được khớp với câu mẫu.')).toBeVisible();
  expect(uploads()).toBe(1);
  await page.getByRole('button', { name: 'Câu tiếp theo', exact: true }).click();
  await page.getByRole('button', { name: 'Bấm để đọc', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Dừng thu', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Bài đọc mẫu', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Bài đọc mẫu' })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __readingStreams: MediaStream[] }).__readingStreams.every(stream => stream.getTracks().every(track => track.readyState === 'ended')))).toBe(true);
  expect(uploads()).toBe(1);
});

test('highlights only different words in pink across themes, narrow layouts and restored results', async ({ page }, testInfo) => {
  const uploads = await authenticatedMicrophone(page, { transcript: 'Lan có con méo nhỏ.', outcome: 'not_matched' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFirst(page);
  await page.getByRole('button', { name: 'Bấm để đọc', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Dừng thu', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Dừng thu', exact: true }).click();
  const practice = page.getByRole('region', { name: 'Luyện đọc thành tiếng', exact: true });
  const heard = practice.getByText('Máy nghe được:', { exact: false });
  await expect(heard).toHaveText('Máy nghe được: Lan có con méo nhỏ.');
  await expect(practice.getByRole('list', { name: 'Các từ chưa khớp' })).toHaveCount(0);
  const marks = practice.getByRole('mark');
  await expect(marks).toHaveText(['một', 'mèo', 'méo', 'nhỏ']);
  expect(uploads()).toBe(1);

  for (const theme of ['white', 'cream', 'mint', 'blue', 'dark', 'navy']) {
    await page.evaluate(value => {
      document.documentElement.dataset.theme = value;
      document.documentElement.classList.toggle('dark', value === 'dark' || value === 'navy');
    }, theme);
    await expect.poll(() => marks.first().evaluate(element => {
      const channels = getComputedStyle(element).getPropertyValue('--c-reading-mismatch').trim().split(/\s+/).join(', ');
      return getComputedStyle(element).backgroundColor === `rgb(${channels})`;
    })).toBe(true);
    for (const width of [1366, 683, 360]) {
      await page.setViewportSize({ width, height: 900 });
      await heard.scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const bounds = await practice.boundingBox();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
      if (theme === 'white' && width === 1366 || theme === 'navy' && width === 360) {
        await page.screenshot({ path: testInfo.outputPath(`sentence-comparison-${theme}-${width}.png`) });
      }
    }
  }
  await page.reload();
  await expect(marks).toHaveText(['một', 'mèo', 'méo', 'nhỏ']);
  expect(uploads()).toBe(1);
  await practice.getByRole('button', { name: 'Câu tiếp theo', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText(`Câu 2 / ${lessons[0].sentences.length}`, { exact: true })).toBeVisible();
  await expect(marks).toHaveCount(0);
  await expect(heard).toHaveCount(0);
});

test('does not mount guest practice while authentication is still loading', async ({ page }) => {
  await authenticatedMicrophone(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/auth/me', async route => {
    await pending;
    await route.fulfill({ json: { id: 7, email: 'reading@example.test', fullName: 'Người học thử', isActive: true } });
  });
  await page.goto('/reading');
  await page.getByRole('button', { name: `Mở bài: ${lessons[0].title}` }).click();
  await expect(page.getByRole('heading', { name: lessons[0].title, exact: true })).toBeVisible();
  await expect(page.getByText('Đang xác định tài khoản để mở lượt luyện…')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Luyện đọc thành tiếng' })).toHaveCount(0);
  release();
  await expect(page.getByRole('button', { name: 'Bấm để đọc', exact: true })).toBeEnabled();
});

test('settings voice preview stops the microphone before playing speech', async ({ page }) => {
  const uploads = await authenticatedMicrophone(page);
  await openFirst(page);
  await page.getByRole('button', { name: 'Bấm để đọc', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Dừng thu', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Người học thử/ }).click();
  await page.getByRole('menuitem', { name: 'Cài đặt', exact: true }).click();
  await page.getByRole('tab', { name: 'Âm thanh', exact: true }).click();
  await page.getByRole('button', { name: 'Nghe thử', exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __readingStreams: MediaStream[] }).__readingStreams.every(stream => stream.getTracks().every(track => track.readyState === 'ended')))).toBe(true);
  expect(uploads()).toBe(0);
});
