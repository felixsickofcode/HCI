import { expect, test } from '@playwright/test';

for (const viewport of [{ width: 1366, height: 900 }, { width: 390, height: 844 }]) {
  test('vocabulary notes, undo and main navigation at ' + viewport.width + 'px', async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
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
    await expect(page.getByRole('button', { name: 'Cài đặt hiển thị', exact: true })).toHaveCount(0);
    await expect(page.getByRole('toolbar', { name: 'Công cụ đọc' })).toHaveCount(0);
    await expect(page.locator('#vocabulary-display-settings')).toHaveCount(0);
    await expect(page.getByRole('main', { name: 'Danh sách từ khó' })).toHaveCSS('font-family', /Inter/);
    const toggle = nav.getByRole('button', { name: viewport.width < 1024 ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên' });
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(nav).toHaveAttribute('data-collapsed', viewport.width < 1024 ? 'false' : 'true');
    await expect.poll(() => nav.evaluate(el => el.getBoundingClientRect().width)).toBe(viewport.width < 1024 ? 288 : 64);
    await expect(nav.getByRole('link', { name: 'LexiEase — Trang chủ', exact: true })).toBeVisible();
    await nav.getByRole('button', { name: viewport.width < 1024 ? 'Thu gọn thanh bên' : 'Mở rộng thanh bên' }).press('Enter');
    await expect(nav).toHaveAttribute('data-collapsed', viewport.width < 1024 ? 'true' : 'false');
    await expect(page.getByText('Mẹo nhớ riêng', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('vocabulary.png') });
  });
}
