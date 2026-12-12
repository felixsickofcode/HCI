import { expect, test, type Locator } from '@playwright/test';
import { existsSync } from 'node:fs';
import path from 'node:path';

// Optional production-bundle check without a dev server or external services.
test.beforeEach(async ({ page, baseURL }) => {
  if (!process.env.APP_DIST) return;
  const root = path.resolve(process.env.APP_DIST);
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(baseURL!).origin) return route.abort();
    const requested = path.resolve(root, '.' + decodeURIComponent(url.pathname));
    const file = requested.startsWith(root + path.sep) && existsSync(requested)
      ? requested : path.join(root, 'index.html');
    await route.fulfill({ path: file });
  });
});

async function setSlider(slider: Locator, value: number) {
  await slider.evaluate((element, next) => {
    const input = element as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, String(next));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

for (const viewport of [{ width: 1366, height: 900 }, { width: 390, height: 844 }]) {
  test('vocabulary notes, undo and main navigation at ' + viewport.width + 'px', async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      if (sessionStorage.getItem('vocabulary-e2e-seeded')) return;
      sessionStorage.setItem('vocabulary-e2e-seeded', '1');
      localStorage.clear();
      localStorage.setItem('lexiease:vocabulary:guest:v1', JSON.stringify({
        version: 1,
        entries: [{ id: 'word-1', term: 'sinh học', meaning: 'Khoa học về sự sống', contextText: 'Em học sinh học.', start: 7, end: 15, segmentId: 'paragraph-0', createdAt: '2026-11-13T00:00:00Z' }],
        lastRemoved: null,
      }));
    });
    await page.goto('/vocabulary');
    await expect(page.getByRole('heading', { name: 'sinh học', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Thêm ghi chú' }).click();
    await page.getByRole('textbox', { name: 'Ghi chú cho “sinh học”' }).fill('Mẹo nhớ riêng');
    await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
    await expect(page.getByText('Mẹo nhớ riêng', { exact: true })).toBeVisible();
    await expect(page.getByText('Khoa học về sự sống', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Xóa từ sinh học' }).click();
    await page.getByRole('button', { name: 'Hoàn tác' }).click();
    await expect(page.getByRole('heading', { name: 'sinh học', exact: true })).toBeVisible();
    await expect(page.getByText('Mẹo nhớ riêng', { exact: true })).toBeVisible();

    const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
    await expect(nav.getByRole('link', { name: 'Từ khó' })).toHaveAttribute('aria-current', 'page');
    const appearanceTrigger = page.getByRole('button', { name: 'Giao diện', exact: true });
    await expect(appearanceTrigger).toBeVisible();
    const panel = page.locator('#vocabulary-display-settings');
    await expect(panel).not.toBeVisible();
    const main = page.locator('main[aria-label="Danh sách từ khó"]');
    await expect(main).toHaveCSS('font-family', /Inter/);
    await appearanceTrigger.click();
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Đóng bảng' })).toBeFocused();
    if (viewport.width < 768) {
      await expect(panel).toHaveAttribute('aria-modal', 'true');
      await expect(main.locator('..')).toHaveAttribute('inert', '');
      await page.keyboard.press('Shift+Tab');
      await expect(panel.getByRole('button', { name: 'Đặt lại mặc định' })).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(panel.getByRole('button', { name: 'Đóng bảng' })).toBeFocused();
    }
    await panel.getByRole('button', { name: 'Đen', exact: true }).click();
    await panel.getByRole('button', { name: /OpenDyslexic/ }).click();
    await setSlider(panel.getByRole('slider', { name: 'Cỡ chữ', exact: true }), 24);
    await setSlider(panel.getByRole('slider', { name: 'Giãn dòng', exact: true }), 2.3);
    await setSlider(panel.getByRole('slider', { name: 'Giãn chữ', exact: true }), 0.08);
    await setSlider(panel.getByRole('slider', { name: 'Giãn khoảng cách từ', exact: true }), 0.2);
    await setSlider(panel.getByRole('slider', { name: 'Độ rộng trang', exact: true }), 560);
    await expect(panel).toHaveCSS('background-color', 'rgb(17, 18, 19)');
    await expect.poll(() => nav.evaluate(el => el.getBoundingClientRect().width)).toBe(64);
    await page.screenshot({ path: testInfo.outputPath('vocabulary-appearance.png') });
    await page.keyboard.press('Escape');
    await expect(panel).not.toBeVisible();
    await expect(appearanceTrigger).toBeFocused();
    await expect(page.locator('.reader-shell')).toHaveCSS('background-color', 'rgb(8, 9, 10)');
    const word = page.getByRole('heading', { name: 'sinh học', exact: true });
    await expect(word).toHaveCSS('font-family', /OpenDyslexic/);
    await expect(word).toHaveCSS('font-size', '27.6px');
    const meaning = page.getByText('Khoa học về sự sống', { exact: true });
    await expect(meaning).toHaveCSS('font-size', '24px');
    await expect(meaning).toHaveCSS('line-height', '55.2px');
    await expect(meaning).toHaveCSS('letter-spacing', '1.92px');
    await expect(meaning).toHaveCSS('word-spacing', '4.8px');
    await expect(main.locator('blockquote').first()).toHaveCSS('font-size', '24px');
    await expect(page.getByText('Mẹo nhớ riêng', { exact: true })).toHaveCSS('font-family', /OpenDyslexic/);
    await expect.poll(() => main.locator(':scope > div').filter({ has: word }).evaluate(el => getComputedStyle(el).maxWidth)).toBe('560px');
    expect(await main.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await main.locator('.vocabulary-word-body').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(1);
    const wasCollapsed = await nav.getAttribute('data-collapsed') === 'true';
    const toggle = page.getByRole('button', { name: wasCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên' });
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(nav).toHaveAttribute('data-collapsed', String(!wasCollapsed));
    await expect.poll(() => nav.evaluate(el => el.getBoundingClientRect().width)).toBe(wasCollapsed ? 288 : 64);
    await expect(nav.getByRole('link', { name: /LexiEase/ })).toBeVisible();
    await page.getByRole('button', { name: wasCollapsed ? 'Thu gọn thanh bên' : 'Mở rộng thanh bên' }).press('Enter');
    await expect(nav).toHaveAttribute('data-collapsed', String(wasCollapsed));
    await expect.poll(() => nav.evaluate(el => el.getBoundingClientRect().width)).toBe(wasCollapsed ? 64 : 288);
    await expect(page.getByText('Mẹo nhớ riêng', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('vocabulary.png') });

    // Settings survive navigation back to the reader and a full refresh.
    await nav.getByRole('link', { name: /LexiEase/ }).click();
    await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill('Đây là đoạn văn để kiểm tra giao diện được giữ lại.');
    await page.getByRole('button', { name: 'Đọc ngay', exact: true }).and(page.getByTitle('Đọc ngay')).click();
    await expect(page.getByLabel('Nội dung tài liệu', { exact: true }).locator('p').filter({ hasText: 'Đây là đoạn văn' })).toHaveCSS('font-family', /OpenDyslexic/);
    await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Từ khó', exact: true }).click();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'sinh học', exact: true })).toHaveCSS('font-family', /OpenDyslexic/);
    await expect(page.getByText('Khoa học về sự sống', { exact: true })).toHaveCSS('font-size', '24px');
    await page.getByRole('button', { name: 'Giao diện', exact: true }).click();
    await page.locator('#vocabulary-display-settings').getByRole('button', { name: 'Đặt lại mặc định' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'sinh học', exact: true })).toHaveCSS('font-family', /Inter/);
    await expect(page.getByText('Khoa học về sự sống', { exact: true })).toHaveCSS('font-size', '19px');
  });
}
