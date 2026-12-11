import { expect, test } from '@playwright/test';

test('sidebar, keyboard settings and current word on a 1024px laptop', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');
  const passage = Array.from({ length: 32 }, (_, i) => `Đoạn ${i + 1}. ${'Buổi sáng em đọc sách ở nhà. '.repeat(5)}`).join('\n\n');
  await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill(passage);
  await page.locator('button[aria-label="Đọc ngay"]').click();

  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await expect(nav.getByRole('link', { name: 'Hỗ trợ đọc', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(nav).toHaveAttribute('data-collapsed', 'false');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const open = page.getByRole('button', { name: 'Giao diện', exact: true });
  const panel = page.getByRole('complementary', { name: 'Giao diện' });
  const main = page.getByLabel('Nội dung tài liệu', { exact: true });
  await expect(open).toHaveAttribute('aria-pressed', 'false');

  // Remember a real word halfway through a long document. Its visual offset
  // must survive changes to column width and font size with the ruler off.
  const word = main.locator('[data-segment-id]').nth(14).locator('[data-token-start]').nth(6);
  await word.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await word.focus();
  const top = await word.evaluate(el => el.getBoundingClientRect().top);
  await open.focus();
  await page.keyboard.press('Enter');
  await expect(panel.getByRole('button', { name: 'Đóng bảng' })).toBeFocused();
  await expect.poll(() => nav.evaluate(el => el.getBoundingClientRect().width)).toBe(64);
  await expect(nav.getByRole('link', { name: 'LexiEase — Trang chủ', exact: true })).toBeVisible();
  await expect.poll(() => panel.evaluate(el => el.getBoundingClientRect().width)).toBe(360);
  await expect.poll(() => word.evaluate((el, y) => Math.abs(el.getBoundingClientRect().top - y), top)).toBeLessThan(3);
  await expect.poll(() => main.locator('.reading-body').first().evaluate(el => el.clientWidth)).toBeGreaterThan(400);
  const size = panel.getByRole('slider', { name: 'Cỡ chữ' });
  await size.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(size).toHaveAttribute('aria-valuetext', '21 pixel');
  await expect.poll(() => word.evaluate((el, y) => Math.abs(el.getBoundingClientRect().top - y), top)).toBeLessThan(3);

  await panel.getByRole('button', { name: 'Đặt lại mặc định' }).click();
  await expect(panel).toBeVisible();
  await word.click();
  await expect(page.getByRole('dialog', { name: /Giải nghĩa/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(word).toBeFocused();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await expect(panel).toBeHidden();
  await expect(nav).toHaveAttribute('data-collapsed', 'true');
  await expect.poll(() => word.evaluate((el, y) => Math.abs(el.getBoundingClientRect().top - y), top)).toBeLessThan(3);
  await nav.getByRole('button', { name: 'Mở rộng thanh bên' }).click();
  await expect.poll(() => nav.evaluate(el => el.getBoundingClientRect().width)).toBe(288);
  await expect.poll(() => word.evaluate((el, y) => Math.abs(el.getBoundingClientRect().top - y), top)).toBeLessThan(3);
  await open.click();
  await expect.poll(() => panel.evaluate(el => el.getBoundingClientRect().width)).toBe(360);
  await nav.getByRole('button', { name: 'Mở rộng thanh bên' }).click();
  await expect(panel).toBeHidden();
  await expect.poll(() => nav.evaluate(el => el.getBoundingClientRect().width)).toBe(288);
  await expect.poll(() => word.evaluate((el, y) => Math.abs(el.getBoundingClientRect().top - y), top)).toBeLessThan(3);
});

for (const width of [1366, 390]) {
  test(`tool panels leave the left sidebar collapsed until explicitly expanded at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill('Em đọc sách. Em học thêm nhiều từ mới.');
    await page.getByRole('button', { name: /Đọc ngay/ }).click();
    const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
    const tools = page.getByRole('toolbar', { name: 'Công cụ đọc' });
    const panel = page.locator('#reader-display-settings');

    for (const label of ['Giao diện', 'Hỗ trợ đọc', 'Tóm tắt']) {
      await expect(nav).toHaveAttribute('data-collapsed', width < 1024 ? 'true' : 'false');
      await tools.getByRole('button', { name: label, exact: true }).click();
      await expect(nav).toHaveAttribute('data-collapsed', 'true');
      await expect.poll(() => nav.evaluate(el => el.getBoundingClientRect().width)).toBe(64);
      await expect(nav.getByRole('link', { name: 'LexiEase — Trang chủ', exact: true })).toBeVisible();
      await expect(panel).toBeVisible();
      if (label === 'Giao diện') await page.screenshot({ path: testInfo.outputPath('reader-panel.png') });
      await panel.getByRole('button', { name: 'Đóng bảng' }).click();
      await expect(panel).toBeHidden();
      await expect(nav).toHaveAttribute('data-collapsed', 'true');
      await expect.poll(() => page.evaluate(() => localStorage.getItem('reader-nav-collapsed'))).toBe('1');
      if (width >= 1024) await nav.getByRole('button', { name: 'Mở rộng thanh bên' }).click();
    }

    if (width >= 768) {
      await tools.getByRole('button', { name: 'Giao diện', exact: true }).click();
      await tools.getByRole('button', { name: 'Hỗ trợ đọc', exact: true }).click();
      await expect(nav).toHaveAttribute('data-collapsed', 'true');
      await nav.getByRole('button', { name: 'Mở rộng thanh bên' }).click();
      await expect(panel).toBeHidden();
      await expect(nav).toHaveAttribute('data-collapsed', 'false');
      await expect(nav.getByRole('button', { name: 'Thu gọn thanh bên' })).toBeFocused();

      await tools.getByRole('button', { name: 'Tóm tắt', exact: true }).click();
      await tools.getByRole('button', { name: 'Tóm tắt', exact: true }).click();
      await expect(panel).toBeHidden();
      await expect(nav).toHaveAttribute('data-collapsed', 'true');
    } else {
      await nav.getByRole('button', { name: 'Mở rộng thanh bên' }).click();
      await expect(nav).toHaveAttribute('data-collapsed', 'false');
      await nav.getByRole('button', { name: 'Thu gọn thanh bên' }).click();
      await tools.getByRole('button', { name: 'Giao diện', exact: true }).click();
      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      await expect(nav).toHaveAttribute('data-collapsed', 'true');
    }

    await nav.getByRole('link', { name: 'Từ khó', exact: true }).click();
    await expect(page).toHaveURL(/\/vocabulary$/);
    await expect(nav).toHaveAttribute('data-collapsed', 'true');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test('reading, vocabulary and phonics sidebars link between pages without showing lessons in the reader', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill('Buổi sáng em đọc sách ở nhà.');
  await page.getByRole('button', { name: /Đọc ngay/ }).click();
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  const moduleLinks = nav.locator('a[href="/reading"], a[href="/vocabulary"], a[href="/phonics"]');
  for (const currentPage of ['Hỗ trợ đọc', 'Từ khó']) {
    if (currentPage === 'Từ khó') await nav.getByRole('link', { name: currentPage, exact: true }).click();
    await expect(moduleLinks).toHaveCount(3);
    expect(await moduleLinks.evaluateAll(links => links.map(link => link.getAttribute('aria-label'))))
      .toEqual(['Hỗ trợ đọc', 'Từ khó', 'Học đa giác quan']);
    await expect(nav.getByRole('link', { name: currentPage, exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByRole('link', { name: 'LexiEase — Trang chủ', exact: true }).locator('.uppercase')).toHaveText(currentPage);
    await expect(nav.getByText(/Chương 1/)).toHaveCount(0);
    await expect(nav.getByRole('button', { name: 'Học đa giác quan' })).toHaveCount(0);
    await expect(nav.getByRole('button', { name: 'Thu gọn thanh bên' }).locator('span')).toHaveText('keyboard_double_arrow_left');
  }

  await nav.getByRole('link', { name: 'Học đa giác quan', exact: true }).click();
  await expect(page).toHaveURL(/\/phonics$/);
  await expect(page.getByRole('navigation', { name: 'Giáo trình' })).toBeVisible();
  const shortcuts = page.getByRole('navigation', { name: 'Chuyển trang' });
  await expect(shortcuts.getByRole('link', { name: 'Hỗ trợ đọc', exact: true })).toBeVisible();
  await expect(shortcuts.getByRole('link', { name: 'Từ khó', exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('phonics-sidebar.png') });
  await page.getByRole('button', { name: 'Thu gọn thanh bên' }).click();
  await expect(shortcuts.getByRole('link', { name: 'Hỗ trợ đọc', exact: true })).toBeVisible();
  await expect(shortcuts.getByRole('link', { name: 'Từ khó', exact: true })).toBeVisible();
  await shortcuts.getByRole('link', { name: 'Từ khó', exact: true }).click();
  await expect(page).toHaveURL(/\/vocabulary$/);
  await nav.getByRole('link', { name: 'Học đa giác quan', exact: true }).click();
  await shortcuts.getByRole('link', { name: 'Hỗ trợ đọc', exact: true }).click();
  await expect(page).toHaveURL(/\/reading$/);
  await expect(page.getByRole('heading', { name: 'Bài đọc có sẵn' })).toBeVisible();
  await page.getByRole('link', { name: 'Đọc tiếp', exact: true }).click();
  await expect(page.getByLabel('Nội dung tài liệu', { exact: true })).toContainText('Buổi sáng em đọc sách ở nhà.');
});

test('main sidebar opens vocabulary and returns to the current document', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill('Đoạn 1. Buổi sáng em đọc sách ở nhà.');
  await page.getByRole('button', { name: /Đọc ngay/ }).click();
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  const main = page.getByLabel('Nội dung tài liệu', { exact: true });

  await nav.getByRole('link', { name: 'Từ khó' }).press('Enter');
  await expect(page).toHaveURL(/\/vocabulary$/);
  await expect(page.getByRole('heading', { name: 'Từ khó' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Giao diện', exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'Tiếp tục đọc' }).click();
  await expect(page).toHaveURL(/\/reading\/document$/);
  await expect(main.locator('[data-segment-id]').first()).toContainText('Đoạn 1.');
  await page.getByRole('link', { name: 'Trang chủ', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Văn bản cần đọc' })).toBeVisible();
});

for (const source of ['image', 'pdf'] as const) {
  test(`original and reading views remain available for ${source}`, async ({ page }) => {
    const line = 'Một đoạn văn từ tài liệu.';
    await page.route('**/documents/extract-text', route => route.fulfill({
      json: { text: line, source, pageCount: 1, charCount: line.length, ocrUsed: false },
    }));
    await page.goto('/');
    const name = source === 'image' ? 'tai-lieu.png' : 'tai-lieu.pdf';
    await page.locator('input[type=file]').setInputFiles({
      name,
      mimeType: source === 'image' ? 'image/png' : 'application/pdf',
      buffer: source === 'image'
        ? Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXxkAAAAASUVORK5CYII=', 'base64')
        : Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF'),
    });
    const modes = page.getByRole('group', { name: 'Chế độ xem tài liệu' });
    await modes.getByRole('button', { name: 'Bản gốc' }).click();
    if (source === 'image') await expect(page.getByRole('img', { name: 'Bản gốc của ' + name })).toBeVisible();
    else await expect(page.getByTitle('Bản gốc PDF: ' + name)).toBeVisible();
    await modes.getByRole('button', { name: 'Trang đọc' }).click();
    await expect(page.locator('[data-segment-id]').first()).toContainText(line);
    await modes.getByRole('button', { name: 'Bản gốc' }).click();
    await expect(page.getByRole('link', { name: 'Mở bản gốc ở tab mới' })).toBeVisible();
  });
}
