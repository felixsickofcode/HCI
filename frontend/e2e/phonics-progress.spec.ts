import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const catalogs = JSON.parse(readFileSync('../app/data/phonics_word_practice.json', 'utf8'));
const worldNames = [
  'Thung lũng Khởi đầu', 'Rừng Âm Thanh', 'Đồi Gió Mát', 'Vịnh Sóng Nhỏ',
  'Thị trấn Đèn Lồng', 'Cao nguyên Mây Trắng', 'Đỉnh Ngôi Sao',
];

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/phonics/lessons/*/word-practice', route => {
    const lessonId = new URL(route.request().url()).pathname.split('/').at(-2)!;
    const catalog = catalogs[lessonId];
    return route.fulfill({ json: {
      lessonId, chapterId: catalog.chapterId, contentVersion: catalog.contentVersion,
      items: catalog.step5.items,
      learningItems: [
        ...catalog.step1.sounds.map((item: { id: string }, index: number) => ({ id: item.id, index, step: 1, kind: 'sound' })),
        ...catalog.step1.tones.map((item: { id: string }, index: number) => ({ id: item.id, index, step: 1, kind: 'tone' })),
        ...[2, 3, 4].flatMap(step => catalog[`step${step}`].items.map((item: { id: string }, index: number) => ({ id: item.id, index, step, kind: 'exercise' }))),
      ],
    } });
  });
  await page.addInitScript(() => {
    localStorage.setItem('reader-nav-collapsed', '1');
    localStorage.setItem('display-settings', JSON.stringify({ theme: 'mint', reduceMotion: true }));
  });
});

test('illustrated journey keeps its order, keyboard selection and lesson navigation', async ({ page }, info) => {
  await page.setViewportSize({ width: 1524, height: 1000 });
  await page.goto('/phonics/progress');
  await page.getByRole('button', { name: 'Mở rộng thanh bên', exact: true }).click();
  const firstChapter = page.getByRole('treeitem', { name: 'Chương 1: Âm và chữ cơ bản', exact: true });
  await expect(firstChapter).toHaveAttribute('aria-expanded', 'false');
  const progressLink = page.getByRole('link', { name: 'Tiến trình học', exact: true });
  expect((await progressLink.boundingBox())!.y).toBeLessThan((await firstChapter.boundingBox())!.y);
  const journey = page.getByRole('list', { name: 'Hành trình 7 vùng đất' });
  const worlds = journey.getByRole('button');
  await expect(worlds).toHaveCount(7);
  await expect.poll(() => journey.locator('img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0))).toBe(true);

  const positions = await worlds.evaluateAll(buttons => buttons.map(button => {
    const box = button.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y };
  }));
  expect(positions.slice(0, 4).every(position => position.y === positions[0].y)).toBe(true);
  expect(positions[4].y).toBeGreaterThan(positions[0].y);
  expect(positions[4].x).toBeGreaterThan(positions[5].x);
  expect(positions[5].x).toBeGreaterThan(positions[6].x);

  await worlds.nth(0).focus();
  for (let index = 1; index < 7; index++) {
    await page.keyboard.press('Tab');
    await expect(worlds.nth(index)).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(worlds.nth(6)).toHaveAttribute('aria-pressed', 'true');
  await expect(worlds.nth(0)).toHaveAttribute('aria-current', 'step');
  await expect(page.getByRole('heading', { name: 'Đỉnh Ngôi Sao', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Học ngay', exact: true })).toHaveCount(5);

  await worlds.nth(0).click();
  await worlds.nth(0).blur();
  await page.screenshot({ path: info.outputPath('progress-desktop-mint.png'), fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Học ngay', exact: true }).first().click();
  await expect(page).toHaveURL(/\/phonics\/bai-01$/);
});

for (const completedCount of [4, 20]) {
test(`completed chapters, current location and selected chapter remain distinct after ${completedCount} lessons`, async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.addInitScript(count => {
    const completed = Array.from({ length: count }, (_, index) => `bai-${String(index + 1).padStart(2, '0')}`);
    localStorage.setItem('lexiease:phonics:guest-completed', JSON.stringify(completed));
    localStorage.setItem('lexiease:phonics:stars:guest', JSON.stringify(Object.fromEntries(completed.map(id => [id, 3]))));
  }, completedCount);
  await page.goto('/phonics/progress');
  const journey = page.getByRole('list', { name: 'Hành trình 7 vùng đất' });
  const worlds = journey.getByRole('button');
  const currentIndex = completedCount / 4;
  await expect(worlds.nth(0)).toHaveAccessibleName(/12 trên 12 sao.*đã hoàn thành/);
  await expect(worlds.nth(currentIndex)).toHaveAttribute('aria-current', 'step');
  await expect(page.getByText(`${completedCount * 3}/84 sao`, { exact: true })).toBeVisible();
  await expect(page.getByText(`${currentIndex}/7 vùng đất`, { exact: true })).toBeVisible();
  const marker = await journey.getByText('Bạn đang ở đây', { exact: true }).filter({ visible: true }).boundingBox();
  const boxes = await worlds.evaluateAll(buttons => buttons.map(button => {
    const box = button.getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height };
  }));
  expect(boxes.every(box => marker!.x + marker!.width <= box.x || marker!.x >= box.x + box.width || marker!.y + marker!.height <= box.y || marker!.y >= box.y + box.height)).toBe(true);
  await worlds.nth(6).click();
  await expect(worlds.nth(6)).toHaveAttribute('aria-pressed', 'true');
  await expect(worlds.nth(currentIndex)).toHaveAttribute('aria-current', 'step');
  await expect(page.getByRole('heading', { name: 'Đỉnh Ngôi Sao', exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('progress-current-and-selected.png'), fullPage: true, animations: 'disabled' });
});
}

test('journey stays readable in six themes, narrow containers and enlarged text', async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/phonics/progress');
  const journey = page.getByRole('list', { name: 'Hành trình 7 vùng đất' });
  const worlds = journey.getByRole('button');
  for (const theme of ['white', 'cream', 'mint', 'blue', 'dark', 'navy']) {
    await page.evaluate(value => {
      document.documentElement.dataset.theme = value;
      document.documentElement.classList.toggle('dark', value === 'dark' || value === 'navy');
    }, theme);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const name of worldNames) await expect(journey.getByText(name, { exact: true })).toBeVisible();
    const targets = await worlds.evaluateAll(buttons => buttons.map(button => {
      const box = button.getBoundingClientRect();
      return box.width >= 44 && box.height >= 44;
    }));
    expect(targets.every(Boolean)).toBe(true);
    if (theme === 'mint' || theme === 'dark') {
      await page.screenshot({ path: info.outputPath(`progress-mobile-${theme}.png`), fullPage: true, animations: 'disabled' });
    }
  }

  await page.setViewportSize({ width: 1024, height: 900 });
  await page.reload();
  await page.getByRole('button', { name: 'Mở rộng thanh bên', exact: true }).click();
  await expect.poll(() => worlds.nth(1).evaluate(button => button.getBoundingClientRect().y)).toBeGreaterThan(await worlds.nth(0).evaluate(button => button.getBoundingClientRect().y));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() => { document.body.style.zoom = '2'; });
  await page.addStyleTag({ content: 'main button { letter-spacing: 0.2em; word-spacing: 0.4em; line-height: 2.6; }' });
  for (const name of worldNames) await expect(journey.getByText(name, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await worlds.nth(6).click();
  await expect(page.getByRole('heading', { name: 'Đỉnh Ngôi Sao', exact: true })).toBeVisible();
});
