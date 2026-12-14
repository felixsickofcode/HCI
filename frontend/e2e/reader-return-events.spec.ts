import { expect, test } from '@playwright/test';
import type { ReadingEventInput } from '../src/lib/reading-events';

for (const { width, theme } of [{ width: 1366, theme: 'white' }, { width: 360, theme: 'navy' }]) {
  test(`every return shows a prompt and posts backend events without camera (${width}px, ${theme})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript((theme) => {
      localStorage.setItem('display-settings', JSON.stringify({ theme, reduceMotion: true }));
      const state = window as unknown as { cameraCalls: number };
      state.cameraCalls = 0;
      Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
        getUserMedia: () => { state.cameraCalls++; return Promise.reject(new Error('Unexpected camera request')); },
      } });
    }, theme);
    const events: ReadingEventInput[] = [];
    await page.route('**/api/v1/**', async (route) => {
      if (new URL(route.request().url()).pathname.endsWith('/reading-events')) {
        events.push(route.request().postDataJSON());
        if (process.env.READING_EVENTS_TEST_URL) {
          const response = await route.fetch({ url: process.env.READING_EVENTS_TEST_URL });
          expect(response.status()).toBe(204);
          return route.fulfill({ response });
        }
        return route.fulfill({ status: 204 });
      }
      return route.fulfill({ status: 401, json: { detail: 'Guest' } });
    });
    // Đồng hồ giả giữ thẻ gợi ý đứng yên trong suốt bài test (thẻ thật tự đóng sau 5 giây).
    await page.clock.install();
    await page.goto('/');
    await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill('Lan đọc sách ở vườn trường.\n\nMinh cùng Lan chăm sóc những cây non.');
    await page.getByRole('button', { name: 'Đọc ngay', exact: true }).and(page.getByTitle('Đọc ngay')).click();
    const main = page.getByLabel('Nội dung tài liệu', { exact: true });
    await expect(main).toBeVisible();
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('lexiease:reading-review:session:v1'))).not.toBeNull();
    const prompt = page.getByRole('region', { name: 'Tiếp tục đọc', exact: true });
    await expect(prompt).toHaveCount(0); // StrictMode must not create a fake return.
    const returnImmediately = () => page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await returnImmediately();
    await expect(prompt).toBeVisible();
    await expect.poll(() => events.filter((event) => event.event === 'resume_shown').length).toBe(1);
    const shown = events.find((event) => event.event === 'resume_shown')!;
    expect(['reader_position', 'document_start', 'none']).toContain(shown.source);
    await prompt.getByRole('button', { name: 'Không phải đoạn này' }).click();
    await returnImmediately();
    await expect(prompt).toBeVisible();
    await expect.poll(() => events.filter((event) => event.event === 'resume_shown').length).toBe(2);
    await prompt.getByRole('button', { name: /Tiếp tục/ }).click();
    await expect(main).toBeFocused();
    await expect.poll(() => events.filter((event) => event.event === 'resume_accepted').length).toBe(1);

    await page.getByRole('link', { name: 'Từ khó', exact: true }).click();
    await expect(page).toHaveURL(/\/vocabulary$/);
    await page.getByRole('link', { name: 'Hỗ trợ đọc', exact: true }).click();
    await expect(page).toHaveURL(/\/reading$/);
    await expect(prompt).toBeVisible();
    await expect.poll(() => events.filter((event) => event.event === 'resume_shown').length).toBe(3);
    await prompt.getByRole('button', { name: 'Không phải đoạn này' }).click();
    await page.reload();
    await expect(prompt).toBeVisible(); // Departure marker also survives browser navigation/reload.
    await expect.poll(() => events.filter((event) => event.event === 'resume_shown').length).toBe(4);
    expect(events.filter((event) => event.event === 'gaze_checkpoint')).toHaveLength(0);
    expect(JSON.stringify(events)).not.toMatch(/"(?:x|y|timestamp|image|text|probabilities)":/);
    expect(await page.evaluate(() => (window as unknown as { cameraCalls: number }).cameraCalls)).toBe(0);
  });
}
