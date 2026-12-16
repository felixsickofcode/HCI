import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/common';
import { AuthContext } from '../../context/auth-context';
import { phonicsCurriculum } from '../../data/lessons/phonicsCurriculum';
import {
  PHONICS_WORLDS,
  getChapterStarSummary,
  getCurrentChapterIndex,
  getWorldByChapterId,
  isChapterCompleted,
} from '../../data/lessons/phonicsWorlds';
import { LESSON_FONT_CLASS } from '../../types/phonics';
import { PhonicsShell } from './components/PhonicsShell';
import { PhonicsWorldMap } from './components/PhonicsWorldMap';
import { mergeLessonStars, usePhonicsChapterData } from './useChapterSummary';
import { usePhonicsProgress } from './usePhonicsProgress';

/**
 * Trang Tiến trình học (`/phonics/progress`): giao diện tĩnh của bản đồ 7 vùng đất,
 * đồng bộ cấu trúc thanh đầu trang và thẻ nổi của LexiEase.
 */
export const PhonicsProgressView: React.FC = () => {
  const navigate = useNavigate();
  const auth = React.useContext(AuthContext);
  const user = auth?.user ?? null;
  const { completedLessonIds: legacyCompletedIds, lessonStars } = usePhonicsProgress(user);
  const { completedLessonIds: chapterCompletedIds, derivedLessonStars } = usePhonicsChapterData(user?.id ?? null, '');
  const mergedLessonStars = useMemo(
    () => mergeLessonStars(derivedLessonStars, lessonStars),
    [derivedLessonStars, lessonStars],
  );
  const completedLessonIds = useMemo(
    () => [...new Set([...chapterCompletedIds, ...legacyCompletedIds, ...Object.keys(mergedLessonStars)])],
    [chapterCompletedIds, legacyCompletedIds, mergedLessonStars],
  );

  const currentChapterIndex = useMemo(
    () => getCurrentChapterIndex(completedLessonIds),
    [completedLessonIds],
  );
  const currentChapter = phonicsCurriculum[currentChapterIndex] ?? phonicsCurriculum[0];
  const currentWorld = getWorldByChapterId(currentChapter.id) ?? PHONICS_WORLDS[0];

  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);

  const selectedChapter = phonicsCurriculum.find((c) => c.id === (selectedChapterId ?? currentChapter.id)) ?? currentChapter;
  const selectedWorld = getWorldByChapterId(selectedChapter.id) ?? currentWorld;
  const selectedStars = getChapterStarSummary(selectedChapter.id, mergedLessonStars);

  const totalLessons = useMemo(
    () => phonicsCurriculum.reduce((sum, chapter) => sum + chapter.lessons.length, 0),
    [],
  );
  const maxTotalStars = totalLessons * 3;
  const earnedTotalStars = useMemo(
    () => Object.values(mergedLessonStars).reduce((sum, s) => sum + s, 0),
    [mergedLessonStars],
  );
  const completedChaptersCount = useMemo(
    () => phonicsCurriculum.filter((chapter) => isChapterCompleted(chapter.id, completedLessonIds)).length,
    [completedLessonIds],
  );

  const completedSet = useMemo(() => new Set(completedLessonIds), [completedLessonIds]);

  return (
    <PhonicsShell
      completedLessonIds={completedLessonIds}
      lessonStars={mergedLessonStars}
    >
        <div className="mx-auto mt-1 flex w-full max-w-6xl flex-col gap-6">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-label text-sm font-strong text-primary">Học đa giác quan</p>
              <h1 className="mt-1 font-headline text-3xl sm:text-4xl font-bold tracking-display text-on-surface">
                Tiến trình học
              </h1>
              <p className="mt-2 font-body text-base text-on-surface-variant">
                Vùng đất hiện tại: <span className="font-strong text-on-surface">{currentWorld.name}</span> ({currentChapter.shortTitle})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 rounded-card bg-surface-container-lowest px-4 py-2.5 shadow-ui-float">
                <span className="material-symbols-outlined text-[20px] text-tertiary [font-variation-settings:'FILL'_1]" aria-hidden="true">
                  star
                </span>
                <span className="font-label text-sm font-strong text-on-surface">
                  {earnedTotalStars}/{maxTotalStars} sao
                </span>
              </div>
              <div className="inline-flex items-center gap-2 rounded-card bg-surface-container-lowest px-4 py-2.5 shadow-ui-float">
                <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                  check_circle
                </span>
                <span className="font-label text-sm font-strong text-on-surface">
                  {completedLessonIds.length}/{totalLessons} bài
                </span>
              </div>
              <div className="inline-flex items-center gap-2 rounded-card bg-surface-container-lowest px-4 py-2.5 shadow-ui-float">
                <span className="material-symbols-outlined text-[20px] text-success" aria-hidden="true">
                  explore
                </span>
                <span className="font-label text-sm font-strong text-on-surface">
                  {completedChaptersCount}/{phonicsCurriculum.length} vùng đất
                </span>
              </div>
            </div>
          </header>

          <section aria-label="Bản đồ các vùng đất" className="relative z-20">
            <PhonicsWorldMap
              completedLessonIds={completedLessonIds}
              lessonStars={mergedLessonStars}
              currentChapterIndex={currentChapterIndex}
              selectedChapterId={selectedChapter.id}
              user={user}
              onSelectChapter={setSelectedChapterId}
            />
          </section>

          <section aria-label={`Chi tiết ${selectedChapter.shortTitle}`} className="relative z-10 mx-auto w-full max-w-[90%] pt-1">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/60 pb-3">
              <div>
                <p className="font-label text-sm font-strong text-primary">{selectedChapter.shortTitle}</p>
                <h2 className="mt-0.5 font-headline text-lg sm:text-xl font-strong text-on-surface">
                  {selectedWorld.name}
                </h2>
                <p className="mt-0.5 font-body text-sm text-on-surface-variant">{selectedWorld.subtitle}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-3.5 py-1 font-label text-sm font-strong text-on-surface">
                <span className="material-symbols-outlined text-[18px] text-tertiary [font-variation-settings:'FILL'_1]" aria-hidden="true">
                  star
                </span>
                {selectedStars.earned}/{selectedStars.max} sao
              </span>
            </div>

            <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {selectedChapter.lessons.map((lesson) => {
                const done = completedSet.has(lesson.id);
                const stars = mergedLessonStars[lesson.id];
                return (
                  <li
                    key={lesson.id}
                    className="flex items-center justify-between gap-3 rounded-card bg-surface-container-low p-3.5 transition-colors hover:bg-surface-container dark:hover:bg-white/[0.08]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className={`truncate font-label text-base font-strong text-on-surface ${LESSON_FONT_CLASS}`}>
                        {lesson.title}
                      </p>
                      <div className="mt-1 flex items-center gap-2">
                        {stars ? (
                          <span className="inline-flex items-center gap-0.5" aria-label={`Đạt ${stars} trên 3 sao`}>
                            {[1, 2, 3].map((slot) => (
                              <span
                                key={slot}
                                aria-hidden="true"
                                className={`material-symbols-outlined text-[18px] ${
                                  slot <= stars
                                    ? "text-tertiary [font-variation-settings:'FILL'_1]"
                                    : 'text-outline-variant'
                                }`}
                              >
                                star
                              </span>
                            ))}
                          </span>
                        ) : done ? (
                          <span className="font-label text-sm font-emphasis text-success">Đã hoàn thành</span>
                        ) : (
                          <span className="font-label text-sm text-on-surface-variant">Chưa học</span>
                        )}
                      </div>
                    </div>

                    <Button
                      variant={done ? 'secondary' : 'primary'}
                      size="sm"
                      icon="arrow_forward"
                      iconPosition="right"
                      onClick={() => navigate(`/phonics/${lesson.id}`)}
                    >
                      {done ? 'Học lại' : 'Học ngay'}
                    </Button>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
    </PhonicsShell>
  );
};
