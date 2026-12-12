import { expect, test, type Page } from '@playwright/test';

const sourceText = 'Lan tưới rau ở vườn trường khi mặt đất khô. Bạn không tưới khi đất còn ướt. Lan trồng rau cải trong luống nhỏ. Buổi sáng bạn nhổ cỏ bằng tay. Buổi chiều bạn đo chiều cao của cây. Lan ghi kết quả vào sổ. Cây được che nắng lúc mới trồng. Nước tưới được đựng trong thùng. Lan nhờ Minh sửa hàng rào. Cuối tuần cả lớp cùng thu hoạch rau.';

async function setup(page: Page, options: { partial?: boolean; slow?: boolean } = {}) {
  await page.addInitScript(() => localStorage.setItem('token', 'questions-test'));
  const requests: Array<{ slots: Array<{ slotId: string }> }> = [];
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/auth/me')) return route.fulfill({ json: {
      id: 7, email: 'reader@example.test', fullName: 'Bạn đọc', isActive: true, createdAt: '2026-01-01',
    } });
    if (path.endsWith('/assist/reading-questions')) {
      const input = route.request().postDataJSON();
      requests.push(input);
      expect(input).toMatchObject({ readingCompleted: true, consent: true, targetCount: 10 });
      expect(input.segments.length).toBeLessThanOrEqual(8);
      expect(input.segments.reduce((n: number, s: { text: string }) => n + s.text.length, 0)).toBeLessThanOrEqual(8000);
      expect(JSON.stringify(input)).not.toContain('lookupRanges');
      if (options.slow) await new Promise(resolve => setTimeout(resolve, 750));
      return route.fulfill({ json: {
        documentId: input.documentId, contentVersion: input.contentVersion,
        questions: input.slots.filter((slot: { slotId: string }) => !options.partial || slot.slotId === 'q1').map((slot: { slotId: string; segmentId: string; kind: string; phrase?: string }) => {
          const source = input.segments.find((s: { id: string }) => s.id === slot.segmentId);
          return {
            id: slot.slotId, articleId: input.documentId, kind: slot.kind,
            prompt: slot.slotId === 'q1' ? 'Lan chăm sóc cây khi nào?' : `Câu hỏi ${slot.slotId} về vườn rau?`,
            choices: [{ id: 'a', text: 'Khi đất khô' }, { id: 'b', text: 'Chỉ khi trời mưa' }, { id: 'c', text: 'Khi đất còn ướt' }, { id: 'd', text: 'Chỉ lúc thu hoạch' }],
            correctChoiceId: 'a', evidence: [{ segmentId: source.id, quote: source.text, start: source.start, end: source.start + source.text.length }],
            ...(slot.phrase ? { askedPhrase: slot.phrase } : {}),
            choiceFeedback: Object.fromEntries(['a', 'b', 'c', 'd'].map(id => [id, {
              hint: 'Hãy xem điều kiện về mặt đất, thay vì chỉ nhìn thời tiết.',
              explanation: `Giải thích ${slot.slotId} phương án ${id}: đối chiếu điều kiện trong bài.`,
            }])),
          };
        }),
      } });
    }
    if (path.endsWith('/display-settings')) return route.fulfill({ status: 404, json: { detail: 'Chưa có cài đặt' } });
    return route.fulfill({ json: { items: [], badges: [], newAchievements: [] } });
  });
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Văn bản cần đọc' }).fill(sourceText);
  await page.getByRole('button', { name: 'Đọc ngay', exact: true }).and(page.getByTitle('Đọc ngay')).click();
  await expect(page).toHaveURL(/\/reading$/);
  const open = () => page.getByRole('toolbar', { name: 'Công cụ đọc' }).getByRole('button', { name: 'Câu hỏi', exact: true }).click();
  return { requests, open, panel: page.locator('#reader-display-settings') };
}

for (const width of [1366, 390]) {
  for (const highlight of [false, true]) {
    test(`10 questions, consent, source, retry and reload (${width}px, highlight=${highlight})`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      const { requests, open, panel } = await setup(page);
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.locator('.reading-body [data-token-start]').first().click();
      await expect(page.getByRole('button', { name: 'Đánh dấu để ôn', exact: true })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Lưu vào Từ khó', exact: true })).toBeVisible();
      if (highlight) {
        await page.getByRole('button', { name: 'Đánh dấu', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Bỏ đánh dấu', exact: true })).toHaveAttribute('aria-pressed', 'true');
      }
      await page.keyboard.press('Escape');
      await open();
      await expect(panel.getByRole('button', { name: 'Tôi đã đọc xong' })).toBeVisible();
      await expect(panel.getByText('Bạn có muốn trả lời câu hỏi về bài đọc không?')).toHaveCount(0);
      expect(requests).toHaveLength(0);
      await panel.getByRole('button', { name: 'Tôi đã đọc xong' }).click();
      await panel.getByRole('button', { name: 'Để sau', exact: true }).click();
      await expect(panel).toBeHidden();
      expect(requests).toHaveLength(0);
      await open();
      await panel.getByRole('button', { name: 'Có, trả lời câu hỏi' }).click();
      await expect(panel.getByText('Lan chăm sóc cây khi nào?', { exact: true })).toBeVisible();
      await expect(panel.getByText('Câu 1/10', { exact: true })).toBeVisible();
      expect(requests).toHaveLength(1);
      await panel.getByRole('radio', { name: /Chỉ khi trời mưa/ }).check();
      await panel.getByRole('button', { name: 'Kiểm tra', exact: true }).click();
      await expect(panel.getByText('Hãy xem điều kiện về mặt đất, thay vì chỉ nhìn thời tiết.')).toBeVisible();
      await panel.getByRole('button', { name: 'Xem câu nguồn', exact: true }).click();
      await expect(page.locator('mark.reader-review-sentence').first()).toBeVisible();
      if (width < 768) await page.getByRole('button', { name: 'Trở lại câu hỏi', exact: true }).click();
      await panel.getByRole('button', { name: 'Thử lại', exact: true }).click();
      await panel.getByRole('radio', { name: /Khi đất khô/ }).check();
      await page.reload();
      await open();
      await expect(panel.getByRole('radio', { name: /Khi đất khô/ })).toBeChecked();
      expect(requests).toHaveLength(1);
      await panel.getByRole('button', { name: 'Kiểm tra', exact: true }).click();
      await panel.getByRole('button', { name: 'Câu tiếp theo', exact: true }).click();
      for (let i = 2; i <= 10; i++) {
        await expect(panel.getByText(`Câu ${i}/10`, { exact: true })).toBeVisible();
        await panel.getByRole('button', { name: 'Bỏ qua câu này', exact: true }).click();
        await panel.getByRole('button', { name: i === 10 ? 'Hoàn thành câu hỏi' : 'Câu tiếp theo', exact: true }).click();
      }
      await expect(panel.getByText('Làm được sau gợi ý: 1 câu.')).toBeVisible();
      expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`questions-${width}-${highlight}.png`) });
      const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('lexiease:reading-review:session:v1')!));
      expect(saved.review.questions).toHaveLength(10);
      expect(saved.review.attempts.slice(0, 2).map((a: { result: string }) => a.result)).toEqual(['incorrect', 'correct']);
      expect(errors).toEqual([]);
    });
  }

  test(`partial questions require explicit acceptance (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const { requests, open, panel } = await setup(page, { partial: true });
    await open();
    await panel.getByRole('button', { name: 'Tôi đã đọc xong' }).click();
    await panel.getByRole('button', { name: 'Có, trả lời câu hỏi' }).click();
    await expect(panel.getByText('Đã tạo được 1/10 câu có căn cứ.')).toBeVisible();
    await expect(panel.getByText('Lan chăm sóc cây khi nào?', { exact: true })).toHaveCount(0);
    expect(requests).toHaveLength(3);
    expect(requests[1].slots).toHaveLength(9);
    await panel.getByRole('button', { name: 'Trả lời 1 câu', exact: true }).click();
    await expect(panel.getByText('Câu 1/1', { exact: true })).toBeVisible();
    await page.reload();
    await open();
    await expect(panel.getByText('Câu 1/1', { exact: true })).toBeVisible();
    expect(requests).toHaveLength(3);
  });
}
