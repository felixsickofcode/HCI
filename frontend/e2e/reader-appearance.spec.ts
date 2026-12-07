import { existsSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Locator } from '@playwright/test';

const colors = ['Trắng', 'Kem ấm', 'Bạc hà', 'Xanh êm', 'Tối', 'Đen'];
const fonts = ['Inter', 'Lexend', 'Verdana', 'Arial', 'Merriweather', 'OpenDyslexic'];

test.use({
  reducedMotion: 'reduce',
  launchOptions: {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    ignoreDefaultArgs: ['--hide-scrollbars'],
    args: ['--disable-features=OverlayScrollbar'],
  },
});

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

async function measurePanel(panel: Locator) {
  const fontChoices = panel.getByRole('region', { name: 'Phông chữ' }).getByRole('button');
  await expect(fontChoices).toHaveCount(6);
  await expect(panel.getByRole('region', { name: 'Màu nền' }).getByRole('button')).toHaveCount(6);

  const names = await Promise.all(fonts.map(async name => {
    const choice = panel.getByRole('button', { name, exact: true });
    return choice.evaluate(element => {
      const label = element.querySelector('span:last-child')!;
      const labelRect = label.getBoundingClientRect();
      const buttonRect = element.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(label);
      return {
        y: Math.round(buttonRect.y),
        oneLine: range.getClientRects().length === 1,
        withinButton: labelRect.left >= buttonRect.left && labelRect.right <= buttonRect.right,
        textSize: getComputedStyle(label).fontSize,
      };
    });
  }));
  for (const name of names) {
    expect(name.oneLine && name.withinButton).toBe(true);
    expect(parseFloat(name.textSize)).toBeGreaterThanOrEqual(14);
  }

  const dock = panel.getByRole('region', { name: 'Màu nền' });
  const scroller = await dock.evaluate(element => {
    const container = element.closest('.overflow-y-auto')!;
    return {
      width: container.clientWidth,
      scrollWidth: container.scrollWidth,
      scrollHeight: container.scrollHeight,
      height: container.clientHeight,
      gutter: (container as HTMLElement).offsetWidth - container.clientWidth,
    };
  });
  expect(scroller.scrollHeight).toBeGreaterThan(scroller.height);
  expect(scroller.scrollWidth).toBe(scroller.width);

  const button = dock.getByRole('button', { name: colors[0], exact: true });
  await panel.getByRole('button', { name: 'Đóng bảng' }).press('Tab');
  await expect(button).toBeFocused();
  const tooltip = button.getByText(colors[0], { exact: true });
  await expect(tooltip).toHaveCSS('opacity', '1');
  const tooltipHeadroom = await tooltip.evaluate(element => {
    const tooltipRect = element.getBoundingClientRect();
    const containerRect = element.closest('.overflow-y-auto')!.getBoundingClientRect();
    return tooltipRect.top - containerRect.top;
  });
  expect(tooltipHeadroom).toBeGreaterThanOrEqual(0);
  const black = dock.getByRole('button', { name: 'Đen', exact: true });
  await black.focus();
  const blackTooltip = black.getByText('Đen', { exact: true });
  await expect(blackTooltip).toHaveCSS('opacity', '1');
  const blackFits = await blackTooltip.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const container = element.closest('.overflow-y-auto')!.getBoundingClientRect();
    return rect.left >= container.left && rect.right <= container.right && rect.top >= container.top;
  });
  expect(blackFits).toBe(true);
  const colorRows = await dock.getByRole('button').evaluateAll(elements => new Set(elements.map(element => Math.round(element.getBoundingClientRect().y))).size);
  return { rowCount: new Set(names.map(name => name.y)).size, colorRows, tooltipHeadroom, scroller };
}

for (const width of [1024, 360]) {
  test(`fits the appearance panel and opens a new document at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 620 });
    await page.addInitScript(() => {
      localStorage.setItem('display-settings', JSON.stringify({ theme: 'navy', fontFamily: 'atkinson' }));
    });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'navy');
    await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill('Đây là tài liệu đang đọc.');
    await page.locator('button[aria-label="Đọc ngay"]').click();
    const toolbar = page.getByRole('toolbar', { name: 'Công cụ đọc' });
    await toolbar.getByRole('button', { name: 'Giao diện', exact: true }).click();
    const panel = page.locator('#reader-display-settings');
    const panelWidth = Math.round((await panel.boundingBox())!.width);
    expect(panelWidth).toBe(width === 1024 ? 360 : 331);
    await expect(panel.getByRole('button', { name: 'Inter', exact: true })).toHaveAttribute('aria-pressed', 'true');
    const reading = await measurePanel(panel);
    expect(reading.rowCount).toBe(width === 1024 ? 2 : 3);
    if (width === 1024) expect(reading.colorRows).toBe(1);
    await expect(page.locator('.reader-shell')).toHaveCSS('background-color', 'rgb(8, 9, 10)');
    await page.screenshot({ path: testInfo.outputPath('reader-appearance-dark.png'), animations: 'disabled' });
    await panel.getByRole('button', { name: 'Trắng', exact: true }).press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'white');
    await page.screenshot({ path: testInfo.outputPath('reader-appearance-light.png'), animations: 'disabled' });

    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    const openDocument = toolbar.getByRole('button', { name: 'Đọc văn bản khác' });
    await page.getByRole('button', { name: 'Chọn Đây để giải nghĩa' }).press('Enter');
    await expect(page.getByRole('dialog', { name: /Giải nghĩa/ })).toBeVisible();
    await openDocument.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Đọc văn bản khác' });
    const input = dialog.getByRole('textbox', { name: 'Văn bản cần đọc' });
    await expect(input).toBeFocused();
    await page.screenshot({ path: testInfo.outputPath('reader-new-document.png'), animations: 'disabled' });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(openDocument).toBeFocused();
    await expect(page.getByLabel('Nội dung tài liệu')).toContainText('Đây là tài liệu đang đọc.');

    await openDocument.press('Enter');
    await input.fill('Đây là tài liệu mới.');
    await dialog.getByRole('button', { name: 'Đọc ngay' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByLabel('Nội dung tài liệu')).toBeFocused();
    await expect(page.getByLabel('Nội dung tài liệu')).toContainText('Đây là tài liệu mới.');

    await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Từ khó', exact: true }).click();
    await page.getByRole('button', { name: 'Giao diện', exact: true }).click();
    const vocabulary = page.locator('#vocabulary-display-settings');
    expect(Math.round((await vocabulary.boundingBox())!.width)).toBe(panelWidth);
    const vocabularyLayout = await measurePanel(vocabulary);
    expect(vocabularyLayout.rowCount).toBe(reading.rowCount);
    await testInfo.attach('appearance-layout', {
      body: JSON.stringify({ viewport: width, panelWidth, reading, vocabulary: vocabularyLayout }, null, 2),
      contentType: 'application/json',
    });
  });
}

test('preserves the black theme before React loads', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('display-settings', JSON.stringify({ theme: 'navy' })));
  await page.route('**/*', route => route.request().resourceType() === 'script' ? route.abort() : route.fallback());
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'navy');
  await expect(page.locator('html')).toHaveClass('dark');
});

test('opens a new document while viewing the original file', async ({ page }) => {
  await page.route('**/documents/extract-text', route => route.fulfill({
    json: { text: 'Nội dung từ tệp PDF.', source: 'pdf', pageCount: 1, ocrUsed: false },
  }));
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'ban-goc.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF'),
  });
  await page.getByRole('button', { name: 'Bản gốc' }).click();
  const tool = page.getByRole('toolbar').getByRole('button', { name: 'Đọc văn bản khác' });
  await tool.click();
  const dialog = page.getByRole('dialog', { name: 'Đọc văn bản khác' });
  await expect(dialog.getByRole('textbox')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(tool).toBeFocused();
  await expect(page.getByRole('button', { name: 'Bản gốc' })).toHaveAttribute('aria-pressed', 'true');
});
