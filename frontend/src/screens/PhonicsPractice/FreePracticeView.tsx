import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { Header } from '../../components/layout';
import { AudioButton } from '../../components/phonics';
import { useAuth } from '../../context/auth-context';
import { TONE_MARK_BY_NAME } from '../../data/phonics/toneMarks';
import { preloadPhonicsSpeech, usePhonicsAudio } from '../../hooks/usePhonicsAudio';
import { useStudyTimer } from '../../hooks/useStudyTimer';
import { recordLearningEvent } from '../../lib/api';
import { PhonicsVoicePicker } from './components/PhonicsVoicePicker';

type PracticeMode = 'all' | 'listen_pick' | 'blend_word' | 'pick_tone';
type QuestionKind = 'listen_pick' | 'blend_word' | 'pick_tone';

interface PracticeWord {
  id: string;
  word: string;
  parts: [string, string];
  baseWithoutTone: string;
  tone: 'ngang' | 'huyền' | 'sắc' | 'hỏi' | 'nặng';
  options: string[];
  chips: string[];
}

const PRACTICE_WORDS: PracticeWord[] = [
  { id: 'ca-sac', word: 'cá', parts: ['c', 'a'], baseWithoutTone: 'ca', tone: 'sắc', options: ['cà', 'cá', 'cả'], chips: ['c', 'a', 'o', 'ô'] },
  { id: 'co-hoi', word: 'cỏ', parts: ['c', 'o'], baseWithoutTone: 'co', tone: 'hỏi', options: ['co', 'cỏ', 'cọ'], chips: ['o', 'c', 'a', 'đ'] },
  { id: 'co-huyen', word: 'cò', parts: ['c', 'o'], baseWithoutTone: 'co', tone: 'huyền', options: ['cò', 'có', 'cô'], chips: ['c', 'o', 'ơ', 'l'] },
  { id: 'co-mu-hoi', word: 'cổ', parts: ['c', 'ô'], baseWithoutTone: 'cô', tone: 'hỏi', options: ['cô', 'cổ', 'cộ'], chips: ['ô', 'c', 'o', 'a'] },
  { id: 'de-ngang', word: 'dê', parts: ['d', 'ê'], baseWithoutTone: 'dê', tone: 'ngang', options: ['dê', 'đê', 'le'], chips: ['d', 'ê', 'đ', 'e'] },
  { id: 'do-hoi', word: 'đỏ', parts: ['đ', 'o'], baseWithoutTone: 'đo', tone: 'hỏi', options: ['đò', 'đỏ', 'đó'], chips: ['đ', 'o', 'd', 'ơ'] },
  { id: 'la-sac', word: 'lá', parts: ['l', 'a'], baseWithoutTone: 'la', tone: 'sắc', options: ['là', 'lá', 'lạ'], chips: ['l', 'a', 'e', 'ê'] },
  { id: 'co-huyen-o', word: 'cờ', parts: ['c', 'ơ'], baseWithoutTone: 'cơ', tone: 'huyền', options: ['cơ', 'cờ', 'cớ'], chips: ['c', 'ơ', 'o', 'l'] },
  { id: 'le-nang', word: 'lệ', parts: ['l', 'ê'], baseWithoutTone: 'lê', tone: 'nặng', options: ['lê', 'lề', 'lệ'], chips: ['l', 'ê', 'e', 'đ'] },
  { id: 'ba-huyen', word: 'bà', parts: ['b', 'a'], baseWithoutTone: 'ba', tone: 'huyền', options: ['ba', 'bà', 'bá'], chips: ['b', 'a', 'i', 'h'] },
  { id: 'ga-huyen', word: 'gà', parts: ['g', 'a'], baseWithoutTone: 'ga', tone: 'huyền', options: ['ga', 'gà', 'gả'], chips: ['g', 'a', 'b', 'o'] },
  { id: 'ho-hoi', word: 'hổ', parts: ['h', 'ô'], baseWithoutTone: 'hô', tone: 'hỏi', options: ['hồ', 'hổ', 'hộ'], chips: ['h', 'ô', 'g', 'i'] },
  { id: 'bia-ngang', word: 'bia', parts: ['b', 'ia'], baseWithoutTone: 'bia', tone: 'ngang', options: ['bi', 'bia', 'bìa'], chips: ['b', 'ia', 'i', 'a'] },
  { id: 'me-nang', word: 'mẹ', parts: ['m', 'e'], baseWithoutTone: 'me', tone: 'nặng', options: ['me', 'mè', 'mẹ'], chips: ['m', 'e', 'ê', 'b'] },
  { id: 'bo-sac', word: 'bố', parts: ['b', 'ô'], baseWithoutTone: 'bô', tone: 'sắc', options: ['bồ', 'bố', 'bộ'], chips: ['b', 'ô', 'o', 'm'] },
  { id: 'nha-huyen', word: 'nhà', parts: ['nh', 'a'], baseWithoutTone: 'nha', tone: 'huyền', options: ['nha', 'nhà', 'nhả'], chips: ['nh', 'a', 'n', 'h'] },
  { id: 'hoa-ngang', word: 'hoa', parts: ['h', 'oa'], baseWithoutTone: 'hoa', tone: 'ngang', options: ['hoa', 'hòa', 'họa'], chips: ['h', 'oa', 'o', 'a'] },
  { id: 'mua-ngang', word: 'mưa', parts: ['m', 'ưa'], baseWithoutTone: 'mưa', tone: 'ngang', options: ['mưa', 'mửa', 'mựa'], chips: ['m', 'ưa', 'u', 'a'] },
];

const TONE_OPTIONS: Array<{ value: PracticeWord['tone']; label: string; mark: string }> = [
  { value: 'ngang', label: 'Không dấu', mark: TONE_MARK_BY_NAME.ngang },
  { value: 'huyền', label: 'huyền', mark: TONE_MARK_BY_NAME.huyền },
  { value: 'sắc', label: 'sắc', mark: TONE_MARK_BY_NAME.sắc },
  { value: 'hỏi', label: 'hỏi', mark: TONE_MARK_BY_NAME.hỏi },
  { value: 'nặng', label: 'nặng', mark: TONE_MARK_BY_NAME.nặng },
];

const MODE_LABELS: Record<PracticeMode, string> = {
  all: 'Tất cả dạng bài',
  listen_pick: 'Nghe chọn từ',
  blend_word: 'Ghép âm',
  pick_tone: 'Chọn dấu thanh',
};

function emitToast(detail: { kind: 'success' | 'encouragement' | 'achievement'; title: string; message: string; xpGained?: number }) {
  window.dispatchEvent(new CustomEvent('gamification-toast', { detail }));
}

function fastCloseQuestionToasts() {
  window.dispatchEvent(new Event('gamification-toast-fast-close'));
}

export function FreePracticeView() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isPlaying, playAudio } = usePhonicsAudio();
  useStudyTimer(Boolean(user), 'free-practice');

  useEffect(() => () => fastCloseQuestionToasts(), []);

  const [mode, setMode] = useState<PracticeMode>('all');
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [blendedParts, setBlendedParts] = useState<string[]>([]);
  const [blendedTone, setBlendedTone] = useState<PracticeWord['tone'] | null>(null);
  const [isDone, setIsDone] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);

  const currentWord = PRACTICE_WORDS[index % PRACTICE_WORDS.length];
  useEffect(() => {
    preloadPhonicsSpeech([currentWord.word]);
  }, [currentWord]);

  const currentKind: QuestionKind = useMemo(() => {
    if (mode !== 'all') return mode;
    const cycle: QuestionKind[] = ['listen_pick', 'blend_word', 'pick_tone'];
    return cycle[index % cycle.length];
  }, [index, mode]);

  const playCurrent = useCallback((slow = false) => {
    playAudio('/assets/audio/silence.wav', { slow, text: currentWord.word });
  }, [currentWord, playAudio]);

  const markCorrect = useCallback(() => {
    setIsDone(true);
    setScore((s) => s + 1);
    setStreak((st) => st + 1);
    playAudio('/assets/audio/silence.wav', { text: currentWord.word });

    if (user) {
      void recordLearningEvent({
        eventKey: `practice:${currentWord.id}:${currentKind}:${Date.now()}`,
        eventType: 'practice_completed',
      })
        .then((res) => {
          emitToast({
            kind: 'success',
            title: 'Chính xác!',
            message: 'Bạn đang tích lũy thêm kinh nghiệm và thời gian luyện tập.',
            xpGained: res.accepted && res.awardedXp > 0 ? res.awardedXp : undefined,
          });
        })
        .catch(() => undefined);
    } else {
      emitToast({
        kind: 'success',
        title: 'Chính xác!',
        message: 'Bạn làm rất tốt! Đăng nhập để lưu điểm kinh nghiệm nhé.',
      });
    }
  }, [currentKind, currentWord, playAudio, user]);

  const markWrong = useCallback(() => {
    setStreak(0);
    playAudio('/assets/audio/silence.wav', { slow: true, text: currentWord.word });
    emitToast({
      kind: 'encouragement',
      title: 'Chưa đúng lần này',
      message: 'Mình nghe lại chậm hơn một chút và thử lại nhé.',
    });
  }, [currentWord, playAudio]);

  const handleListenOrTonePick = (choice: string, expected: string) => {
    if (isDone) return;
    setSelected(choice);
    if (choice === expected) {
      markCorrect();
    } else {
      markWrong();
    }
  };

  const needsTone = currentWord.tone !== 'ngang';

  const checkBlendComplete = (parts: string[], tone: PracticeWord['tone'] | null) => {
    if (parts.length < 2) return;
    if (needsTone && !tone) return;
    const partsMatch = parts[0] === currentWord.parts[0] && parts[1] === currentWord.parts[1];
    const toneMatch = !needsTone || tone === currentWord.tone;
    if (partsMatch && toneMatch) {
      markCorrect();
    } else {
      markWrong();
    }
  };

  const handleTapChip = (chip: string) => {
    if (isDone || blendedParts.length >= 2) return;
    const next = [...blendedParts, chip];
    setBlendedParts(next);
    checkBlendComplete(next, blendedTone);
  };

  const handleSelectBlendTone = (tone: PracticeWord['tone']) => {
    if (isDone) return;
    setBlendedTone(tone);
    checkBlendComplete(blendedParts, tone);
  };

  const handleNext = () => {
    fastCloseQuestionToasts();
    setSelected(null);
    setBlendedParts([]);
    setBlendedTone(null);
    setIsDone(false);
    setIndex((i) => (i + 1) % PRACTICE_WORDS.length);
  };

  const handleChangeMode = (nextMode: PracticeMode) => {
    fastCloseQuestionToasts();
    setMode(nextMode);
    setSelected(null);
    setBlendedParts([]);
    setBlendedTone(null);
    setIsDone(false);
  };

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <Header />
      <main className="mx-auto max-w-4xl px-4 pb-16 pt-28 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-label text-sm font-strong text-tertiary">Luyện tập tự do</p>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl font-strong tracking-display text-on-surface">
              Ôn tập âm, vần và dấu thanh
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <PhonicsVoicePicker />
            <Button variant="secondary" size="md" icon="arrow_back" iconPosition="left" onClick={() => navigate('/phonics')}>
              Về bài học
            </Button>
            <Button variant="secondary" size="md" icon="emoji_events" iconPosition="left" onClick={() => navigate('/achievement')}>
              Xem thành tựu
            </Button>
          </div>
        </div>

        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3" aria-label="Thống kê buổi luyện tập">
          <div className="rounded-card bg-surface-container-lowest p-4 shadow-ui-float">
            <p className="font-label text-sm text-on-surface-variant">Đã trả lời đúng</p>
            <p className="mt-1 font-display text-2xl font-strong text-primary">{score} câu</p>
          </div>
          <div className="rounded-card bg-surface-container-lowest p-4 shadow-ui-float">
            <p className="font-label text-sm text-on-surface-variant">Chuỗi đúng liên tiếp</p>
            <p className="mt-1 font-display text-2xl font-strong text-tertiary">{streak} câu</p>
          </div>
          <div className="rounded-card bg-surface-container-lowest p-4 shadow-ui-float">
            <p className="font-label text-sm text-on-surface-variant">Dạng bài đang luyện</p>
            <p className="mt-1 font-label text-lg font-strong text-on-surface">{MODE_LABELS[currentKind]}</p>
          </div>
        </section>

        <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Chọn dạng bài luyện tập">
          {(Object.keys(MODE_LABELS) as PracticeMode[]).map((item) => {
            const active = mode === item;
            return (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleChangeMode(item)}
                className={`min-h-[44px] whitespace-nowrap rounded-full px-4 py-2 font-label text-sm font-emphasis transition-colors active:scale-press motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  active
                    ? 'bg-on-surface text-surface'
                    : 'bg-surface-container-low text-on-surface hover:bg-surface-container dark:hover:bg-white/[0.08]'
                }`}
              >
                {MODE_LABELS[item]}
              </button>
            );
          })}
        </div>

        <section className="mt-6 rounded-panel bg-surface-container-lowest p-6 sm:p-8 shadow-ui-float">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center rounded-full bg-primary-fixed px-3 py-1 font-label text-sm font-strong text-on-primary-fixed">
              {MODE_LABELS[currentKind]}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <AudioButton
                label="Nghe mẫu"
                variant="secondary"
                size="md"
                isPlaying={isPlaying}
                onClick={() => playCurrent(false)}
              />
              <Button variant="secondary" size="md" icon="slow_motion_video" iconPosition="left" onClick={() => playCurrent(true)}>
                Nghe chậm
              </Button>
            </div>
          </div>

          {currentKind === 'listen_pick' && (
            <div className="mt-8">
              <h2 className="text-center font-label text-xl sm:text-2xl font-strong text-on-surface">
                Nghe tiếng mẫu và chọn cách viết đúng
              </h2>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {currentWord.options.map((option) => {
                  const chosen = selected === option;
                  const right = chosen && option === currentWord.word;
                  const wrong = chosen && option !== currentWord.word;
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={isDone}
                      onClick={() => handleListenOrTonePick(option, currentWord.word)}
                      className={`min-h-24 rounded-card border-2 px-4 py-4 font-display text-3xl font-strong transition-colors disabled:cursor-default ${
                        right
                          ? 'border-success bg-success-container text-on-success-container'
                          : wrong
                            ? 'border-error bg-error-container text-on-error-container'
                            : 'border-outline-variant bg-surface-container-low text-on-surface hover:border-primary'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {currentKind === 'blend_word' && (() => {
            const blendToneMark = TONE_OPTIONS.find((t) => t.value === blendedTone)?.mark;
            return (
              <div className="mt-8 flex flex-col items-center">
                <h2 className="text-center font-label text-xl sm:text-2xl font-strong text-on-surface">
                  {needsTone
                    ? `Ghép âm đầu, vần và chọn dấu thanh cho tiếng “${currentWord.word}”`
                    : `Ghép âm đầu và vần để tạo tiếng “${currentWord.word}”`}
                </h2>
                <div className="mt-6 flex flex-wrap items-end justify-center gap-x-4 gap-y-3">
                  <div
                    className={`grid h-[88px] w-[88px] place-items-center rounded-card border-2 font-display text-4xl font-strong ${
                      isDone
                        ? 'border-success bg-success-container text-on-success-container'
                        : blendedParts[0]
                          ? 'border-outline-variant bg-surface-container-low text-on-surface'
                          : 'border-dashed border-outline bg-surface-container-low text-on-surface'
                    }`}
                    aria-label="Ô phụ âm"
                  >
                    {blendedParts[0] ?? <span className="font-label text-sm font-normal text-on-surface-variant">Phụ âm</span>}
                  </div>

                  <span className="pb-7 text-2xl font-strong text-secondary" aria-hidden="true">+</span>

                  <div className="flex flex-col items-center gap-2">
                    {needsTone && (
                      <div
                        className={`grid h-14 w-[72px] place-items-center rounded-card border-2 font-display text-3xl ${
                          isDone
                            ? 'border-success bg-success-container text-on-success-container'
                            : blendToneMark
                              ? 'border-outline-variant bg-surface-container-low text-on-surface'
                              : 'border-dashed border-outline bg-surface-container-low text-on-surface'
                        }`}
                        aria-label="Ô dấu thanh"
                      >
                        {blendToneMark ?? <span className="font-label text-sm text-on-surface-variant">Dấu</span>}
                      </div>
                    )}
                    <div
                      className={`grid h-[88px] w-[88px] place-items-center rounded-card border-2 font-display text-4xl font-strong ${
                        isDone
                          ? 'border-success bg-success-container text-on-success-container'
                          : blendedParts[1]
                            ? 'border-outline-variant bg-surface-container-low text-on-surface'
                            : 'border-dashed border-outline bg-surface-container-low text-on-surface'
                      }`}
                      aria-label="Ô nguyên âm"
                    >
                      {blendedParts[1] ?? <span className="font-label text-sm font-normal text-on-surface-variant">Nguyên âm</span>}
                    </div>
                  </div>

                  <span className="pb-7 material-symbols-outlined text-2xl text-secondary" aria-hidden="true">arrow_forward</span>

                  <div
                    className={`grid h-[88px] w-[88px] place-items-center rounded-card border-2 font-display text-3xl font-strong ${
                      isDone
                        ? 'border-success bg-success-container text-on-success-container'
                        : 'border-outline-variant bg-surface-container-low text-on-surface-variant'
                    }`}
                    aria-label={isDone ? `Kết quả ${currentWord.word}` : 'Kết quả chưa biết'}
                  >
                    {isDone ? currentWord.word : <span className="font-label text-sm font-normal">Kết quả</span>}
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  {currentWord.chips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={isDone}
                      onClick={() => handleTapChip(chip)}
                      className="min-h-14 min-w-16 rounded-card border-2 border-outline-variant bg-surface-container-lowest px-5 py-3 font-display text-2xl font-strong text-on-surface transition-colors hover:border-primary disabled:opacity-60"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                {needsTone && (
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5" aria-label="Chọn dấu thanh">
                    {TONE_OPTIONS.filter((t) => t.value !== 'ngang').map((toneOpt) => {
                      const active = blendedTone === toneOpt.value;
                      return (
                        <button
                          key={toneOpt.value}
                          type="button"
                          disabled={isDone}
                          onClick={() => handleSelectBlendTone(toneOpt.value)}
                          className={`min-h-12 rounded-card border-2 px-4 py-2 font-label text-sm font-strong transition-colors disabled:opacity-60 ${
                            active
                              ? 'border-primary bg-primary-fixed text-on-primary-fixed'
                              : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary'
                          }`}
                        >
                          <span className="mr-1.5 font-display text-xl">{toneOpt.mark}</span>
                          {toneOpt.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {!isDone && (blendedParts.length > 0 || blendedTone !== null) && (
                  <div className="mt-4">
                    <Button
                      variant="secondary"
                      size="md"
                      icon="backspace"
                      iconPosition="left"
                      onClick={() => {
                        setBlendedParts([]);
                        setBlendedTone(null);
                      }}
                    >
                      Chọn lại
                    </Button>
                  </div>
                )}
              </div>
            );
          })()}

          {currentKind === 'pick_tone' && (() => {
            const pickedToneMark = TONE_OPTIONS.find((t) => t.value === selected)?.mark;
            return (
              <div className="mt-8 flex flex-col items-center">
                <h2 className="text-center font-label text-xl sm:text-2xl font-strong text-on-surface">
                  Nghe tiếng mẫu và chọn dấu thanh đặt trên tiếng “{currentWord.baseWithoutTone}”
                </h2>
                <div className="mt-6 flex flex-col items-center gap-2">
                  {selected !== 'ngang' && (
                    <div
                      className={`grid h-14 w-[72px] place-items-center rounded-card border-2 font-display text-3xl ${
                        isDone
                          ? 'border-success bg-success-container text-on-success-container'
                          : pickedToneMark
                            ? 'border-outline-variant bg-surface-container-low text-on-surface'
                            : 'border-dashed border-outline bg-surface-container-low text-on-surface'
                      }`}
                      aria-label="Ô dấu thanh"
                    >
                      {pickedToneMark ?? <span className="font-label text-sm text-on-surface-variant">Dấu</span>}
                    </div>
                  )}
                  <div
                    className={`grid h-[88px] min-w-[110px] place-items-center rounded-card border-2 px-4 font-display text-4xl font-strong ${
                      isDone
                        ? 'border-success bg-success-container text-on-success-container'
                        : 'border-outline-variant bg-surface-container-lowest text-on-surface'
                    }`}
                  >
                    {isDone ? currentWord.word : currentWord.baseWithoutTone}
                  </div>
                </div>
                <div className="mt-6 grid w-full grid-cols-2 gap-3 sm:grid-cols-5">
                  {TONE_OPTIONS.map((toneOption) => {
                    const chosen = selected === toneOption.value;
                    const right = chosen && toneOption.value === currentWord.tone;
                    const wrong = chosen && toneOption.value !== currentWord.tone;
                    return (
                      <button
                        key={toneOption.value}
                        type="button"
                        disabled={isDone}
                        onClick={() => handleListenOrTonePick(toneOption.value, currentWord.tone)}
                        className={`min-h-20 rounded-card border-2 px-3 py-3 text-center transition-colors disabled:cursor-default ${
                          right
                            ? 'border-success bg-success-container text-on-success-container'
                            : wrong
                              ? 'border-error bg-error-container text-on-error-container'
                              : 'border-outline-variant bg-surface-container-low text-on-surface hover:border-primary'
                        }`}
                      >
                        <span className="block font-display text-2xl">{toneOption.mark}</span>
                        <span className="mt-1 block font-label text-sm font-strong">{toneOption.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-5">
            <Button variant="secondary" size="md" icon="skip_next" iconPosition="right" onClick={handleNext}>
              Đổi câu khác
            </Button>
            {isDone && (
              <Button variant="primary-solid" size="lg" icon="arrow_forward" iconPosition="right" onClick={handleNext}>
                Câu tiếp theo
              </Button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
