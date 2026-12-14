import { expect, test } from '@playwright/test';

for (const theme of ['white', 'navy']) {
  for (const width of [1366, 360]) {
    test(`camera opt-in, denial, cancellation and history (${theme}, ${width}px)`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript((selectedTheme) => {
        localStorage.setItem('display-settings', JSON.stringify({ theme: selectedTheme }));
        const state = window as unknown as { cameraCalls: number; cameraStops: number; grantCamera?: () => void };
        state.cameraCalls = 0;
        state.cameraStops = 0;
        Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
          getUserMedia: () => {
            state.cameraCalls++;
            if (state.cameraCalls === 1) return Promise.reject(new DOMException('Denied', 'NotAllowedError'));
            return new Promise<MediaStream>((resolve) => {
              state.grantCamera = () => {
                const canvas = document.createElement('canvas');
                const stream = canvas.captureStream();
                stream.getTracks().forEach((track) => {
                  const original = track.stop.bind(track);
                  track.stop = () => { state.cameraStops++; original(); };
                });
                resolve(stream);
              };
            });
          },
        } });
      }, theme);
      await page.route('**/api/v1/**', (route) => new URL(route.request().url()).pathname.endsWith('/reading-events')
        ? route.fulfill({ status: 204 }) : route.fulfill({ status: 401, json: { detail: 'Guest' } }));
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('/');
      await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill('Lan đọc sách ở vườn trường.\n\nMinh mang nước đến tưới cây.\n\nHai bạn cùng ghi lại kết quả.');
      await page.getByRole('button', { name: 'Đọc ngay', exact: true }).and(page.getByTitle('Đọc ngay')).click();
      await expect(page).toHaveURL(/\/reading$/);
      await page.goto('/reading?eyeDebug=1');
      const open = () => page.getByRole('toolbar', { name: 'Công cụ đọc' }).getByRole('button', { name: 'Hỗ trợ đọc', exact: true }).click();
      await open();
      const panel = page.locator('#reader-display-settings');
      const enable = panel.getByRole('switch', { name: 'Chế độ tập trung' });
      await expect(enable).toBeVisible();
      expect(await page.evaluate(() => (window as unknown as { cameraCalls: number }).cameraCalls)).toBe(0);
      await enable.focus();
      await page.keyboard.press('Enter');
      await expect(panel.getByRole('status')).toHaveText('Chưa được cấp quyền camera. Hãy cho phép camera trong trình duyệt rồi thử lại.');
      await enable.click();
      await panel.getByRole('button', { name: 'Hủy bật camera' }).click();
      await page.evaluate(() => (window as unknown as { grantCamera: () => void }).grantCamera());
      await expect.poll(() => page.evaluate(() => (window as unknown as { cameraStops: number }).cameraStops)).toBe(1);
      await expect(panel.getByRole('status')).toHaveText('Camera đang tắt.');
      const segmentId = await page.locator('[data-block-type="paragraph"][data-segment-id]').first().getAttribute('data-segment-id');
      await page.addInitScript((segmentId) => {
        const key = 'lexiease:reading-review:session:v1';
        const saved = JSON.parse(sessionStorage.getItem(key)!);
        saved.session.gazeLayouts = [{ qualitySessionId: 'old-quality', layoutVersion: 'old-layout',
          config: { minWidthCssPx: 100, minHeightCssPx: 100, uncertaintyXCssPx: 10, uncertaintyYCssPx: 10, maxGapCssPx: 24 },
          quality: { trialCount: 5, determinedCount: 4, correctCount: 4, wrongCount: 0,
            sampleCount: 50, usableCount: 45, accuracy: 1, coverage: 0.8, usableSampleRatio: 0.9,
            meanLatencyMs: 600, meanProcessingMs: 12, jitterCssPx: 8, passed: true },
          dwellMs: 600, eligibleMs: 2000, sampleCount: 20, usableCount: 18,
          regions: [{ regionId: 'old-region', segmentIds: [segmentId], observedMs: 1500, revisitCount: 1 }] }];
        sessionStorage.setItem(key, JSON.stringify(saved));
      }, segmentId);
      await page.reload();
      await open();
      await panel.getByText('Lịch sử vùng nhìn (1 bố cục)').click();
      await expect(panel.getByText('Vùng 1 (1 đoạn): 1.5 giây, 1 lượt quay lại.')).toBeVisible();
      await expect(enable).toBeVisible();
      expect(await page.evaluate(() => (window as unknown as { cameraCalls: number }).cameraCalls)).toBe(0);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      expect(await panel.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
      await enable.scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath(`eye-${theme}-${width}.png`) });
      expect(errors).toEqual([]);
    });
  }
}

test('real model startup with a synthetic camera and resource cleanup', async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.addInitScript(() => {
    const state = window as unknown as { syntheticStream?: MediaStream; cameraTimer?: number };
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
      getUserMedia: async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 640; canvas.height = 480;
        const context = canvas.getContext('2d')!;
        state.cameraTimer = window.setInterval(() => context.fillRect(0, 0, 640, 480), 50);
        state.syntheticStream = canvas.captureStream(20);
        return state.syntheticStream;
      },
    } });
  });
  await page.route('**/api/v1/**', (route) => new URL(route.request().url()).pathname.endsWith('/reading-events')
        ? route.fulfill({ status: 204 }) : route.fulfill({ status: 401, json: { detail: 'Guest' } }));
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill('Lan chăm sóc cây ở vườn trường.');
  await page.getByRole('button', { name: 'Đọc ngay', exact: true }).and(page.getByTitle('Đọc ngay')).click();
  await page.getByRole('toolbar', { name: 'Công cụ đọc' }).getByRole('button', { name: 'Hỗ trợ đọc', exact: true }).click();
  const panel = page.locator('#reader-display-settings');
  await panel.getByRole('switch', { name: 'Chế độ tập trung' }).click();
  await expect(panel.getByRole('status')).toHaveText('Nhìn vào camera để kiểm tra khuôn mặt trước khi hiệu chuẩn.', { timeout: 60000 });
  await expect(page.getByLabel('Xem trước camera')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hiệu chuẩn 17 điểm' })).toBeDisabled();
  await page.getByRole('button', { name: 'Tắt camera', exact: true }).click();
  expect(await page.evaluate(() => (window as unknown as { syntheticStream: MediaStream }).syntheticStream.getTracks().every((track) => track.readyState === 'ended'))).toBe(true);
  await page.evaluate(() => window.clearInterval((window as unknown as { cameraTimer: number }).cameraTimer));
});

test('17 clicked points return to reading without floating controls or region validation', async ({ page }, testInfo) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const logs: string[] = [];
  page.on('console', (message) => { if (message.text().includes('[EyeTracking]')) logs.push(message.text()); });
  await page.addInitScript(() => {
    const state = window as unknown as { fixtureGaze: { x: number; y: number } | null; syntheticStream?: MediaStream; cameraTimer?: number };
    state.fixtureGaze = { x: 170, y: 220 };
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
      getUserMedia: async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 640; canvas.height = 480;
        state.cameraTimer = window.setInterval(() => canvas.getContext('2d')!.fillRect(0, 0, 640, 480), 50);
        state.syntheticStream = canvas.captureStream(20);
        return state.syntheticStream;
      },
    } });
  });
  // Only the external predictor is replaced. Camera capture, 17-point flow and UI run unchanged.
  await page.route(/webcam[-_]eyetracker[-_]light[-_]open.*\.js/, (route) => route.fulfill({
    contentType: 'application/javascript', body: `
      export class WebcamETLight {
        ready = false; calibrated = false;
        async initialize() { this.ready = true; }
        isReady() { return this.ready; }
        getState() { return 'Ready'; }
        detectFace() { return { confidence: 1 }; }
        calibrate(samples) { if(samples.length !== 34) throw new Error('Missing frames'); this.calibrated = true; }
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
  await page.route('**/api/v1/**', (route) => new URL(route.request().url()).pathname.endsWith('/reading-events')
        ? route.fulfill({ status: 204 }) : route.fulfill({ status: 401, json: { detail: 'Guest' } }));
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill('Lan chăm sóc cây ở vườn trường.\n\nMinh mang nước tới.');
  await page.getByRole('button', { name: 'Đọc ngay', exact: true }).and(page.getByTitle('Đọc ngay')).click();
  await page.goto('/reading?eyeDebug=1');
  await page.getByRole('toolbar', { name: 'Công cụ đọc' }).getByRole('button', { name: 'Hỗ trợ đọc', exact: true }).click();
  const panel = page.locator('#reader-display-settings');
  await panel.getByRole('switch', { name: 'Chế độ tập trung' }).click();
  await expect(page.getByRole('button', { name: 'Hiệu chuẩn 17 điểm' })).toBeEnabled();
  await page.getByRole('button', { name: 'Hiệu chuẩn 17 điểm' }).click();
  // Full-screen calibration layer: look at the lit dot, then click it, one point at a time.
  const layer = page.getByRole('dialog', { name: 'Hiệu chuẩn 17 điểm' });
  await expect(layer).toBeVisible();
  await expect(layer).toContainText('0 / 17 điểm đã lấy mẫu');
  await expect(layer).toContainText('Nhìn vào Điểm 1 rồi bấm vào chấm.');
  await page.keyboard.press('Escape');
  await expect(layer).toHaveCount(0);
  // The tool panel closed when calibration started; reopen it to confirm the camera stopped.
  await page.getByRole('toolbar', { name: 'Công cụ đọc' }).getByRole('button', { name: 'Hỗ trợ đọc', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Camera đang tắt.' })).toBeVisible();
  await panel.getByRole('switch', { name: 'Chế độ tập trung' }).click();
  await expect(page.getByRole('button', { name: 'Hiệu chuẩn 17 điểm' })).toBeEnabled();
  await page.getByRole('button', { name: 'Hiệu chuẩn 17 điểm' }).click();
  await expect(layer).toContainText('0 / 17 điểm đã lấy mẫu');
  for (let point = 1; point < 17; point++) {
    await layer.getByRole('button', { name: `Điểm ${point}` }).click();
    await expect(layer).toContainText(`${point} / 17 điểm đã lấy mẫu`);
  }
  await layer.getByRole('button', { name: 'Điểm 17' }).click();
  await expect(page.locator('[data-gaze-cursor]')).toHaveAttribute('data-gaze-x', '170', { timeout: 35000 });
  await expect(layer).toHaveCount(0);
  await expect(page.locator('[data-eye-status]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Kiểm tra vùng đọc' })).toHaveCount(0);
  await page.getByRole('toolbar', { name: 'Công cụ đọc' }).getByRole('button', { name: 'Hỗ trợ đọc', exact: true }).click();
  await page.getByRole('button', { name: 'Ẩn chấm mắt', exact: true }).click();
  await expect(page.locator('[data-gaze-cursor]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hiện chấm mắt', exact: true }).click();
  await expect(page.locator('[data-gaze-cursor]')).toHaveAttribute('data-gaze-x', '170');
  await expect(panel.getByRole('status')).toHaveText('Đã hiệu chuẩn 17 điểm. Bạn có thể tiếp tục đọc.');
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('lexiease:reading-review:session:v1')!).session.gazeLayouts ?? [])).toEqual([]);
  await page.evaluate(() => { (window as unknown as { fixtureGaze: unknown }).fixtureGaze = { x: 40, y: 80 }; });
  await expect(page.locator('[data-gaze-cursor]')).toHaveAttribute('data-gaze-x', '40');
  await page.mouse.move(700, 500);
  await expect(page.locator('[data-gaze-cursor]')).toHaveAttribute('data-gaze-x', '40');
  await page.screenshot({ path: testInfo.outputPath('live-gaze-cursor.png') });
  await page.evaluate(() => { (window as unknown as { fixtureGaze: unknown }).fixtureGaze = null; });
  await expect(page.locator('[data-gaze-cursor]')).toHaveCount(0);
  await expect(page.locator('[data-gaze-coordinates]')).toHaveText('Chưa có mẫu điểm nhìn mới.');
  await page.evaluate(() => { (window as unknown as { fixtureGaze: unknown }).fixtureGaze = { x: 5000, y: 400 }; });
  await expect(page.locator('[data-gaze-coordinates]')).toContainText('ngoài màn hình');
  await expect(page.locator('[data-gaze-cursor]')).toHaveCount(0);
  expect(logs.some((log) => log.includes('camera.ready'))).toBe(true);
  expect(logs.some((log) => log.includes('calibration.complete'))).toBe(true);
  expect(logs.some((log) => log.includes('gaze.sample'))).toBe(true);
  await panel.getByRole('switch', { name: 'Chế độ tập trung' }).click();
  await expect(page.locator('[data-gaze-coordinates]')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { syntheticStream: MediaStream }).syntheticStream.getTracks().every((track) => track.readyState === 'ended'))).toBe(true);
  await page.evaluate(() => window.clearInterval((window as unknown as { cameraTimer: number }).cameraTimer));
});
