import { expect, test } from '@playwright/test';
import { gazeLayoutFixture } from '../src/mocks/gaze';

for (const theme of ['white', 'navy']) for (const width of [1366, 360]) {
  test(`resume from sanitized history (${theme}, ${width}px)`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript((theme) => {
      localStorage.setItem('display-settings', JSON.stringify({ theme, reduceMotion: true }));
      const state = window as unknown as { cameraCalls: number };
      state.cameraCalls = 0;
      Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
        getUserMedia: () => { state.cameraCalls++; throw new Error('Camera must remain off'); },
      } });
    }, theme);
    await page.route('**/api/v1/**', (route) => new URL(route.request().url()).pathname.endsWith('/reading-events')
        ? route.fulfill({ status: 204 }) : route.fulfill({ status: 401, json: { detail: 'Guest' } }));
    await page.goto('/');
    await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill(Array.from({ length: 14 }, (_, index) =>
      `Đoạn ${index + 1}. Lan đọc sách ở vườn trường và ghi lại những điều đã học. Minh chăm sóc cây, tưới nước khi đất khô rồi cùng Lan quan sát những chiếc lá mới.`).join('\n\n'));
    await page.getByRole('button', { name: 'Đọc ngay', exact: true }).and(page.getByTitle('Đọc ngay')).click();
    await expect(page).toHaveURL(/\/reading$/);
    await expect(page.locator('.reading-body [data-segment-id]')).toHaveCount(14);
    const ids = await page.locator('.reading-body [data-segment-id]').evaluateAll((elements) =>
      elements.map((element) => (element as HTMLElement).dataset.segmentId!));
    const layout = gazeLayoutFixture();
    layout.regions[0].segmentIds = ids.slice(0, 2);
    layout.segments = [{ segmentId: ids[1], observedMs: 500, revisitCount: 0 }];
    layout.lastConfirmedSegmentId = ids[1];
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('lexiease:reading-review:session:v1'))).not.toBeNull();
    await page.addInitScript(({ layout, id }) => {
      if (!window.location.search.includes('gazeSegments=1')) return;
      sessionStorage.removeItem('lexiease:reading:resume-departure');
      const key = 'lexiease:reading-review:session:v1';
      const saved = JSON.parse(sessionStorage.getItem(key)!);
      saved.session.gazeLayouts = [layout];
      saved.session.lastConfirmedSegmentId = id;
      saved.session.testRawField = true;
      sessionStorage.setItem(key, JSON.stringify(saved));
    }, { layout, id: ids[1] });
    await page.goto('/reading?gazeSegments=1');
    const main = page.getByLabel('Nội dung tài liệu', { exact: true });
    await expect(main).toBeVisible();
    await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem('lexiease:reading-review:session:v1')!).session.lastConfirmedSegmentId)).toBe(ids[1]);
    await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem('lexiease:reading-review:session:v1')!).session.testRawField)).toBeUndefined();
    await main.evaluate((element) => { element.scrollTop = element.scrollHeight; });
    await page.clock.install();
    const away = async () => {
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await page.clock.fastForward(15_001);
      await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: false });
        document.dispatchEvent(new Event('visibilitychange'));
      });
    };
    await away();
    const prompt = page.getByRole('region', { name: 'Tiếp tục đọc', exact: true });
    await expect(prompt).toBeVisible();
    await expect(prompt).toContainText('Bạn đang đọc đến đoạn 2');
    await expect(prompt).toContainText('Lan đọc sách ở vườn trường');
    const promptRect = await prompt.boundingBox();
    const mainRect = await main.boundingBox();
    expect(promptRect!.y).toBeLessThanOrEqual(mainRect!.y + 24);
    expect(promptRect!.x + promptRect!.width).toBeGreaterThanOrEqual(mainRect!.x + mainRect!.width - 24);
    expect(promptRect!.x).toBeGreaterThanOrEqual(0);
    expect(promptRect!.x + promptRect!.width).toBeLessThanOrEqual(width);
    expect(await prompt.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`resume-${theme}-${width}.png`) });
    await prompt.getByRole('button', { name: 'Tiếp tục đoạn 2' }).focus();
    await page.keyboard.press('Enter');
    await expect(prompt).toHaveCount(0);
    await expect(main).toBeFocused();
    expect(await page.locator(`[data-segment-id="${ids[1]}"]`).evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const viewport = element.closest('.doc')!.getBoundingClientRect();
      return rect.top < viewport.bottom && rect.bottom > viewport.top;
    })).toBe(true);
    expect(await page.evaluate(() => (window as unknown as { cameraCalls: number }).cameraCalls)).toBe(0);
    const counters = await page.evaluate(() => JSON.parse(sessionStorage.getItem('lexiease:reading-review:session:v1')!).session.resumeCounters);
    expect(counters).toEqual({ resume_shown: 1, resume_accepted: 1 });
    // Same history with the feature disabled leaves the established reader flow intact.
    await page.goto('/reading?gazeResume=0');
    await main.evaluate((element) => { element.scrollTop = element.scrollHeight; });
    await page.clock.install();
    await away();
    await expect(prompt).toHaveCount(0);
  });
}
