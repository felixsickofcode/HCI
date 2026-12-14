import { existsSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

test.beforeEach(async ({ page, baseURL }) => {
  if (!process.env.APP_DIST) return;
  const root = path.resolve(process.env.APP_DIST);
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(baseURL!).origin) return route.abort();
    const requested = path.resolve(root, '.' + decodeURIComponent(url.pathname));
    await route.fulfill({ path: requested.startsWith(root + path.sep) && existsSync(requested) ? requested : path.join(root, 'index.html') });
  });
});

const passage = '🌱 Em học sinh học, rồi ôn sinh học mỗi ngày.';
const source = [
  ...Array.from({ length: 10 }, (_, i) => `Đoạn mở đầu ${i + 1} giúp kiểm tra cách chọn từ ở những vị trí khác nhau trong bài.`),
  passage,
  ...Array.from({ length: 8 }, (_, i) => `Đoạn cuối ${i + 1} vẫn giữ nguyên văn bản khi popup được mở hoặc khi đánh dấu từ.`),
].join('\n\n');

async function openReader(page: Page) {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill(source);
  await page.locator('button[aria-label="Đọc ngay"]').click();
  await expect(page).toHaveURL(/\/reading\/document$/);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  return page.locator('[data-block-type="paragraph"]').filter({ hasText: passage });
}

async function settleScroll(page: Page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)))));
}

async function placeWord(page: Page, paragraph: Locator, side: 'top' | 'bottom') {
  await paragraph.evaluate((element, position) => {
    const token = element.querySelector<HTMLElement>(`[data-token-start="${element.dataset.segmentText!.lastIndexOf('sinh học')}"]`)!;
    const reader = element.closest<HTMLElement>('.doc')!;
    const area = reader.getBoundingClientRect();
    const rect = token.getBoundingClientRect();
    // Leave room for the floating audio player so clicking does not recenter the token.
    reader.scrollTop += position === 'bottom' ? rect.bottom - (area.bottom - 120) : rect.top - (area.top + 28);
  }, side);
  await settleScroll(page);
}

async function expectContained(page: Page, popup: Locator) {
  const bounds = await page.getByLabel('Nội dung tài liệu', { exact: true }).boundingBox();
  const box = await popup.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(bounds!.x + 11);
  expect(box!.y).toBeGreaterThanOrEqual(bounds!.y + 11);
  expect(box!.x + box!.width).toBeLessThanOrEqual(bounds!.x + bounds!.width - 11);
  expect(box!.y + box!.height).toBeLessThanOrEqual(bounds!.y + bounds!.height - 11);
}

test('guest highlights one occurrence, keeps it across reader navigation, and removes it', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  const paragraph = await openReader(page);
  await placeWord(page, paragraph, 'bottom');
  const word = paragraph.locator(`[data-token-start="${passage.lastIndexOf('sinh học')}"]`);
  await word.click();
  const popup = page.getByRole('dialog', { name: 'Giải nghĩa sinh', exact: true });
  await popup.getByRole('button', { name: 'Đánh dấu', exact: true }).click();
  await expect(popup.getByRole('button', { name: 'Bỏ đánh dấu' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('.reader-saved-highlight')).toHaveCount(1);
  await expect(word.locator('.reader-saved-highlight')).toHaveText('sinh');
  await expect(paragraph).toHaveText(passage);
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await nav.getByRole('link', { name: 'Từ khó', exact: true }).click();
  await nav.getByRole('link', { name: 'Hỗ trợ đọc', exact: true }).click();
  await page.getByRole('link', { name: 'Đọc tiếp', exact: true }).click();
  await expect(page.locator('.reader-saved-highlight')).toHaveText('sinh');
  await placeWord(page, paragraph, 'bottom');
  await word.click();
  await popup.getByRole('button', { name: 'Bỏ đánh dấu' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.reader-saved-highlight')).toHaveCount(0);
});

test('a selected phrase after emoji survives the following click and preserves exact text', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  const paragraph = await openReader(page);
  await placeWord(page, paragraph, 'top');
  await paragraph.evaluate(element => {
    const text = element.dataset.segmentText!;
    const start = text.lastIndexOf('sinh học');
    const end = start + 8;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let offset = 0;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const length = node.textContent!.length;
      if (offset <= start && offset + length > start) range.setStart(node, start - offset);
      if (offset < end && offset + length >= end) { range.setEnd(node, end - offset); break; }
      offset += length;
    }
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
    element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  });
  const popup = page.getByRole('dialog', { name: 'Giải nghĩa sinh học', exact: true });
  await expect(popup).toBeVisible();
  // Focus and marking may collapse native selection before the mouse click fires.
  await paragraph.evaluate(element => {
    window.getSelection()!.removeAllRanges();
    const last = element.querySelector(`[data-token-start="${element.dataset.segmentText!.lastIndexOf('sinh học') + 5}"]`)!;
    last.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await expect(popup).toBeVisible();
  await popup.getByRole('button', { name: 'Đánh dấu', exact: true }).click();
  await page.keyboard.press('Escape');
  expect(await paragraph.locator('.reader-saved-highlight').allTextContents()).toEqual(['sinh', ' ', 'học']);
  await expect(paragraph).toHaveText(passage);
});

for (const position of ['top', 'bottom'] as const) {
  test(`popup stays readable with a long async result near the ${position}`, async ({ page }, testInfo) => {
    await page.setViewportSize(position === 'bottom' ? { width: 1180, height: 650 } : { width: 1366, height: 900 });
    await page.addInitScript(() => {
      localStorage.setItem('token', 'popup-test-token');
      localStorage.setItem('reader-nav-collapsed', '1');
      localStorage.setItem('display-settings', JSON.stringify({ fontFamily: 'lexend', fontSize: 30, theme: 'navy' }));
    });
    await page.route('**/api/v1/auth/me', route => route.fulfill({ json: { id: 1, email: 'reader@example.com', fullName: 'Reader', isActive: true, createdAt: '2026-12-02T00:00:00Z' } }));
    await page.route('**/api/v1/me/display-settings', route => route.fulfill({ status: 404, json: { detail: 'Not saved' } }));
    await page.route('**/api/v1/me/vocabulary**', route => {
      const request = route.request();
      return request.method() === 'POST'
        ? route.fulfill({ status: 201, json: { ...request.postDataJSON(), id: 1, createdAt: '2026-12-02T00:00:00Z' } })
        : route.fulfill({ json: { items: [], total: 0, libraryTotal: 0, skip: 0, limit: 20, lastRemoved: null } });
    });
    await page.route('**/api/v1/me/vocabulary/sources', route => route.fulfill({ json: [] }));
    let release = () => {};
    const ready = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/v1/assist/explain', async route => {
      const request = route.request().postDataJSON();
      await ready;
      await route.fulfill({ json: { documentId: request.documentId, contentVersion: request.contentVersion, segmentId: request.segmentId,
        start: request.start, end: request.end, term: request.selectedText, cached: false,
        meaning: 'Đây là phần giải nghĩa dài để kiểm tra khả năng cuộn trong popup. '.repeat(32),
        example: 'Ví dụ cuối cùng phải xem được trọn vẹn.',
      } });
    });
    const paragraph = await openReader(page);
    await placeWord(page, paragraph, position);
    await paragraph.locator(`[data-token-start="${passage.lastIndexOf('sinh học')}"]`).click();
    const popup = page.getByRole('dialog', { name: 'Giải nghĩa sinh', exact: true });
    // Large text on a short viewport may use the supported overlay fallback.
    await expect(popup).toHaveAttribute('data-placement', position === 'bottom' ? /^(top|overlay)$/ : 'bottom');
    await expectContained(page, popup);
    const originalScroll = await page.getByLabel('Nội dung tài liệu', { exact: true }).evaluate(el => el.scrollTop);
    await expect(popup).toHaveCSS('width', '390px');
    await popup.getByRole('button', { name: 'Đánh dấu', exact: true }).click();
    await popup.getByRole('button', { name: 'Giải nghĩa', exact: true }).click();
    await popup.getByRole('button', { name: 'Bỏ đánh dấu' }).focus();
    release();
    await expect(popup.getByText('Ví dụ cuối cùng phải xem được trọn vẹn.', { exact: true })).toHaveCount(1);
    await expect(popup.getByRole('button', { name: 'Bỏ đánh dấu' })).toBeFocused();
    await expectContained(page, popup);
    const content = popup.getByRole('region', { name: 'Nội dung giải nghĩa' });
    expect(await content.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    await expect(popup.getByText('Cuộn để xem thêm ↓')).toBeVisible();
    await expect(popup.getByRole('button', { name: 'Đóng giải nghĩa' })).toBeInViewport({ ratio: 1 });
    await popup.getByRole('button', { name: 'Lưu vào Từ khó', exact: true }).click();
    await expect(popup.getByText('Đã lưu từ và nghĩa', { exact: true })).toBeVisible();
    await expect(popup.getByRole('button', { name: 'Đã lưu vào Từ khó', exact: true })).toBeInViewport({ ratio: 1 });
    await content.hover();
    await page.mouse.wheel(0, 20000);
    await expect.poll(() => content.evaluate(el => el.scrollTop + el.clientHeight >= el.scrollHeight - 2)).toBe(true);
    await expect(popup.getByText('Xem câu gốc', { exact: true })).toBeInViewport({ ratio: 1 });
    await popup.getByText('Xem câu gốc', { exact: true }).click();
    await content.hover();
    await page.mouse.wheel(0, 20000);
    await expect.poll(() => content.evaluate(el => el.scrollTop + el.clientHeight >= el.scrollHeight - 2)).toBe(true);
    await expect(popup.locator('details mark')).toHaveText('sinh');
    await expect(popup.locator('details p')).toBeInViewport({ ratio: 1 });
    await expect(popup.getByText('Cuộn để xem thêm ↓')).toBeHidden();
    expect(await page.getByLabel('Nội dung tài liệu', { exact: true }).evaluate(el => el.scrollTop)).toBe(originalScroll);
    await expectContained(page, popup);
    if (position === 'bottom') {
      await page.setViewportSize({ width: 1160, height: 610 });
      await settleScroll(page);
      await expect(popup).toBeVisible();
      await expectContained(page, popup);
      await expect(popup.getByRole('button', { name: 'Đóng giải nghĩa' })).toBeInViewport({ ratio: 1 });
      await expect(popup.getByRole('button', { name: 'Đã lưu vào Từ khó', exact: true })).toBeInViewport({ ratio: 1 });
    }
    await page.screenshot({ path: testInfo.outputPath('popup-long-content.png') });
  });
}
