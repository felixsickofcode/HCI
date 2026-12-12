import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { LearningItemResult, LearningSession } from '../src/lib/learning-results';

const catalogs = JSON.parse(readFileSync('../app/data/phonics_word_practice.json', 'utf8'));
const readings = JSON.parse(readFileSync('../app/data/reading_lessons.json', 'utf8')).map((item: object) => ({ ...item, contentVersion: 'summary-e2e' }));

function practiceCatalog(lessonId: string) {
  const catalog = catalogs[lessonId];
  const learningItems = [
      ...catalog.step1.sounds.map((item: { id: string }, index: number) => ({ id: item.id, index, step: 1, kind: 'sound' })),
      ...catalog.step1.tones.map((item: { id: string }, index: number) => ({ id: item.id, index, step: 1, kind: 'tone' })),
      ...[2, 3, 4].flatMap(step => catalog[`step${step}`].items.map((item: { id: string }, index: number) => ({ id: item.id, index, step, kind: 'exercise' }))),
  ];
  return { lessonId, chapterId: catalog.chapterId, contentVersion: catalog.contentVersion, items: catalog.step5.items, learningItems };
}

async function mockCatalogs(page: Page) {
  await page.route('**/api/v1/phonics/lessons/*/word-practice', route => {
    const lessonId = new URL(route.request().url()).pathname.split('/').at(-2)!;
    return route.fulfill({ json: practiceCatalog(lessonId) });
  });
}

async function seedJourney(page: Page, complete = false, reviewQuizzes = false) {
  const stored = ['bai-01', 'bai-02', 'bai-03', 'bai-04'].map((lessonId, lessonIndex) => {
    const catalog = practiceCatalog(lessonId);
    const now = '2026-12-11T00:00:00.000Z';
    const items: LearningItemResult[] = [...catalog.learningItems, ...catalog.items.map((item: { id: string }) => ({ ...item, step: 5, kind: 'word_reading' }))]
      .map((definition, index) => {
        const result = definition.step >= 3 ? { outcome: definition.step === 5 ? 'matched' as const : 'correct' as const, actionId: `${lessonId}-${index}`, recordedAt: now } : null;
        return { itemId: definition.id, step: definition.step, kind: definition.kind,
          target: definition.id.split(':').slice(definition.step === 1 ? 2 : 1).join(':'), status: 'completed', attemptCount: definition.step >= 3 ? 1 : 0,
          listenCount: definition.step === 2 ? 1 : 0, automaticListenCount: 0, skipCount: 0, technicalErrorCount: 0, reviewRequested: false,
          firstResult: result, latestResult: result, latestValidResult: result, lastError: null, updatedAt: now };
      });
    const words = items.filter(item => item.step === 5);
    if (reviewQuizzes && lessonIndex === 0) for (const quiz of items.filter(item => item.step === 4).slice(0, 2)) {
      quiz.firstResult = quiz.latestResult = quiz.latestValidResult = { outcome: 'incorrect', actionId: `${lessonId}-${quiz.itemId}`, recordedAt: now };
    }
    if (lessonIndex === 0) for (const word of words.slice(0, 2)) {
      word.firstResult = word.latestResult = word.latestValidResult = { outcome: 'not_matched', actionId: `${lessonId}-${word.itemId}`, recordedAt: now };
    }
    if (!complete && lessonIndex >= 2) {
      words[0].firstResult = words[0].latestValidResult = null;
      words[0].latestResult = lessonIndex === 2 ? { outcome: 'unclear', actionId: `${lessonId}-unclear`, recordedAt: now } : null;
      words[0].status = lessonIndex === 2 ? 'in_progress' : 'skipped';
      words[0].skipCount = lessonIndex === 3 ? 1 : 0;
    }
    const session: LearningSession = { sessionId: `journey-${lessonId}`, lessonId, chapterId: catalog.chapterId, contentVersion: catalog.contentVersion,
      status: complete || lessonIndex < 2 ? 'completed' : 'in_progress', currentStep: 5, currentItemId: words.at(-1)!.itemId,
      startedAt: now, updatedAt: now, finishedAt: now, items };
    return { key: `lexiease:phonics:learning-session:guest:${lessonId}`, value: JSON.stringify({ catalog, session, pending: [] }) };
  });
  await page.addInitScript(values => { for (const { key, value } of values) if (!localStorage.getItem(key)) localStorage.setItem(key, value); }, stored);
}

test('chapter result actions follow the lessons and retain keyboard navigation', async ({ page }, info) => {
  await mockCatalogs(page);
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('reader-nav-collapsed', '0');
    localStorage.setItem('display-settings', JSON.stringify({ theme: 'mint', reduceMotion: true }));
  });
  await page.goto('/phonics/bai-01');
  const result = page.getByRole('link', { name: 'Kết quả Chương 1', exact: true });
  const lastLesson = page.getByRole('treeitem', { name: 'Bài 4: gh, gi, k, kh, m', exact: true });
  await expect(result).toBeVisible();
  expect((await result.boundingBox())!.y).toBeGreaterThan((await lastLesson.boundingBox())!.y);
  await expect(result).toHaveCSS('text-decoration-line', 'none');
  await page.getByRole('navigation', { name: 'Điều hướng chính', exact: true }).screenshot({ path: info.outputPath('chapter-result-action.png'), animations: 'disabled' });
  await result.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Tiếp tục từ chỗ bạn đã học', exact: true })).toBeVisible();
  await expect(result).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('treeitem', { name: 'Bài 1: a, c, o, ô', exact: true })).not.toHaveAttribute('aria-current');
  await page.getByRole('button', { name: 'Trở lại bài đang học', exact: true }).click();
  await expect(result).not.toHaveAttribute('aria-current');
  await expect(page.getByRole('treeitem', { name: 'Bài 1: a, c, o, ô', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('treeitem', { name: 'Chương 2', exact: true }).click();
  const secondResult = page.getByRole('link', { name: 'Kết quả Chương 2', exact: true });
  const lastSecondLesson = page.getByRole('treeitem', { name: /Bài 8:/ });
  expect((await secondResult.boundingBox())!.y).toBeGreaterThan((await lastSecondLesson.boundingBox())!.y);
  await secondResult.click();
  await expect(page).toHaveURL(/\/phonics\/bai-05\?results=chapter-2$/);
  await expect(secondResult).toHaveAttribute('aria-current', 'page');
});

test('journey uses actual lesson evidence and keeps the selected word states distinct', async ({ page }, info) => {
  await mockCatalogs(page);
  await seedJourney(page);
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.goto('/phonics/bai-03?results=chapter-1');
  await expect(page.getByRole('progressbar', { name: 'Tiến độ chương 1' })).toHaveAttribute('aria-valuenow', '2');
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await page.getByRole('button', { name: 'Phần luyện Bài 1', exact: true }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(2);
  await page.getByRole('checkbox').nth(0).check();
  await page.getByRole('checkbox').nth(1).check();
  await page.getByRole('button', { name: 'Phần luyện Bài 3', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Phần luyện Bài 1', exact: true })).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText('Máy chưa nghe rõ · Có thể thu lại hoặc để sau')).toBeVisible();
  await page.getByRole('button', { name: 'Phần luyện Bài 4', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Phần luyện Bài 4', exact: true }).getByRole('checkbox')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Luyện 2 phần đã chọn' })).toBeEnabled();
  await page.getByRole('button', { name: 'Phần luyện Bài 4', exact: true }).click();
  await page.screenshot({ path: info.outputPath('journey-results-desktop.png'), fullPage: true, animations: 'disabled' });
  await page.setViewportSize({ width: 720, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const colors: string[] = [];
  for (const theme of ['white', 'cream', 'mint', 'blue', 'dark', 'navy']) {
    await page.evaluate(value => { document.documentElement.dataset.theme = value; document.documentElement.classList.toggle('dark', value === 'dark' || value === 'navy'); }, theme);
    colors.push(await page.locator('header').evaluate(element => getComputedStyle(element).backgroundColor));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  expect(new Set(colors).size).toBe(6);
  await page.screenshot({ path: info.outputPath('journey-results-mobile-dark.png'), fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Luyện 2 phần đã chọn' }).click();
  await expect(page.getByRole('heading', { name: 'Ôn phần đã chọn' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await page.screenshot({ path: info.outputPath('journey-review-mobile-dark.png'), fullPage: true, animations: 'disabled' });
});

test('continue opens the first missing activity of a different lesson', async ({ page }) => {
  await mockCatalogs(page);
  await seedJourney(page);
  await page.goto('/phonics/bai-01?results=chapter-1');
  await page.getByRole('button', { name: 'Tiếp tục bài 3' }).click();
  const word = catalogs['bai-03'].step5.items[0];
  await expect(page).toHaveURL(new RegExp(`/phonics/bai-03\\?resume=${encodeURIComponent(word.id)}$`));
  await expect(page.getByRole('heading', { name: /^Bài 03/ })).toBeVisible();
  await expect(page.getByLabel(`Từ cần đọc: ${word.word}`, { exact: true })).toBeVisible();
  await expect(page.getByText(`Từ 1 / ${catalogs['bai-03'].step5.items.length}`, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Kết quả chương', exact: true }).click();
  await page.getByRole('button', { name: 'Tiếp tục bài 3' }).click();
  await expect(page.getByLabel(`Từ cần đọc: ${word.word}`, { exact: true })).toBeVisible();
});

test('enough evidence unlocks the next chapter without requiring every recognition to match', async ({ page }) => {
  await mockCatalogs(page);
  await seedJourney(page, true);
  await page.goto('/phonics/bai-01?results=chapter-1');
  await expect(page.getByRole('heading', { name: 'Bạn đã làm đủ các bài trong chương' })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Tiến độ chương 1' })).toHaveAttribute('aria-valuenow', '4');
  await page.getByRole('button', { name: 'Sang chương tiếp theo' }).click();
  await expect(page).toHaveURL('/phonics/bai-05');
});

test('jumping and skipping cannot finish a chapter, selected review opens the exact quiz', async ({ page }, info) => {
  await mockCatalogs(page);
  await page.goto('/phonics/bai-01');
  const quiz = catalogs['bai-01'].step4.items[0];
  const wrong = quiz.options.find((option: string) => option !== quiz.answer);
  await page.getByRole('button', { name: /Nghe và chọn từ/ }).click();
  await page.getByRole('button', { name: new RegExp(`^Lựa chọn [0-9]+: ${wrong}$`) }).click();
  await page.getByRole('button', { name: /Luyện đọc từ/ }).click();
  for (let index = 0; index < catalogs['bai-01'].step5.items.length; index++) await page.getByRole('button', { name: 'Bỏ qua từ này' }).click();
  await expect(page.getByRole('heading', { name: 'Tiếp tục từ chỗ bạn đã học' })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Tiến độ chương 1' })).toHaveAttribute('aria-valuenow', '0');
  await expect(page.getByRole('button', { name: 'Sang chương tiếp theo' })).toHaveCount(0);
  await expect(page.getByRole('treeitem', { name: /Bài 1:.*đã học xong/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Phần luyện Bài 1', exact: true }).click();
  await page.getByRole('checkbox', { name: /Bài 1, bước 4: cá/ }).check();
  await page.getByRole('button', { name: 'Luyện 1 phần đã chọn' }).click();
  await expect(page.getByText('Mục 1 / 1: cá', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Đọc tiếng và chọn cách viết đúng' })).toBeVisible();
  await page.getByRole('button', { name: /^Lựa chọn \d: cá$/ }).click();
  await page.getByRole('button', { name: 'Xem kết quả chương', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tiếp tục từ chỗ bạn đã học' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Phần luyện Bài 1', exact: true })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('checkbox', { name: /Bài 1, bước 4: cá/ })).toHaveCount(0);
  await expect(page.getByText('Bài tập ghép âm, chọn đáp án đã làm').locator('xpath=following-sibling::dd[1]')).toHaveText('1 / 32');
  await page.screenshot({ path: info.outputPath('chapter-results-desktop.png'), fullPage: true });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tiếp tục từ chỗ bạn đã học' })).toBeVisible();
});

test('chapter results fit 360px, dark themes and keyboard selection', async ({ page }, info) => {
  await mockCatalogs(page);
  await seedJourney(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/phonics/bai-01?results=chapter-1');
  await expect(page.getByRole('heading', { name: 'Tiếp tục từ chỗ bạn đã học' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Chọn phần muốn ôn' })).toBeDisabled();
  for (const theme of ['white', 'cream', 'mint', 'blue', 'dark', 'navy']) {
    await page.evaluate(value => { document.documentElement.dataset.theme = value; document.documentElement.classList.toggle('dark', value === 'dark' || value === 'navy'); }, theme);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  const opener = page.getByRole('button', { name: 'Phần luyện Bài 1', exact: true });
  await opener.focus(); await page.keyboard.press('Enter');
  await expect(opener).toHaveAttribute('aria-expanded', 'true');
  const checkbox = page.getByRole('checkbox').first();
  await checkbox.focus(); await page.keyboard.press('Space');
  await expect(checkbox).toBeChecked();
  await expect(page.getByRole('button', { name: 'Luyện 1 phần đã chọn' })).toBeEnabled();
  await page.keyboard.press('Space');
  await expect(checkbox).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Chọn phần muốn ôn' })).toBeDisabled();
  await page.screenshot({ path: info.outputPath('chapter-results-mobile-dark.png'), fullPage: true });
});

test('double advancing a selected quiz cannot skip the next review item', async ({ page }) => {
  await mockCatalogs(page);
  await seedJourney(page, true, true);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/phonics/bai-01?results=chapter-1');
  await page.getByRole('button', { name: 'Phần luyện Bài 1', exact: true }).click();
  const quizzes = catalogs['bai-01'].step4.items.slice(0, 2);
  for (const quiz of quizzes) await page.getByRole('checkbox', { name: new RegExp(`Bài 1, bước 4: ${quiz.answer}`) }).check();
  await page.getByRole('button', { name: 'Luyện 2 phần đã chọn' }).click();
  await page.getByRole('button', { name: new RegExp(`^Lựa chọn [0-9]+: ${quizzes[0].answer}$`) }).click();
  await page.getByRole('button', { name: 'Mục ôn tiếp theo', exact: true }).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await expect(page.getByText(`Mục 2 / 2: ${quizzes[1].answer}`, { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Đọc tiếng và chọn cách viết đúng' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('reading review retries only the selected question and merges back after reload', async ({ page }, info) => {
  await page.route('**/api/v1/reading-lessons', route => route.fulfill({ json: { items: readings } }));
  await page.goto('/reading');
  await page.getByRole('button', { name: `Đọc bài này: ${readings[0].title}`, exact: true }).click();
  for (let index = 0; index < readings[0].sentences.length; index++) await page.getByRole('button', { name: 'Bỏ qua câu này', exact: true }).click();
  await page.getByRole('button', { name: 'Bỏ qua câu hỏi', exact: true }).click();
  const wrong = readings[0].questions[1].options.find((option: string) => option !== readings[0].questions[1].answer);
  await page.getByRole('button', { name: wrong, exact: true }).click();
  await page.getByRole('button', { name: 'Kiểm tra đáp án', exact: true }).click();
  await page.getByRole('button', { name: 'Bỏ qua câu hỏi', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kết quả bài đọc' })).toBeVisible();
  const questionChoice = page.getByRole('checkbox', { name: 'Câu hỏi 2', exact: true });
  await questionChoice.focus(); await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Luyện 1 mục đã chọn' }).click();
  await expect(page.getByText(readings[0].questions[1].prompt, { exact: true })).toBeVisible();
  await expect(page.getByText('Câu hỏi 1 / 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Xem lại câu trong bài' }).click();
  await expect(page.getByRole('note')).toContainText(readings[0].sentences.at(-1).text);
  await page.getByRole('button', { name: readings[0].questions[1].answer, exact: true }).click();
  await page.getByRole('button', { name: 'Kiểm tra đáp án' }).click();
  await page.getByRole('button', { name: 'Xem kết quả bài đọc', exact: true }).click();
  const comprehension = page.getByRole('heading', { name: 'Đọc hiểu', exact: true }).locator('..');
  await expect(comprehension).toContainText('1 / 2');
  await expect(page.getByRole('checkbox', { name: 'Câu hỏi 2', exact: true })).toHaveCount(0);
  await expect(page.getByText('Bạn đã xem lại đoạn nguồn rồi trả lời đúng 1 câu hỏi.')).toBeVisible();
  await page.reload();
  await expect(comprehension).toContainText('1 / 2');
  await expect(page.getByRole('heading', { name: 'Đọc thành tiếng', exact: true }).locator('..')
    .getByText('Đã bỏ qua, chưa tính là luyện đủ').locator('xpath=following-sibling::dd[1]')).toHaveText('7 câu');
  await page.getByRole('heading', { name: 'Kết quả bài đọc' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('reading-results.png'), fullPage: true, animations: 'disabled' });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const theme of ['white', 'cream', 'mint', 'blue', 'dark', 'navy']) {
    await page.evaluate(value => { document.documentElement.dataset.theme = value; document.documentElement.classList.toggle('dark', value === 'dark' || value === 'navy'); }, theme);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.getByRole('heading', { name: 'Kết quả bài đọc' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('reading-results-mobile-dark.png'), fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Tiếp tục phần còn lại', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ôn phần đã chọn' })).toBeVisible();
  for (let index = 0; index < readings[0].sentences.length; index++) await page.getByRole('button', { name: 'Bỏ qua câu này', exact: true }).click();
  await page.getByRole('button', { name: 'Bỏ qua câu hỏi', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kết quả bài đọc' })).toBeVisible();
  await expect(comprehension).toContainText('1 / 2');
});
