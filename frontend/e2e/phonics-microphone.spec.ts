import { expect, test, type Page, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { LearningAction, LearningItemResult, LearningSession } from '../src/lib/learning-results';
import type { WordReadingOutcome } from '../src/types/word-reading';
import { installSyntheticMicrophone } from './helpers/synthetic-audio';

// The browser records actual synthetic audio. Only network services are replaced;
// no microphone permission, real learner audio, Groq calls, or database writes.
const source = JSON.parse(readFileSync('../app/data/phonics_word_practice.json', 'utf8'))['bai-01'];
const words: Array<{ id: string; word: string }> = source.step5.items;
const catalog = {
  lessonId: 'bai-01', chapterId: source.chapterId, contentVersion: source.contentVersion,
  items: words,
  learningItems: [
    ...source.step1.sounds.map((item: { id: string }, index: number) => ({ id: item.id, index, step: 1, kind: 'sound' })),
    ...source.step1.tones.map((item: { id: string }, index: number) => ({ id: item.id, index, step: 1, kind: 'tone' })),
    ...[2, 3, 4].flatMap(step => source[`step${step}`].items.map((item: { id: string }, index: number) => ({ id: item.id, index, step, kind: 'exercise' }))),
  ],
};

interface RecordedUpload { attemptId: string; itemId: string; audio: Buffer; route: Route }

function makeItem(id: string, target: string): LearningItemResult {
  return { itemId: id, step: 5, kind: 'word_reading', target, status: 'not_started',
    attemptCount: 0, listenCount: 0, automaticListenCount: 0, skipCount: 0, technicalErrorCount: 0,
    reviewRequested: false, firstResult: null, latestResult: null, latestValidResult: null,
    lastError: null, updatedAt: new Date().toISOString() };
}

async function setupMicrophoneBrowser(page: Page) {
  await page.addInitScript(installSyntheticMicrophone);
  await page.addInitScript(() => {
    localStorage.setItem('token', 'e2e-word-reading-token');
    localStorage.setItem('display-settings', JSON.stringify({ theme: 'cream', reduceMotion: true }));
  });
  const uploads: RecordedUpload[] = [];
  const session: LearningSession = {
    sessionId: '5be879ab-bf54-49d0-934e-23f991f4dc12', lessonId: 'bai-01', chapterId: source.chapterId,
    contentVersion: source.contentVersion, currentStep: 5, currentItemId: words[0].id,
    status: 'in_progress', startedAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    finishedAt: null, items: words.map(word => makeItem(word.id, word.word)),
  };
  const actionIds = new Set<string>();
  await page.route('**/api/v1/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace('/api/v1', '');
    if (request.method() === 'OPTIONS') { await route.fulfill({ status: 204 }); return; }
    if (path === '/auth/me') { await route.fulfill({ json: { id: 71, email: 'e2e@example.test', fullName: 'Người học thử', isActive: true, createdAt: '2026-12-10T00:00:00Z' } }); return; }
    if (path === '/me/display-settings') { await route.fulfill({ json: { display: { theme: 'cream', reduceMotion: true } } }); return; }
    if (path === '/me/achievements') { await route.fulfill({ json: { xp: 0, level: 1, rankTitle: 'Bắt đầu', xpToNextLevel: 100, nextLevelXp: 100, levelProgressPercent: 0, streakDays: 0, lastLoginDate: null, completedLessons: [], totalStudySeconds: 0, pdfUploadCount: 0, achievements: [], updatedAt: new Date().toISOString() } }); return; }
    if (path === '/me/achievements/events') { await route.fulfill({ json: { accepted: false, awardedXp: 0, totalXp: 0 } }); return; }
    if (path === '/phonics/lessons/bai-01/word-practice') { await route.fulfill({ json: catalog }); return; }
    if (path === '/me/learning-sessions' || path === `/me/learning-sessions/${session.sessionId}`) { await route.fulfill({ json: session }); return; }
    if (path.endsWith('/actions')) {
      const action = request.postDataJSON() as LearningAction;
      if (!actionIds.has(action.actionId)) {
        actionIds.add(action.actionId);
        const item = session.items.find(value => value.itemId === action.itemId);
        if (action.actionType === 'checkpoint') { session.currentStep = Number(action.itemId.match(/^step(\d):/)?.[1] || 1); session.currentItemId = action.itemId; }
        if (item && action.actionType === 'listened') item.listenCount += 1;
        if (item && action.actionType === 'skipped') { item.status = 'skipped'; item.skipCount += 1; }
        if (item && action.actionType === 'review_requested') item.reviewRequested = true;
      }
      await route.fulfill({ json: session }); return;
    }
    if (path === '/phonics/speech-attempts') {
      const data = request.postDataBuffer()!;
      const text = data.toString('utf8');
      const field = (name: string) => text.match(new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]+)`))?.[1] || '';
      const audioHeader = data.indexOf(Buffer.from('name="audio";'));
      const start = data.indexOf(Buffer.from('\r\n\r\n'), audioHeader) + 4;
      const boundary = request.headers()['content-type'].match(/boundary=(.+)$/)![1];
      const end = data.indexOf(Buffer.from(`\r\n--${boundary}`), start);
      uploads.push({ attemptId: field('attemptId'), itemId: field('itemId'), audio: data.subarray(start, end), route });
      return; // The test releases this response after asserting the processing state.
    }
    if (path.startsWith('/tts/')) { await route.fulfill({ status: 503, json: { detail: 'Âm mẫu chưa dùng trong kiểm thử này.' } }); return; }
    await route.fulfill({ status: 404, json: { detail: `Unexpected test request: ${path}` } });
  });

  return {
    uploads,
    session,
    async reply(upload: RecordedUpload, outcome: WordReadingOutcome, transcript: string) {
      const result = { attemptId: upload.attemptId, itemId: upload.itemId, outcome, transcript, provider: 'groq', model: 'whisper-large-v3' };
      const item = session.items.find(value => value.itemId === upload.itemId)!;
      const record = { actionId: upload.attemptId, outcome, transcript, provider: result.provider, model: result.model, recordedAt: new Date().toISOString() };
      item.firstResult ??= record;
      item.latestResult = record;
      if (outcome !== 'unclear') item.latestValidResult = record;
      item.status = 'completed';
      item.attemptCount += 1;
      await upload.route.fulfill({ json: result });
    },
  };
}

async function recordCurrentWord(page: Page, uploads: RecordedUpload[]) {
  const previous = uploads.length;
  await page.getByRole('button', { name: /^(Bắt đầu thu|Thu lại)$/ }).click();
  await expect(page.getByText('Micro đang thu. Bạn đọc từ này nhé.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nghe mẫu' })).toBeDisabled();
  // Wait for enough actual samples, even when Windows schedules timers slowly.
  const initialFrames = await page.evaluate(() => (window as unknown as { __wordTestFrames: number[] }).__wordTestFrames.at(-1)!);
  await expect.poll(async () => page.evaluate(initial =>
    (window as unknown as { __wordTestFrames: number[] }).__wordTestFrames.at(-1)! - initial, initialFrames)).toBeGreaterThanOrEqual(60);
  await page.getByRole('button', { name: 'Dừng thu', exact: true }).click();
  await expect(page.getByText('Đang nhận dạng bản thu…')).toBeVisible();
  await expect.poll(() => uploads.length).toBe(previous + 1);
  const upload = uploads[previous];
  expect(upload.audio.length).toBeGreaterThan(100);
  expect(upload.audio.subarray(0, 4).toString()).toBe('RIFF');
  expect(upload.audio.subarray(8, 12).toString()).toBe('WAVE');
  expect(upload.audio.readUInt16LE(22)).toBe(1);
  expect(upload.audio.readUInt32LE(24)).toBe(16000);
  expect(upload.audio.readUInt16LE(34)).toBe(16);
  expect(await page.evaluate(() => (window as unknown as { __wordTestStreams: MediaStream[] }).__wordTestStreams.every(stream => stream.getTracks().every(track => track.readyState === 'ended')))).toBe(true);
  return upload;
}

test('records real browser audio, retries one upload idempotently, and restores feedback after step changes and reload', async ({ page }) => {
  const backend = await setupMicrophoneBrowser(page);
  await page.goto('/phonics/bai-01');
  await expect(page.getByRole('heading', { name: 'Luyện đọc từ', exact: true })).toBeVisible();
  const first = await recordCurrentWord(page, backend.uploads);
  await first.route.fulfill({ status: 503, json: { detail: 'Temporary speech outage' } });
  await expect(page.getByRole('alert')).toContainText('tạm thời chưa dùng được');
  await expect(page.getByRole('button', { name: 'Từ tiếp theo' })).toBeDisabled();
  await page.getByRole('button', { name: 'Gửi lại bản thu', exact: true }).click();
  await expect.poll(() => backend.uploads.length).toBe(2);
  const retry = backend.uploads[1];
  expect(retry.attemptId).toBe(first.attemptId);
  expect(retry.audio).toEqual(first.audio);
  await backend.reply(retry, 'matched', words[0].word);
  await expect(page.getByText('Khớp với từ cần đọc.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: /Nghe và chọn từ/ }).click();
  await page.getByRole('button', { name: '5 Luyện đọc từ', exact: true }).click();
  await expect(page.getByText('Khớp với từ cần đọc.', { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Khớp với từ cần đọc.', { exact: false })).toBeVisible();
  const newClip = await recordCurrentWord(page, backend.uploads);
  expect(newClip.attemptId).not.toBe(first.attemptId);
  await backend.reply(newClip, 'not_matched', 'ca');
  await expect(page.getByText('Chưa khớp với từ cần đọc.', { exact: false })).toBeVisible();
  await expect(page.getByText('Máy nghe được:', { exact: false })).toContainText('ca');
  await page.getByRole('button', { name: 'Từ tiếp theo', exact: true }).click();
  await expect(page.getByText('Từ 2 / 5', { exact: true })).toBeVisible();
  const unclearClip = await recordCurrentWord(page, backend.uploads);
  await backend.reply(unclearClip, 'unclear', '');
  await expect(page.getByText('Máy chưa nghe rõ lần này.', { exact: false })).toBeVisible();
  await page.screenshot({ path: 'test-results/phonics-microphone-unclear.png', fullPage: true });
});

test('rejects a silent recording locally without submitting or grading it', async ({ page }) => {
  const backend = await setupMicrophoneBrowser(page);
  await page.goto('/phonics/bai-01');
  await expect(page.getByRole('heading', { name: 'Luyện đọc từ', exact: true })).toBeVisible();
  await page.evaluate(() => { (window as unknown as { __wordTestAmplitude: number }).__wordTestAmplitude = 0; });
  await page.getByRole('button', { name: 'Bắt đầu thu', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Đang chuẩn bị micro. Bạn chờ một chút nhé.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hủy thu', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Nghe mẫu' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Dừng thu', exact: true })).toBeVisible();
  const initialFrames = await page.evaluate(() => (window as unknown as { __wordTestFrames: number[] }).__wordTestFrames.at(-1)!);
  await expect.poll(async () => page.evaluate(initial =>
    (window as unknown as { __wordTestFrames: number[] }).__wordTestFrames.at(-1)! - initial, initialFrames)).toBeGreaterThanOrEqual(60);
  await page.getByRole('button', { name: 'Dừng thu', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Âm thu quá nhỏ hoặc chưa nghe rõ');
  expect(backend.uploads).toHaveLength(0);
  await expect(page.getByRole('button', { name: 'Thu lại', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Gửi lại bản thu', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Từ tiếp theo', exact: true })).toBeDisabled();
  await expect(page.getByText('Chưa khớp với từ cần đọc.', { exact: false })).toHaveCount(0);
});
