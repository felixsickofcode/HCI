import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import type { LearningItemResult } from '../../../lib/learning-results';
import { checkReadingSentence, type ReadingLesson } from '../../../lib/reading-lessons';
import { installWordRecordingMock, MockMediaRecorder } from '../../../test/word-recording-mock';
import type { WordReadingOutcome } from '../../../types/word-reading';
import { SentenceReadingPractice } from './SentenceReadingPractice';

vi.mock('../../../lib/reading-lessons', () => ({ checkReadingSentence: vi.fn() }));
vi.mock('../../../context/DisplaySettingsProvider', async importOriginal => {
  const original = await importOriginal<typeof import('../../../context/DisplaySettingsProvider')>();
  return { ...original, useDisplaySettings: () => ({ settings: original.DEFAULTS }) };
});

const lesson: ReadingLesson = {
  id: 'reading:cat', title: 'Chú mèo', description: '', icon: 'pets', contentVersion: 'v1',
  sentences: [{ id: 'sentence:1', text: 'Lan có một con mèo.' }, { id: 'sentence:2', text: 'Mèo ra sân.' }],
  questions: [],
};

function savedItem(outcome: WordReadingOutcome, transcript: string): LearningItemResult {
  return {
    itemId: 'sentence:1', step: 5, kind: 'sentence_reading', target: lesson.sentences[0].text,
    status: 'completed', attemptCount: 1, listenCount: 0, automaticListenCount: 0, skipCount: 0,
    technicalErrorCount: 0, reviewRequested: false, firstResult: null, latestValidResult: null, lastError: null,
    updatedAt: '', latestResult: { actionId: 'speech', recordedAt: '', outcome, transcript },
  };
}

function renderPractice(overrides: Partial<ComponentProps<typeof SentenceReadingPractice>> = {}) {
  const props = {
    lesson, items: [], sessionId: 'session', authenticated: true, busy: false,
    onAction: vi.fn().mockResolvedValue(undefined), onRefresh: vi.fn().mockResolvedValue(undefined),
    onComplete: vi.fn(), onListen: vi.fn(), stopSpeech: vi.fn(), registerStop: vi.fn(), ...overrides,
  };
  render(<MemoryRouter><SentenceReadingPractice {...props} /></MemoryRouter>);
  return props;
}

async function recordSentence(button = 'Bấm để đọc') {
  fireEvent.click(screen.getByRole('button', { name: button }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Dừng thu' })).toBeInTheDocument());
  act(() => MockMediaRecorder.instances.at(-1)!.emitData());
  fireEvent.click(screen.getByRole('button', { name: 'Dừng thu' }));
}

describe('sentence reading comparison', () => {
  let media: ReturnType<typeof installWordRecordingMock>;
  beforeEach(() => {
    media = installWordRecordingMock();
    vi.mocked(checkReadingSentence).mockReset();
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  });
  afterEach(() => { media.restore(); vi.restoreAllMocks(); });

  it('compares a newly recognized sentence without displaying a word-by-word explanation list', async () => {
    vi.mocked(checkReadingSentence).mockImplementation(async input => ({
      attemptId: input.attemptId, itemId: input.itemId, outcome: 'not_matched', transcript: 'Lan có một con méo.', provider: 'test', model: 'test',
    }));
    const props = renderPractice();
    await recordSentence();
    await screen.findByText('Máy nghe được:', { exact: false });
    expect(screen.queryByRole('list', { name: 'Các từ chưa khớp' })).not.toBeInTheDocument();
    expect(screen.queryByText('Cần đọc “mèo”, máy nghe “méo”.')).not.toBeInTheDocument();
    expect(within(screen.getByLabelText('Câu mẫu')).getByRole('mark')).toHaveTextContent('mèo');
    expect(screen.getAllByRole('mark').map(mark => mark.textContent)).toEqual(['mèo', 'méo']);
    expect(screen.getByText('Máy nghe được:', { exact: false })).toHaveTextContent('Lan có một con méo.');
    expect(screen.getByRole('button', { name: 'Thu lại' })).toBeEnabled();
    expect(props.onRefresh).toHaveBeenCalledOnce();
  });

  it.each([
    ['Lan có con mèo.', 'Chưa nghe thấy từ “một”.', ['một']],
    ['Lan có một con mèo nhỏ.', 'Máy nghe thêm từ “nhỏ”.', ['nhỏ']],
  ])('restores precise highlights from saved speech: %s', (transcript, description, markedWords) => {
    renderPractice({ items: [savedItem('not_matched', transcript)] });
    expect(screen.getAllByRole('mark').map(mark => mark.textContent)).toEqual(markedWords);
    expect(screen.getByRole('mark')).toHaveAttribute('aria-label', description);
    expect(screen.queryByText(description)).not.toBeInTheDocument();
    expect(checkReadingSentence).not.toHaveBeenCalled();
  });

  it.each<[WordReadingOutcome, string]>([
    ['matched', 'LAN CÓ MỘT CON MÈO!'],
    ['unclear', 'Lan có một con méo.'],
    ['unclear', ''],
    ['not_matched', '...'],
    ['not_matched', ''],
  ])('does not mark word errors for %s speech with transcript %s', (outcome, transcript) => {
    renderPractice({ items: [savedItem(outcome, transcript)] });
    expect(screen.queryByRole('mark')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Các từ chưa khớp' })).not.toBeInTheDocument();
    if (outcome === 'unclear') expect(screen.getByText('Máy chưa nghe rõ lần này.', { exact: false })).toBeInTheDocument();
  });

  it('clears old highlights when recording again and replaces them with the new result', async () => {
    vi.mocked(checkReadingSentence).mockImplementation(async input => ({
      attemptId: input.attemptId, itemId: input.itemId, outcome: 'matched', transcript: lesson.sentences[0].text, provider: 'test', model: 'test',
    }));
    renderPractice({ items: [savedItem('not_matched', 'Lan có một con méo.')] });
    fireEvent.click(screen.getByRole('button', { name: 'Thu lại' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Dừng thu' })).toBeInTheDocument());
    expect(screen.queryByRole('mark')).not.toBeInTheDocument();
    act(() => MockMediaRecorder.instances[0].emitData());
    fireEvent.click(screen.getByRole('button', { name: 'Dừng thu' }));
    await screen.findByText('Nội dung máy nghe được khớp với câu mẫu.');
    expect(screen.queryByRole('mark')).not.toBeInTheDocument();
  });

  it('leaves comparison feedback behind when moving to the next sentence', async () => {
    renderPractice({ items: [savedItem('not_matched', 'Lan có một con méo.')] });
    fireEvent.click(screen.getByRole('button', { name: 'Câu tiếp theo' }));
    await waitFor(() => expect(screen.getByLabelText('Câu mẫu')).toHaveTextContent('Mèo ra sân.'));
    expect(screen.queryByRole('mark')).not.toBeInTheDocument();
    expect(screen.queryByText('Máy nghe được:', { exact: false })).not.toBeInTheDocument();
  });
});
