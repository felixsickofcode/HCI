import { expect, test } from '@playwright/test';
import type { ReadingEventInput } from '../src/lib/reading-events';

for (const { width, theme } of [{ width: 1366, theme: 'white' }, { width: 360, theme: 'navy' }]) {
  test(`17 points to visibility return without flags or seeded history (${width}px, ${theme})`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript((theme) => {
      localStorage.setItem('display-settings', JSON.stringify({ theme, reduceMotion: true }));
      const state = window as unknown as { fixtureGaze: { x: number; y: number } | null; cameraTimer: number };
      state.fixtureGaze = null;
      Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
        getUserMedia: async () => {
          const canvas = document.createElement('canvas');
          canvas.width = 640; canvas.height = 480;
          state.cameraTimer = window.setInterval(() => canvas.getContext('2d')!.fillRect(0, 0, 640, 480), 50);
          return canvas.captureStream(20);
        },
      } });
    }, theme);
    await page.route(/webcam[-_]eyetracker[-_]light[-_]open.*\.js/, (route) => route.fulfill({
      contentType: 'application/javascript', body: `
        export class WebcamETLight {
          ready = false; calibrated = false;
          async initialize() { this.ready = true; }
          isReady() { return this.ready; }
          getState() { return 'Ready'; }
          detectFace() { return { confidence: 1 }; }
          calibrate(samples) { if (samples.length !== 34) throw new Error('Missing frames'); this.calibrated = true; }
          isCalibrated() { return this.calibrated; }
          predict() { return window.fixtureGaze; }
          dispose() { this.ready = false; }
        }
        export function getRecommendedPattern() { return 'GRID_17'; }
        export function getCalibrationPointsInPixels(pattern, width, height) {
          return Array.from({length:17}, (_,i) => ({x:width * (0.1 + i%5*0.2), y:height * (0.1 + Math.floor(i/5)*0.2)}));
        }
      `,
    }));
    const events: ReadingEventInput[] = [];
    await page.route('**/api/v1/**', (route) => {
      if (new URL(route.request().url()).pathname.endsWith('/reading-events')) {
        events.push(route.request().postDataJSON());
        return route.fulfill({ status: 204 });
      }
      return route.fulfill({ status: 401, json: { detail: 'Guest' } });
    });
    await page.goto('/');
    await page.clock.install();
    const paragraph = 'Lan đọc sách ở vườn trường rồi ghi lại những điều đã học. Minh chăm sóc cây và tưới nước khi đất khô. ';
    await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill(Array.from({ length: 12 }, (_, index) =>
      `Đoạn ${index + 1}. ${paragraph.repeat(4)}`).join('\n\n'));
    await page.getByRole('button', { name: 'Đọc ngay', exact: true }).and(page.getByTitle('Đọc ngay')).click();
    await expect(page).toHaveURL(/\/reading$/);
    const paragraphs = page.locator('.reading-body [data-block-type="paragraph"][data-segment-id]');
    await expect(paragraphs).toHaveCount(12);
    const source = paragraphs.nth(1);
    const sourceId = await source.getAttribute('data-segment-id');
    const tools = page.getByRole('toolbar', { name: 'Công cụ đọc' });
    await tools.getByRole('button', { name: 'Hỗ trợ đọc', exact: true }).click();
    await page.getByRole('switch', { name: 'Chế độ tập trung' }).click();
    await expect(page.getByRole('button', { name: 'Hiệu chuẩn 17 điểm' })).toBeEnabled();
    await page.getByRole('button', { name: 'Hiệu chuẩn 17 điểm' }).click();
    const layer = page.getByRole('dialog', { name: 'Hiệu chuẩn 17 điểm' });
    for (let point = 1; point <= 17; point++) {
      await layer.getByRole('button', { name: `Điểm ${point}`, exact: true }).click();
    }
    await expect(layer).toHaveCount(0);
    await expect(page.locator('[data-eye-status]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Kiểm tra vùng đọc' })).toHaveCount(0);
    await source.scrollIntoViewIfNeeded();
    await source.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const viewport = element.closest('.doc')!.getBoundingClientRect();
      const rect = [...range.getClientRects()].find((rect) => rect.width > 0 &&
        rect.top > viewport.top + 80 && rect.bottom < viewport.bottom - 80)!;
      (window as unknown as { fixtureGaze: { x: number; y: number } }).fixtureGaze = {
        x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2,
      };
    });
    await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem('lexiease:reading-review:session:v1')!).session.lastConfirmedSegmentId),
      { timeout: 10_000 }).toBe(sourceId);
    const snapshot = await page.evaluate(() => JSON.parse(sessionStorage.getItem('lexiease:reading-review:session:v1')!).session);
    expect(snapshot.gazeResumeSource).toBe('calibrated');
    expect(snapshot.gazeQuality).toBeUndefined();
    expect(snapshot.gazeLayouts).toBeUndefined();
    expect(JSON.stringify(snapshot)).not.toMatch(/"(?:x|y|timestamp|image|probabilities)":/);
    // Headless Chromium keeps background tabs visible. Supply browser visibility
    // events; calibration, checkpoint creation, storage and prompt all run normally.
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const main = page.getByLabel('Nội dung tài liệu', { exact: true });
    // Return immediately, leaving the old paragraph visible.
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const prompt = page.getByRole('region', { name: 'Tiếp tục đọc', exact: true });
    await expect(prompt).toBeVisible();
    await expect(prompt).toContainText('Bạn đang đọc đến đoạn 2');
    await expect.poll(() => events.filter((event) => event.event === 'resume_shown').length).toBe(1);
    await prompt.getByRole('button', { name: 'Không phải đoạn này' }).click();
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(prompt).toBeVisible();
    await expect.poll(() => events.filter((event) => event.event === 'resume_shown').length).toBe(2);
    expect(events.filter((event) => event.event === 'resume_dismissed')).toHaveLength(1);
    expect(events.filter((event) => event.event === 'gaze_checkpoint')).toHaveLength(1);
    expect(JSON.stringify(events)).not.toMatch(/"(?:x|y|timestamp|image|probabilities)":/);
    await prompt.getByRole('button', { name: 'Tiếp tục đoạn 2' }).click();
    await expect(prompt).toHaveCount(0);
    await expect(main).toBeFocused();
    expect(await source.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const viewport = element.closest('.doc')!.getBoundingClientRect();
      return rect.top < viewport.bottom && rect.bottom > viewport.top;
    })).toBe(true);
    await tools.getByRole('button', { name: 'Hỗ trợ đọc', exact: true }).click();
    await page.getByRole('switch', { name: 'Chế độ tập trung' }).click();
    await page.evaluate(() => window.clearInterval((window as unknown as { cameraTimer: number }).cameraTimer));
  });
}
