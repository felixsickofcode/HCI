import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const catalogs = JSON.parse(readFileSync('../app/data/phonics_word_practice.json', 'utf8'));
const readings = JSON.parse(readFileSync('../app/data/reading_lessons.json', 'utf8')).map((item: object) => ({ ...item, contentVersion: 'summary-e2e' }));

async function mockCatalogs(page: Page) {
  await page.route('**/api/v1/phonics/lessons/*/word-practice', route => {
    const lessonId = new URL(route.request().url()).pathname.split('/').at(-2)!;
    const catalog = catalogs[lessonId];
    const learningItems = [
      ...catalog.step1.sounds.map((item: { id: string }, index: number) => ({ id: item.id, index, step: 1, kind: 'sound' })),
      ...catalog.step1.tones.map((item: { id: string }, index: number) => ({ id: item.id, index, step: 1, kind: 'tone' })),
      ...[2, 3, 4].flatMap(step => catalog[`step${step}`].items.map((item: { id: string }, index: number) => ({ id: item.id, index, step, kind: 'exercise' }))),
    ];
    return route.fulfill({ json: { lessonId, chapterId: catalog.chapterId, contentVersion: catalog.contentVersion, items: catalog.step5.items, learningItems } });
  });
}

test('jumping and skipping cannot finish a chapter, selected review opens the exact quiz', async ({ page }, info) => {
  await mockCatalogs(page);
  await page.goto('/phonics/bai-01');
  await page.getByRole('button', { name: /Luyện đọc từ/ }).click();
  for (let index = 0; index < catalogs['bai-01'].step5.items.length; index++) await page.getByRole('button', { name: 'Bỏ qua từ này' }).click();
  await expect(page.getByRole('heading', { name: 'Kết quả chương 1' })).toBeVisible();
  await expect(page.getByText(/Chương này còn phần chưa hoàn thành/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sang chương tiếp theo' })).toBeDisabled();
  await expect(page.getByRole('treeitem', { name: /Bài 1:.*đã học xong/ })).toHaveCount(0);
  await page.getByRole('checkbox', { name: /Bài 1, bước 4: cá/ }).check();
  await page.getByRole('button', { name: 'Ôn lại phần đã chọn' }).click();
  await expect(page.getByText('Mục 1 / 1: cá', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Đọc tiếng và chọn cách viết đúng' })).toBeVisible();
  await page.getByRole('button', { name: /^Lựa chọn \d: cá$/ }).click();
  await page.getByRole('button', { name: 'Mục ôn tiếp theo', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kết quả chương 1' })).toBeVisible();
  await expect(page.getByText('1 / 32 bài tập ghép âm, chọn đáp án đã làm.', { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('chapter-results-desktop.png'), fullPage: true });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Kết quả chương 1' })).toBeVisible();
});

test('chapter results fit 360px, dark themes and keyboard selection', async ({ page }, info) => {
  await mockCatalogs(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/phonics/bai-01?results=chapter-1');
  await expect(page.getByRole('heading', { name: 'Kết quả chương 1' })).toBeVisible();
  for (const theme of ['white', 'sepia', 'mint', 'rose', 'dark', 'navy']) {
    await page.evaluate(value => { document.documentElement.dataset.theme = value; document.documentElement.classList.toggle('dark', value === 'dark' || value === 'navy'); }, theme);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  const checkbox = page.getByRole('checkbox').first();
  await checkbox.focus(); await page.keyboard.press('Space');
  await expect(checkbox).toBeChecked();
  await page.screenshot({ path: info.outputPath('chapter-results-mobile-dark.png'), fullPage: true });
});

test('double advancing a selected quiz cannot skip the next review item', async ({ page }) => {
  await mockCatalogs(page);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/phonics/bai-01?results=chapter-1');
  const quizzes = catalogs['bai-01'].step4.items.slice(0, 2);
  for (const quiz of quizzes) await page.getByRole('checkbox', { name: new RegExp(`Bài 1, bước 4: ${quiz.answer}`) }).check();
  await page.getByRole('button', { name: 'Ôn lại phần đã chọn' }).click();
  await page.getByRole('button', { name: new RegExp(`^Lựa chọn \\d: ${quizzes[0].answer}$`) }).click();
  await page.getByRole('button', { name: 'Mục ôn tiếp theo', exact: true }).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await expect(page.getByText(`Mục 2 / 2: ${quizzes[1].answer}`, { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Đọc tiếng và chọn cách viết đúng' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('reading review retries only the selected question and merges back after reload', async ({ page }, info) => {
  await page.route('**/api/v1/reading-lessons', route => route.fulfill({ json: { items: readings } }));
  await page.goto('/reading');
  await page.getByRole('button', { name: `Chọn bài ${readings[0].title}`, exact: true }).click();
  for (let index = 0; index < readings[0].sentences.length; index++) await page.getByRole('button', { name: 'Bỏ qua câu này', exact: true }).click();
  for (let index = 0; index < readings[0].questions.length; index++) await page.getByRole('button', { name: 'Bỏ qua câu hỏi', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kết quả bài đọc' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Câu hỏi 2', exact: true }).check();
  await page.getByRole('button', { name: 'Ôn lại phần đã chọn' }).click();
  await expect(page.getByText(readings[0].questions[1].prompt, { exact: true })).toBeVisible();
  await expect(page.getByText('Câu hỏi 1 / 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Xem lại câu trong bài' }).click();
  await expect(page.getByRole('note')).toContainText(readings[0].sentences.at(-1).text);
  await page.getByRole('button', { name: readings[0].questions[1].answer, exact: true }).click();
  await page.getByRole('button', { name: 'Kiểm tra đáp án' }).click();
  await page.getByRole('button', { name: 'Xem kết quả bài đọc', exact: true }).click();
  await expect(page.getByText('Đã trả lời 1 / 2 câu hỏi.', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Đã trả lời 1 / 2 câu hỏi.', { exact: true })).toBeVisible();
  await expect(page.getByText('7 câu đã bỏ qua', { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('reading-results.png'), fullPage: true });
});
