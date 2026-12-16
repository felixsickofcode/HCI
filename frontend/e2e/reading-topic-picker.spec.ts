import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { ReadingLesson } from '../src/lib/reading-lessons';

const lessons: ReadingLesson[] = JSON.parse(readFileSync('../app/data/reading_lessons.json', 'utf8'))
  .map((lesson: ReadingLesson) => ({ ...lesson, contentVersion: 'topic-picker-v1' }));

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/reading-lessons', route => route.fulfill({ json: { items: lessons } }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('illustrated topics show real counts, filter readings and keep pointer and keyboard selection in sync', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.addInitScript(() => localStorage.setItem('display-settings', JSON.stringify({ theme: 'mint', reduceMotion: true })));
  await page.goto('/reading');
  await expect(page.getByRole('article')).toHaveCount(8);
  const trigger = page.getByRole('combobox', { name: 'Chủ đề' });
  await expect(trigger).toContainText('8 bài');
  await trigger.click();
  const menu = page.getByRole('listbox', { name: 'Chủ đề' });
  await expect(menu.getByRole('option')).toHaveCount(6);
  await expect(menu.getByRole('option', { name: 'Học tập', exact: true })).toHaveAccessibleDescription('Sách vở, lớp học 3 bài');
  await expect(menu.getByRole('option', { name: 'Tất cả chủ đề', selected: true })).toBeVisible();
  await expect.poll(() => menu.locator('img').evaluateAll(images => images.length === 5 && images.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
  for (const option of await menu.getByRole('option').all()) expect((await option.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const countColumns = await menu.getByText(/^\d+ bài$/).evaluateAll(elements => elements.map(element => element.getBoundingClientRect().right));
  expect(Math.max(...countColumns) - Math.min(...countColumns)).toBeLessThan(1);
  await menu.screenshot({ path: info.outputPath('topic-menu-desktop.png'), animations: 'disabled' });
  await menu.getByRole('option', { name: 'Học tập', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(3);
  await expect(trigger).toHaveAccessibleDescription('Học tập, 3 bài');
  await expect(trigger).toBeFocused();
  await page.getByRole('button', { name: 'B1', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(trigger).toHaveAccessibleDescription('Học tập, 1 bài');
  await trigger.click();
  await expect(menu.getByRole('option', { name: 'Tất cả chủ đề', exact: true })).toHaveAccessibleDescription('Mọi bài đọc 2 bài');
  await expect(menu.getByRole('option', { name: 'Động vật', exact: true })).toHaveAccessibleDescription('Muông thú, thú cưng 0 bài');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await page.getByRole('button', { name: 'Bỏ lọc', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(8);
  await expect(trigger).toContainText('Tất cả chủ đề');
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(trigger).toContainText('Tình bạn');
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('article', { name: 'Chiếc ô màu xanh', exact: true })).toBeVisible();
  await trigger.click();
  await page.getByRole('heading', { level: 1, name: 'Thư viện bài đọc' }).click();
  await expect(menu).toBeHidden();
  await expect(trigger).toContainText('Tình bạn');
});

test('topic menu fits mobile viewports in every theme and remains readable at 200 percent text size', async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/reading');
  await expect(page.getByRole('article')).toHaveCount(8);
  const trigger = page.getByRole('combobox', { name: 'Chủ đề' });
  const menu = page.getByRole('listbox', { name: 'Chủ đề' });
  const colors: string[] = [];
  for (const theme of ['white', 'cream', 'mint', 'blue', 'dark', 'navy']) {
    await page.evaluate(value => {
      document.documentElement.dataset.theme = value;
      document.documentElement.classList.toggle('dark', value === 'dark' || value === 'navy');
    }, theme);
    await trigger.click();
    const box = (await menu.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(361);
    expect(box.y + box.height).toBeLessThanOrEqual(801);
    colors.push(await menu.evaluate(element => getComputedStyle(element).backgroundColor));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press('Escape');
  }
  expect(new Set(colors).size).toBe(6);
  await trigger.click();
  await menu.screenshot({ path: info.outputPath('topic-menu-mobile-dark.png'), animations: 'disabled' });
  await page.keyboard.press('Escape');
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await trigger.click();
  await expect(menu.getByRole('option', { name: 'Thiên nhiên', exact: true })).toBeVisible();
  for (const name of ['Tất cả chủ đề', 'Động vật', 'Đời sống', 'Học tập', 'Thiên nhiên', 'Tình bạn']) {
    const label = menu.getByRole('option', { name, exact: true }).getByText(name, { exact: true });
    expect(await label.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  }
  await menu.screenshot({ path: info.outputPath('topic-menu-large-text.png'), animations: 'disabled' });
  expect(await page.getByRole('main').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(trigger).toContainText('Tình bạn');
  await expect(page.getByRole('article')).toHaveCount(1);
});
