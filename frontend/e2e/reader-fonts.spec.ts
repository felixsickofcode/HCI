import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

// Optional: exercise the actual production bundle without a running dev server.
// External fonts/services are blocked in this mode; bundled fonts still load.
test.beforeEach(async ({ page, baseURL }) => {
  const distribution = process.env.READER_FONT_DIST;
  if (!distribution) return;
  const root = path.resolve(distribution);
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(baseURL!).origin) {
      await route.abort();
      return;
    }
    const requested = path.resolve(root, '.' + decodeURIComponent(url.pathname));
    const file = requested.startsWith(root + path.sep) && existsSync(requested)
      ? requested
      : path.join(root, 'index.html');
    await route.fulfill({ path: file });
  });
});

async function openReading(page: Page, text: string) {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill(text);
  await page.locator('button[aria-label="Đọc ngay"]').click();
  await expect(page).toHaveURL(/\/reading\/document$/);
}

async function expectFont(target: Locator, font: string) {
  await expect.poll(() => target.evaluate((element) => getComputedStyle(element).fontFamily)).toContain(font);
}

test('chosen font reaches inferred headings, prose, lists, quotes and document title', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await openReading(page, [
    'Xin chào mọi người',
    'Đây là đoạn văn thông thường để kiểm tra thay đổi phông chữ trong trang đọc.',
    '- Mục danh sách cũng cần theo phông chữ đã chọn.',
    '> Câu trích dẫn cũng cần theo phông chữ đã chọn.',
  ].join('\n\n'));
  const main = page.getByLabel('Nội dung tài liệu', { exact: true });
  // Select by visible text: word buttons contribute their own accessible labels.
  const inferredHeading = main.getByRole('heading', { level: 2 }).filter({ hasText: 'Xin chào mọi người' });
  const paragraph = main.locator('p').filter({ hasText: 'Đây là đoạn văn thông thường' });
  const title = main.getByRole('heading', { level: 1, name: 'Văn bản đã dán' });
  const contentsToggle = main.getByRole('button', { name: /Mục lục/ });
  await contentsToggle.click();
  const contents = main.getByRole('navigation', { name: 'Mục lục tài liệu' });
  await page.getByRole('toolbar', { name: 'Công cụ đọc' }).getByRole('button', { name: 'Giao diện', exact: true }).click();
  const panel = page.locator('#reader-display-settings');
  const metrics: { font: string; width: number }[] = [];
  for (const font of ['Arial', 'Verdana', 'Lexend', 'OpenDyslexic', 'Merriweather']) {
    await panel.getByRole('button', { name: new RegExp(font) }).click();
    if (['Lexend', 'OpenDyslexic', 'Merriweather'].includes(font)) {
      const loaded = await page.evaluate(async (family) => {
        const faces = await document.fonts.load(`400 20px "${family}"`);
        return faces.some((face) => face.status === 'loaded');
      }, font);
      expect(loaded, `${font} must really load rather than silently fall back`).toBe(true);
    }
    await page.screenshot({ path: testInfo.outputPath(`reader-${font}.png`) });
    // This heading is the exact short-text case reported by the user.
    await expectFont(inferredHeading, font);
    await expectFont(paragraph, font);
    await expectFont(title, font);
    await expectFont(main.getByRole('listitem'), font);
    await expectFont(main.locator('blockquote'), font);
    await expectFont(main.getByText('Văn bản dán', { exact: true }), font);
    await expectFont(main.getByText(/Khoảng \d+ phút đọc/), font);
    await expectFont(contentsToggle, font);
    await expectFont(contents.getByRole('button', { name: 'Xin chào mọi người', exact: true }), font);
    await expectFont(main.getByRole('button', { name: /Đọc văn bản khác/ }), font);
    await expectFont(contentsToggle.locator('.material-symbols-outlined').first(), 'Material Symbols Outlined');
    await expectFont(page.getByRole('link', { name: 'Trang chủ', exact: true }), 'Inter');
    const width = await inferredHeading.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getBoundingClientRect().width;
    });
    metrics.push({ font, width });
  }
  expect(new Set(metrics.map((metric) => Math.round(metric.width))).size).toBeGreaterThan(1);
  await testInfo.attach('rendered-font-widths', { body: JSON.stringify(metrics, null, 2), contentType: 'application/json' });
});

test('focused summary respects the chosen font after switching views', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('token', 'reader-font-test-token'));
  await page.route('**/api/v1/auth/me', (route) => route.fulfill({ json: {
    id: 1, email: 'reader@example.com', fullName: 'Reader', isActive: true, createdAt: '2026-12-02T00:00:00Z',
  } }));
  await page.route('**/api/v1/me/display-settings', (route) => route.fulfill({ status: 404, json: { detail: 'Not saved yet' } }));
  await page.route('**/api/v1/assist/summarize', (route) => {
    const body = route.request().postDataJSON();
    const contentVersion = createHash('sha256').update(JSON.stringify(
      body.segments.map((segment: { id: string; text: string }) => [segment.id, segment.text]),
    )).digest('hex');
    return route.fulfill({ json: {
      documentId: body.documentId, contentVersion, method: body.method,
      items: [{ id: 'summary-1', text: 'Mỗi người có một nhịp đọc phù hợp với mình.', sources: [body.segments[0].id] }],
    } });
  });
  await openReading(page, 'Mỗi người có một nhịp đọc phù hợp với mình. '.repeat(12));
  const tools = page.getByRole('toolbar', { name: 'Công cụ đọc' });
  await tools.getByRole('button', { name: 'Giao diện', exact: true }).click();
  await page.locator('#reader-display-settings').getByRole('button', { name: /OpenDyslexic/ }).click();
  await tools.getByRole('button', { name: 'Tóm tắt', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo tóm tắt', exact: true }).click();
  await page.getByRole('button', { name: /Mở bản tóm tắt tập trung/ }).click();
  const main = page.getByLabel('Nội dung tài liệu', { exact: true });
  await expectFont(main.locator('[data-segment-id="summary-summary-1"] p'), 'OpenDyslexic');
  await expectFont(main.getByRole('heading', { level: 1, name: 'Văn bản đã dán' }), 'OpenDyslexic');
  await expectFont(main.getByText('Đọc ý chính', { exact: true }), 'OpenDyslexic');
  await expectFont(main.getByText(/1 ý chính ·/), 'OpenDyslexic');
  await expectFont(main.getByRole('button', { name: /Quay lại tài liệu/ }), 'OpenDyslexic');
  await main.getByRole('button', { name: 'Tùy chọn ý tóm tắt', exact: true }).click();
  await expectFont(main.getByRole('menuitem', { name: /Sao chép ý/ }), 'OpenDyslexic');
});
