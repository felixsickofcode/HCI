import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { ReadingLesson } from '../src/lib/reading-lessons';

const lessons: ReadingLesson[] = JSON.parse(readFileSync('../app/data/reading_lessons.json', 'utf8'))
  .map((lesson: ReadingLesson) => ({ ...lesson, contentVersion: 'reading-home-ui-v1' }));

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/reading-lessons', route => route.fulfill({ json: { items: lessons } }));
});

test('library uses the approved card layout, actual content and separate illustrations', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1250 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('display-settings', JSON.stringify({ theme: 'mint', reduceMotion: true })));
  await page.goto('/reading');
  await expect(page.getByRole('heading', { level: 1, name: 'Thư viện bài đọc' })).toBeVisible();
  await expect(page.getByText(`${lessons.length} bài đọc`, { exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Hỗ trợ đọc', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('tree')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Đọc tiếp', exact: true })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Vị trí trang', exact: true })).toHaveCount(0);
  const cards = page.getByRole('article');
  await expect(cards).toHaveCount(lessons.length);
  const boxes = await cards.evaluateAll(elements => elements.map(element => {
    const rect = element.getBoundingClientRect();
    return { x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom };
  }));
  expect(boxes[1].x).toBeGreaterThan(boxes[0].right);
  expect(Math.abs(boxes[1].y - boxes[0].y)).toBeLessThan(2);
  expect(boxes[2].y).toBeGreaterThan(boxes[1].y);
  expect(Math.abs(boxes[1].bottom - boxes[0].bottom)).toBeLessThan(2);
  for (const lesson of lessons) {
    const card = page.getByRole('article', { name: lesson.title, exact: true });
    await expect(card).toContainText(lesson.description);
    await expect(card).toContainText(`${lesson.sentences.length} câu · ${lesson.questions.length} câu hỏi`);
  }
  await expect.poll(() => cards.locator('img').evaluateAll(images => images.every(image => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await expect(page.getByRole('list', { name: 'Các bước luyện bài đọc' }).getByRole('button')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('library-desktop.png'), fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: `Mở bài: ${lessons[1].title}` }).click();
  await expect(page).toHaveURL(/\/reading\/document$/);
  await expect(page.getByRole('heading', { level: 1, name: lessons[1].title, exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Luyện đọc thành tiếng', exact: true })).toBeVisible();
  const backToLibrary = page.getByRole('link', { name: 'Bài đọc mẫu', exact: true });
  await expect(backToLibrary).toHaveAttribute('href', '/reading');
  await expect(backToLibrary).toHaveCSS('text-decoration-line', 'none');
  await backToLibrary.screenshot({ path: info.outputPath('reader-back-action.png'), animations: 'disabled' });
  await backToLibrary.click();
  const resume = page.getByRole('link', { name: 'Đọc tiếp', exact: true });
  await expect(resume).toHaveAttribute('href', '/reading/document');
  await expect(resume).toHaveCSS('text-decoration-line', 'none');
  expect((await resume.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.locator('main > header').screenshot({ path: info.outputPath('library-resume-action.png'), animations: 'disabled' });
  await resume.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: lessons[1].title, exact: true })).toBeVisible();
});

test('the homepage and library share the exact format strip and mobile navigation stays usable', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const snapshotStrip = (element: HTMLElement) => Array.from(element.children).map(child => ({
    text: child.textContent?.replace(/\s+/g, ' ').trim(),
    className: child.className,
    tooltip: child.getAttribute('title'),
    icon: child.querySelector('span')?.textContent?.trim(),
    iconClass: child.querySelector('span')?.className,
  }));
  await page.goto('/');
  const homepageStrip = await page.getByRole('list', { name: 'Định dạng hỗ trợ' }).evaluate(snapshotStrip);
  await page.goto('/reading');
  const formats = page.getByRole('list', { name: 'Định dạng hỗ trợ' });
  expect(await formats.evaluate(snapshotStrip)).toEqual(homepageStrip);
  await expect(formats.getByRole('listitem').filter({ hasText: 'Văn bản dán' })).toBeVisible();
  await expect(formats.getByTitle('Tệp chỉ dùng để trích xuất chữ, không được lưu lại')).toBeVisible();
  await page.setViewportSize({ width: 720, height: 900 });
  expect(await page.getByRole('main').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await page.setViewportSize({ width: 360, height: 800 });
  const colors: string[] = [];
  for (const theme of ['white', 'cream', 'mint', 'blue', 'dark', 'navy']) {
    await page.evaluate(value => { document.documentElement.dataset.theme = value; document.documentElement.classList.toggle('dark', value === 'dark' || value === 'navy'); }, theme);
    colors.push(await page.getByRole('region', { name: 'Thư viện bài đọc', exact: true }).evaluate(element => getComputedStyle(element).color));
    expect(await page.getByRole('main').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  expect(new Set(colors).size).toBe(6);
  await page.getByRole('heading', { level: 1 }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('library-mobile-dark.png'), fullPage: true, animations: 'disabled' });
  const trigger = page.getByRole('button', { name: 'Mở rộng thanh bên', exact: true });
  await trigger.click();
  const drawer = page.getByRole('dialog', { name: 'Danh sách bài học' });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole('tree')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await formats.scrollIntoViewIfNeeded();
  expect(await formats.evaluate(snapshotStrip)).toEqual(homepageStrip);
  await page.screenshot({ path: info.outputPath('library-input-mobile-dark.png'), fullPage: true, animations: 'disabled' });
});

test('upload cancellation, extraction errors and retry preserve the current text and document flow', async ({ page }) => {
  let mode: 'pending' | 'error' | 'success' = 'pending';
  let uploads = 0;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const content = 'Đây là nội dung được trích xuất từ tệp thử.';
  await page.route('**/api/v1/documents/extract-text', async route => {
    uploads += 1;
    const current = mode;
    if (current === 'pending') {
      await pending;
      try { await route.fulfill({ json: { text: content, source: 'pdf', pageCount: 1, charCount: content.length, ocrUsed: false } }); }
      catch { /* The user has cancelled this request. */ }
    } else if (current === 'error') await route.fulfill({ status: 503, json: { detail: 'Extraction unavailable' } });
    else await route.fulfill({ json: { text: content, source: 'pdf', pageCount: 1, charCount: content.length, ocrUsed: false } });
  });
  await page.goto('/reading');
  const input = page.getByRole('textbox', { name: 'Văn bản cần đọc', exact: true });
  await page.getByRole('button', { name: 'Mở khung nhập văn bản', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Đọc ngay', exact: true })).toBeDisabled();
  await input.fill('Văn bản đang soạn của tôi.');
  const file = { name: 'bai-doc.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-test') };
  const upload = page.getByLabel('Chọn tệp Word DOCX, PDF hoặc ảnh', { exact: true });
  await upload.setInputFiles(file);
  await expect.poll(() => uploads).toBe(1);
  await expect(input).toBeDisabled();
  await page.getByRole('button', { name: 'Hủy xử lý tệp', exact: true }).click();
  release();
  await expect(input).toBeEnabled();
  await expect(input).toHaveValue('Văn bản đang soạn của tôi.');
  await expect(page).toHaveURL(/\/reading$/);
  await expect(page.getByRole('link', { name: 'Đọc tiếp', exact: true })).toHaveCount(0);
  mode = 'error';
  await upload.setInputFiles(file);
  await expect(page.getByRole('alert')).toContainText('Máy chủ chưa bật được chức năng nhận dạng chữ.');
  await expect(input).toHaveValue('Văn bản đang soạn của tôi.');
  await expect(input).toBeEnabled();
  mode = 'success';
  await upload.setInputFiles(file);
  await expect(page).toHaveURL(/\/reading\/document$/);
  await expect(page.getByLabel('Nội dung tài liệu', { exact: true })).toContainText(content);
  await page.goto('/reading');
  await expect(page.getByRole('link', { name: 'Đọc tiếp', exact: true })).toBeVisible();
});
