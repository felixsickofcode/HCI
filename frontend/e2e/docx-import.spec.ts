import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const python = process.env.DOCX_PYTHON ?? path.join(project, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');

test.skip(!process.env.DOCX_API_URL, 'Set DOCX_API_URL to run this integration test against a real backend.');

test.beforeEach(async ({ page, baseURL }) => {
  if (process.env.APP_DIST) {
    const root = path.resolve(process.env.APP_DIST);
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== new URL(baseURL!).origin) return route.abort();
      const requested = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      await route.fulfill({ path: requested.startsWith(root + path.sep) && existsSync(requested) ? requested : path.join(root, 'index.html') });
    });
  }
  // Forward the actual multipart upload to a real FastAPI backend when testing
  // the production bundle locally. The extraction response is never mocked.
  if (process.env.DOCX_API_URL) {
    await page.route('**/api/v1/documents/extract-text', async route => {
      const response = await route.fetch({ url: `${process.env.DOCX_API_URL}/api/v1/documents/extract-text` });
      await route.fulfill({ response });
    });
  }
});

for (const viewport of [{ width: 1366, height: 900 }, { width: 390, height: 844 }]) {
  test(`imports a real DOCX into the reader at ${viewport.width}px`, async ({ page }, testInfo) => {
    const hasHeader = viewport.width > 767;
    const bytes = execFileSync(python, ['-c', [
      'import sys',
      'from tests.test_docx_extraction import make_word_fixture',
      `sys.stdout.buffer.write(make_word_fixture(has_header=${hasHeader ? 'True' : 'False'}))`,
    ].join('\n')], { cwd: project });
    await page.setViewportSize(viewport);
    await page.goto('/');
    const uploadResponse = page.waitForResponse(response => response.url().endsWith('/documents/extract-text'));
    await page.locator('input[type=file]').setInputFiles({
      name: 'Bài đọc Word.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: bytes,
    });
    const response = await uploadResponse;
    expect(response.status()).toBe(200);
    const result = await response.json();
    expect(result.source).toBe('word');
    expect(result.ocrUsed).toBe(false);
    await expect(page).toHaveURL(/\/reading\/document$/);
    const paper = page.locator('.reader-paper');
    await expect(paper.getByText('Tệp Word', { exact: true })).toBeVisible();
    await expect(paper.getByRole('heading', { level: 1, name: 'Bài đọc Word', exact: true })).toBeVisible();
    const body = paper.locator('.reading-body');
    expect(await body.locator('[data-segment-id="word-2"]').getAttribute('data-segment-text')).toContain('🌱 Em học sinh học mỗi ngày.');
    await expect(body.locator('[data-segment-id="word-3"]')).toHaveAttribute('data-block-type', 'paragraph');
    await expect(paper.getByRole('table')).toHaveCount(1);
    await expect(paper.getByRole('columnheader')).toHaveCount(hasHeader ? 2 : 0);
    await expect(paper.getByRole('cell', { name: 'Khoa học về sự sống' })).toHaveCount(1);
    await expect(paper.getByRole('img')).toHaveCount(1);
    await paper.getByRole('img').scrollIntoViewIfNeeded();
    await expect.poll(() => paper.getByRole('img').evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(paper.getByRole('heading').filter({ hasText: 'Đọc theo nhịp của bạn' })).toHaveCount(1);
    expect(await paper.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);

    // The same token/offset path used for pasted text must work for Word too.
    const selectedWord = body.locator('[data-segment-id="word-2"]').getByRole('button', { name: 'Chọn sinh để giải nghĩa', exact: true });
    await selectedWord.scrollIntoViewIfNeeded();
    // Scrolling intentionally closes popovers; let the scroll event finish
    // before the user clicks a word at its new position.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)))));
    await selectedWord.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('toolbar', { name: 'Công cụ đọc' }).getByRole('button', { name: 'Giao diện', exact: true }).click();
    await page.locator('#reader-display-settings').getByRole('button', { name: /Lexend/ }).click();
    await page.keyboard.press('Escape');
    await expect(page.locator('#reader-display-settings')).not.toBeVisible();
    await expect(body.locator('[data-segment-id="word-2"]')).toHaveCSS('font-family', /Lexend/);
    await expect(paper.getByText('Tệp Word', { exact: true })).toHaveCSS('font-family', /Lexend/);
    await page.screenshot({ path: testInfo.outputPath('word-import.png') });
  });
}
