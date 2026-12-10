import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const source = JSON.parse(readFileSync('../app/data/phonics_word_practice.json', 'utf8'))['bai-01'];
const catalog = {
  lessonId: 'bai-01', chapterId: source.chapterId, contentVersion: source.contentVersion,
  items: source.step5.items,
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/phonics/lessons/bai-01/word-practice', route => route.fulfill({ json: catalog }));
});

test('keeps the word cursor when switching steps and restores it after reload', async ({ page }) => {
  await page.goto('/phonics/bai-01');
  await page.getByRole('button', { name: '5 Luyện đọc từ', exact: true }).click();
  await expect(page.getByText('Từ 1 / 5', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Bỏ qua từ này' }).click();
  await page.getByRole('button', { name: 'Bỏ qua từ này' }).click();
  await expect(page.getByText('Từ 3 / 5', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Tự đọc/ }).click();
  await expect(page.getByRole('heading', { name: 'Đọc tiếng và chọn cách viết đúng' })).toBeVisible();
  await page.getByRole('button', { name: '5 Luyện đọc từ', exact: true }).click();
  await expect(page.getByText('Từ 3 / 5', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Từ 3 / 5', { exact: true })).toBeVisible();
});

test('completes after the last word and starts a fresh five-step session on replay', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto('/phonics/bai-01');
  await page.getByRole('button', { name: '5 Luyện đọc từ', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Bắt đầu thu', exact: true })).toBeDisabled();
  for (let i = 0; i < catalog.items.length; i += 1) {
    await expect(page.getByText(`Từ ${i + 1} / ${catalog.items.length}`, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Bỏ qua từ này' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Bạn đã hoàn thành bài học!' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Nghe và tự ghép/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Học lại', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Âm a' })).toBeVisible();
  await expect(page.getByText('Tiến độ: 1/5 bước')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('keeps readable controls within the page across all themes and narrow layouts', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/phonics/bai-01');
  await page.getByRole('button', { name: '5 Luyện đọc từ', exact: true }).click();
  await expect(page.getByText('Từ 1 / 5', { exact: true })).toBeVisible();
  const word = page.getByLabel(`Từ cần đọc: ${catalog.items[0].word}`, { exact: true });
  expect(await word.evaluate(element => getComputedStyle(element.parentElement!).transitionProperty)).toBe('none');
  for (const theme of ['white', 'cream', 'mint', 'blue', 'dark', 'navy']) {
    await page.evaluate(value => {
      document.documentElement.dataset.theme = value;
      document.documentElement.classList.toggle('dark', value === 'dark' || value === 'navy');
    }, theme);
    await expect.poll(() => word.evaluate(element => {
      const channels = getComputedStyle(element).getPropertyValue('--c-surface-container-lowest').trim().split(/\s+/).join(', ');
      return getComputedStyle(element.parentElement!).backgroundColor === `rgb(${channels})`;
    })).toBe(true);
    for (const width of [1366, 683, 360]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const button = page.getByRole('button', { name: 'Bỏ qua từ này', exact: true });
      const box = await button.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
      if (width === 1366 || theme === 'cream' && width === 360) {
        await page.screenshot({ path: testInfo.outputPath(`word-reading-${theme}-${width}.png`), fullPage: true });
      }
    }
  }
  const skip = page.getByRole('button', { name: 'Bỏ qua từ này' });
  await skip.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Từ 2 / 5', { exact: true })).toBeVisible();
});
