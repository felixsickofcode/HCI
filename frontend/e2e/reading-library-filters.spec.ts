import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { ReadingLesson } from '../src/lib/reading-lessons';

const lessons: ReadingLesson[] = JSON.parse(readFileSync('../app/data/reading_lessons.json', 'utf8'))
  .map((lesson: ReadingLesson) => ({ ...lesson, contentVersion: 'library-filters-v1' }));

test('search, combined filters, empty results and return from reading preserve the chosen library', async ({ page }) => {
  let libraryRequests = 0;
  await page.route('**/api/v1/reading-lessons', route => {
    libraryRequests += 1;
    return route.fulfill({ json: { items: lessons } });
  });
  await page.goto('/reading');
  await expect(page.getByRole('article')).toHaveCount(8);
  const initialRequests = libraryRequests;
  const search = page.getByRole('searchbox', { name: 'Tìm bài đọc' });
  await search.fill('doi sach');
  await page.getByRole('button', { name: 'B1', exact: true }).click();
  await page.getByRole('combobox', { name: 'Chủ đề' }).click();
  await page.getByRole('option', { name: 'Học tập', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('article', { name: 'Đổi sách cùng bạn', exact: true })).toBeVisible();
  expect(libraryRequests).toBe(initialRequests);
  await page.getByRole('button', { name: 'Mở bài: Đổi sách cùng bạn', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Đổi sách cùng bạn', exact: true })).toBeVisible();
  await expect(page.getByLabel('Nội dung tài liệu', { exact: true })).toContainText('Lớp của Linh');
  await expect(page.getByRole('heading', { name: 'Luyện đọc thành tiếng', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Bài đọc mẫu', exact: true }).click();
  await expect(search).toHaveValue('doi sach');
  await expect(page.getByRole('button', { name: 'B1', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('combobox', { name: 'Chủ đề' })).toContainText('Học tập');
  await page.reload();
  await expect(search).toHaveValue('doi sach');
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.getByRole('button', { name: 'B2', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(0);
  await expect(page.getByText('Không tìm thấy bài phù hợp.', { exact: false })).toBeVisible();
  await expect(search).toHaveValue('doi sach');
  await page.getByRole('button', { name: 'Bỏ lọc', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(8);
  for (const level of ['A1', 'A2', 'B1', 'B2']) {
    await page.getByRole('button', { name: level, exact: true }).click();
    await expect(page.getByRole('article')).toHaveCount(2);
  }
});

test('all covers load and filters remain usable with a keyboard on mobile and every theme', async ({ page }, info) => {
  await page.route('**/api/v1/reading-lessons', route => route.fulfill({ json: { items: lessons } }));
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/reading');
  await expect(page.getByRole('article')).toHaveCount(8);
  const level = page.getByRole('button', { name: 'B2', exact: true });
  await level.focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('article')).toHaveCount(2);
  await page.getByRole('searchbox').fill('dien thoai');
  await expect(page.getByRole('article', { name: 'Điện thoại trong giờ học', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Bỏ lọc', exact: true }).click();
  for (const lesson of lessons) {
    const card = page.getByRole('article', { name: lesson.title, exact: true });
    await card.scrollIntoViewIfNeeded();
    await expect.poll(() => card.locator('img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(card.locator('img')).toHaveAttribute('src', lesson.coverImage!);
  }
  for (const theme of ['white', 'cream', 'mint', 'blue', 'dark', 'navy']) {
    await page.evaluate(value => {
      document.documentElement.dataset.theme = value;
      document.documentElement.classList.toggle('dark', value === 'dark' || value === 'navy');
    }, theme);
    expect(await page.getByRole('main').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.getByRole('heading', { level: 1 }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('library-filters-mobile.png'), animations: 'disabled', fullPage: true });
});
