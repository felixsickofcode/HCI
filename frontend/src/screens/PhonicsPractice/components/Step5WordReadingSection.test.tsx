import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../lib/api';
import { checkWordReading } from '../../../lib/word-reading';
import { installWordRecordingMock, MockMediaRecorder } from '../../../test/word-recording-mock';
import type { WordPracticeCatalog, WordReadingOutcome } from '../../../types/word-reading';
import { Step5WordReadingSection } from './Step5WordReadingSection';

const sampleAudio = vi.hoisted(() => ({ playAudio: vi.fn(), stop: vi.fn(), clearNotification: vi.fn() }));
vi.mock('../../../hooks/usePhonicsAudio', () => ({ usePhonicsAudio: () => ({ ...sampleAudio, isPlaying: false, activeUrl: null, lastNotification: null }) }));
vi.mock('../../../lib/word-reading', () => ({ getWordPracticeCatalog: vi.fn(), checkWordReading: vi.fn() }));
const catalog: WordPracticeCatalog = {
  lessonId: 'bai-01', chapterId: 'chapter-1', contentVersion: '1',
  items: [{ id: 's5-ca', word: 'cà' }, { id: 's5-co', word: 'cò' }],
};

describe('Step5WordReadingSection', () => {
  let media: ReturnType<typeof installWordRecordingMock>;
  beforeEach(() => {
    media = installWordRecordingMock();
    vi.mocked(checkWordReading).mockReset();
    Object.values(sampleAudio).forEach((mock) => mock.mockClear());
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  });
  afterEach(() => { media.restore(); vi.restoreAllMocks(); });

  it('lets guests listen or skip while explaining that microphone practice needs sign in', async () => {
    const onAction = vi.fn();
    const onComplete = vi.fn();
    render(<MemoryRouter><Step5WordReadingSection lessonId="bai-01" sessionId={null} authenticated={false} catalog={catalog} onAction={onAction} onComplete={onComplete} /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Bắt đầu thu' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', '/login');
    fireEvent.click(screen.getByRole('button', { name: 'Nghe mẫu' }));
    expect(sampleAudio.playAudio).toHaveBeenCalledWith('', { text: 'cà' });
    await waitFor(() => expect(onAction).toHaveBeenCalledWith('s5-ca', 'listened'));
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ qua từ này' }));
    await waitFor(() => expect(screen.getByText('Từ 2 / 2')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ qua từ này' }));
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(media.getUserMedia).not.toHaveBeenCalled();
  });

  it.each<[WordReadingOutcome, string]>([
    ['matched', 'Khớp với từ cần đọc.'],
    ['not_matched', 'Chưa khớp với từ cần đọc.'],
    ['unclear', 'Máy chưa nghe rõ lần này.'],
  ])('displays %s feedback without autoplaying the answer', async (outcome, message) => {
    vi.mocked(checkWordReading).mockImplementation(async (input) => ({ attemptId: input.attemptId, itemId: input.itemId, outcome, transcript: outcome === 'unclear' ? '' : 'ca', provider: 'groq', model: 'whisper-large-v3' }));
    render(<MemoryRouter><Step5WordReadingSection lessonId="bai-01" sessionId="session" authenticated catalog={catalog} onComplete={vi.fn()} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu thu' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Dừng thu' })).toBeInTheDocument());
    expect(screen.getByText('Micro đang thu. Bạn đọc từ này nhé.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nghe mẫu' })).toBeDisabled();
    act(() => MockMediaRecorder.instances[0].emitData());
    fireEvent.click(screen.getByRole('button', { name: 'Dừng thu' }));
    await waitFor(() => expect(screen.getByText(message, { exact: false })).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Từ tiếp theo' })).toBeEnabled();
    expect(sampleAudio.playAudio).not.toHaveBeenCalled();
    expect(media.trackStop).toHaveBeenCalled();
  });

  it('offers retry for a service error without marking the word as not matched', async () => {
    vi.mocked(checkWordReading).mockRejectedValue(new ApiError('rate limit', 429));
    render(<MemoryRouter><Step5WordReadingSection lessonId="bai-01" sessionId="session" authenticated catalog={catalog} onComplete={vi.fn()} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu thu' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Dừng thu' })).toBeInTheDocument());
    act(() => MockMediaRecorder.instances[0].emitData());
    fireEvent.click(screen.getByRole('button', { name: 'Dừng thu' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('giới hạn lượt dùng');
    expect(screen.getByRole('button', { name: 'Gửi lại bản thu' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Từ tiếp theo' })).toBeDisabled();
    expect(screen.queryByText('Chưa khớp với từ cần đọc.', { exact: false })).not.toBeInTheDocument();
  });
});
