import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { ReadingDocument } from '../src/lib/document';
import type { ReadingLesson } from '../src/lib/reading-lessons';

const lessons: ReadingLesson[] = JSON.parse(readFileSync('../app/data/reading_lessons.json', 'utf8'))
  .map((lesson: ReadingLesson) => ({ ...lesson, contentVersion: 'replacement-v1' }));
const storageKey = 'lexiease:reading-document';
const draft = 'Buổi sáng, Lan mở cửa sổ và nhìn những giọt sương trên lá. Hôm nay, Lan sẽ cùng mẹ chăm sóc khu vườn nhỏ.';
const existingDocument: ReadingDocument = {
  id: 'replacement-original', title: 'Bài đang đọc', text: 'Nội dung cũ cần được giữ lại.',
  source: 'paste', sourceLabel: 'Bài đọc', ocrUsed: false,
  blocks: [{ id: 'block-1', type: 'paragraph', text: 'Nội dung cũ cần được giữ lại.' }],
  warnings: [], skippedOcrPages: [], highlights: [{ segmentId: 'block-1', start: 0, end: 8 }],
};

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('display-settings', JSON.stringify({ theme: 'mint', reduceMotion: true })));
  await page.route('**/api/v1/reading-lessons', route => route.fulfill({ json: { items: lessons } }));
});

test('library replacement preserves the old document until confirmation and supports keyboard cancellation', async ({ page }, info) => {
  await page.goto('/reading');
  await page.getByRole('button', { name: `Mở bài: ${lessons[0].title}` }).click();
  await expect(page.getByRole('heading', { level: 1, name: lessons[0].title, exact: true })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Mở văn bản mới?' })).toHaveCount(0);
  const previous = await page.evaluate(key => sessionStorage.getItem(key), storageKey);
  await page.getByRole('link', { name: 'Bài đọc mẫu', exact: true }).click();
  const open = page.getByRole('button', { name: `Mở bài: ${lessons[1].title}` });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Mở văn bản mới?' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(lessons[0].title);
  await expect(dialog).toContainText(lessons[1].title);
  expect(await page.evaluate(key => sessionStorage.getItem(key), storageKey)).toBe(previous);
  const close = dialog.getByRole('button', { name: 'Đóng', exact: true });
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('button', { name: 'Mở văn bản mới', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: info.outputPath('replace-library-mint.png'), animations: 'disabled' });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
  expect(await page.evaluate(key => sessionStorage.getItem(key), storageKey)).toBe(previous);

  await open.click();
  await page.mouse.click(12, 12);
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
  await open.click();
  const backgrounds: string[] = [];
  for (const theme of ['white', 'cream', 'mint', 'blue', 'dark', 'navy']) {
    await page.evaluate(value => {
      document.documentElement.dataset.theme = value;
      document.documentElement.classList.toggle('dark', value === 'dark' || value === 'navy');
    }, theme);
    backgrounds.push(await dialog.evaluate(element => getComputedStyle(element).backgroundColor));
    expect(await dialog.getByRole('heading').evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(20);
    expect((await dialog.getByRole('button', { name: 'Mở văn bản mới', exact: true }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  expect(new Set(backgrounds).size).toBe(6);
  await page.screenshot({ path: info.outputPath('replace-library-navy.png'), animations: 'disabled' });
  await dialog.getByRole('button', { name: 'Mở văn bản mới', exact: true }).click();
  await expect(page).toHaveURL(/\/reading\/document$/);
  await expect(page.getByRole('heading', { level: 1, name: lessons[1].title, exact: true })).toBeVisible();
  expect(JSON.parse((await page.evaluate(key => sessionStorage.getItem(key), storageKey))!).readingLessonId).toBe(lessons[1].id);
});

for (const path of ['/reading', '/']) {
  test(`pasted text on ${path} stays a draft until replacement is confirmed`, async ({ page }, info) => {
    await page.addInitScript(({ key, value }) => sessionStorage.setItem(key, value), {
      key: storageKey,
      value: JSON.stringify(existingDocument),
    });
    await page.goto(path);
    if (path === '/reading') await page.getByRole('button', { name: 'Mở khung nhập văn bản', exact: true }).click();
    const previous = await page.evaluate(key => sessionStorage.getItem(key), storageKey);
    const input = page.getByRole('textbox');
    await input.fill(draft);
    const dialog = page.getByRole('dialog', { name: 'Mở văn bản mới?' });
    await expect(dialog).toHaveCount(0);
    const open = page.locator('button[aria-label="Đọc ngay"]');
    await open.click();
    await expect(dialog).toContainText('Bài đang đọc');
    await expect(dialog).toContainText('Văn bản vừa dán');
    await expect(dialog).toContainText(draft);
    expect(await page.evaluate(key => sessionStorage.getItem(key), storageKey)).toBe(previous);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: info.outputPath('replace-paste-mint.png'), animations: 'disabled' });
    await dialog.getByRole('button', { name: 'Giữ văn bản hiện tại' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(input).toHaveValue(draft);
    await expect(open).toBeFocused();
    expect(await page.evaluate(key => sessionStorage.getItem(key), storageKey)).toBe(previous);
    await open.click();
    await dialog.getByRole('button', { name: 'Mở văn bản mới', exact: true }).click();
    await expect(page).toHaveURL(/\/reading\/document$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Văn bản đã dán', exact: true })).toBeVisible();
    expect(JSON.parse((await page.evaluate(key => sessionStorage.getItem(key), storageKey))!).text).toBe(draft);
  });
}

test('reader paste confirmation stays in its native dialog and restores the draft after Escape', async ({ page }, info) => {
  await page.addInitScript(({ key, value }) => sessionStorage.setItem(key, value), {
    key: storageKey,
    value: JSON.stringify(existingDocument),
  });
  await page.goto('/reading/document');
  const previous = await page.evaluate(key => sessionStorage.getItem(key), storageKey);
  const tool = page.getByRole('toolbar', { name: 'Công cụ đọc' }).getByRole('button', { name: 'Đọc văn bản khác', exact: true });
  await tool.click();
  const inputDialog = page.getByRole('dialog', { name: 'Đọc văn bản khác', exact: true });
  await inputDialog.getByRole('textbox').fill(draft);
  await inputDialog.getByRole('button', { name: 'Đọc ngay', exact: true }).click();
  const confirmation = page.getByRole('dialog', { name: 'Mở văn bản mới?' });
  await expect(confirmation).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(confirmation.getByRole('button', { name: 'Giữ văn bản hiện tại' })).toBeFocused();
  expect(await page.evaluate(key => sessionStorage.getItem(key), storageKey)).toBe(previous);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: info.outputPath('replace-paste-reader.png'), animations: 'disabled' });
  await page.keyboard.press('Escape');
  await expect(inputDialog.getByRole('textbox')).toHaveValue(draft);
  await expect(inputDialog.getByRole('textbox')).toBeFocused();
  await inputDialog.getByRole('button', { name: 'Đọc ngay', exact: true }).click();
  await confirmation.getByRole('button', { name: 'Mở văn bản mới', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Văn bản đã dán', exact: true })).toBeVisible();
  await expect(page.getByLabel('Nội dung tài liệu', { exact: true })).toBeFocused();
  expect(JSON.parse((await page.evaluate(key => sessionStorage.getItem(key), storageKey))!).text).toBe(draft);
});

for (const path of ['/reading', '/', '/reading/document']) {
  test(`file replacement on ${path} requires confirmation and preserves the current document on cancellation or failure`, async ({ page }) => {
    await page.addInitScript(({ key, value }) => sessionStorage.setItem(key, value), {
      key: storageKey,
      value: JSON.stringify(existingDocument),
    });
    let mode: 'pending' | 'error' | 'success' = 'error';
    let uploads = 0;
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const content = 'Nội dung mới từ tệp chỉ thay bài cũ sau khi bạn xác nhận.';
    await page.route('**/api/v1/documents/extract-text', async route => {
      uploads += 1;
      const current = mode;
      if (current === 'pending') await pending;
      try {
        if (current === 'error') await route.fulfill({ status: 503, json: { detail: 'Extraction unavailable' } });
        else await route.fulfill({ json: { text: content, source: 'pdf', pageCount: 1, charCount: content.length, ocrUsed: false } });
      } catch { /* Cancelling extraction aborts the pending request. */ }
    });
    await page.goto(path);
    if (path === '/reading') await page.getByRole('button', { name: 'Mở khung nhập văn bản', exact: true }).click();
    if (path === '/reading/document') {
      await page.getByRole('toolbar', { name: 'Công cụ đọc' }).getByRole('button', { name: 'Đọc văn bản khác', exact: true }).click();
    }
    const previous = await page.evaluate(key => sessionStorage.getItem(key), storageKey);
    const input = page.getByRole('textbox', { name: 'Văn bản cần đọc', exact: true });
    await input.fill(draft);
    const upload = page.getByLabel('Chọn tệp Word DOCX, PDF hoặc ảnh', { exact: true });
    const file = { name: 'bai-doc-moi.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-test') };
    const confirmation = page.getByRole('dialog', { name: 'Mở văn bản mới?' });

    await upload.setInputFiles(file);
    await expect(confirmation).toBeVisible();
    await expect(confirmation).toContainText(existingDocument.title);
    await expect(confirmation).toContainText(file.name);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    expect(uploads).toBe(0);
    expect(await page.evaluate(key => sessionStorage.getItem(key), storageKey)).toBe(previous);
    await confirmation.getByRole('button', { name: 'Giữ văn bản hiện tại', exact: true }).click();
    await expect(confirmation).toHaveCount(0);
    await expect(input).toHaveValue(draft);
    expect(uploads).toBe(0);

    await upload.setInputFiles(file);
    await expect(confirmation).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(confirmation).toHaveCount(0);
    await expect(input).toHaveValue(draft);
    expect(uploads).toBe(0);

    await upload.setInputFiles(file);
    await confirmation.getByRole('button', { name: 'Mở văn bản mới', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Máy chủ chưa bật được chức năng nhận dạng chữ.');
    expect(uploads).toBe(1);
    expect(await page.evaluate(key => sessionStorage.getItem(key), storageKey)).toBe(previous);
    await expect(input).toHaveValue(draft);
    await expect(input).toBeEnabled();

    mode = 'pending';
    await upload.setInputFiles(file);
    await confirmation.getByRole('button', { name: 'Mở văn bản mới', exact: true }).click();
    await expect.poll(() => uploads).toBe(2);
    await page.getByRole('button', { name: 'Hủy xử lý tệp', exact: true }).click();
    release();
    await expect(input).toBeEnabled();
    await expect(input).toHaveValue(draft);
    expect(await page.evaluate(key => sessionStorage.getItem(key), storageKey)).toBe(previous);

    mode = 'success';
    await upload.setInputFiles(file);
    await confirmation.getByRole('button', { name: 'Mở văn bản mới', exact: true }).click();
    await expect(page).toHaveURL(/\/reading\/document$/);
    await expect(page.getByRole('heading', { level: 1, name: 'bai-doc-moi', exact: true })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(uploads).toBe(3);
    const document = JSON.parse((await page.evaluate(key => sessionStorage.getItem(key), storageKey))!) as ReadingDocument;
    expect(document.text).toBe(content);
    expect(document.fileName).toBe(file.name);
  });
}
