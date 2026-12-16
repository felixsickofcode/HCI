from datetime import date, datetime, timedelta
from uuid import uuid4
from zoneinfo import ZoneInfo

from sqlalchemy.exc import IntegrityError

from app.models.gamification import LearningEvent
from app.repositories.gamification_repository import GamificationRepository
from app.schemas.gamification import AchievementRead, LearningEventCreate, LearningEventRead


class GamificationService:
    APP_TIMEZONE = ZoneInfo("Asia/Bangkok")
    LESSON_XP = 50
    CORRECT_XP = 5
    PHONICS_XP_PER_MINUTE = 2
    DAILY_STUDY_LIMIT_SECONDS = 3600
    DAILY_CORRECT_ANSWER_LIMIT = 50
    VALID_LESSON_IDS = {f"bai-{i:02d}" for i in range(1, 29)}
    LESSON_MILESTONES = {1: (25, "first_lesson"), 3: (50, "three_lessons"), 5: (100, "five_lessons"), 10: (200, "ten_lessons")}
    PDF_MILESTONES = {1: (25, "pdf_upload_1"), 5: (50, "pdf_upload_5"), 20: (100, "pdf_upload_20"), 100: (250, "pdf_upload_100"), 500: (500, "pdf_upload_500")}
    STUDY_TIME_MILESTONE_SECONDS = 1800
    STUDY_TIME_XP = 75
    STUDY_TIME_60M_SECONDS = 3600
    STUDY_TIME_60M_XP = 150
    VOCAB_MILESTONE_COUNT = 5
    VOCAB_MILESTONE_XP = 50
    VOCAB_20_COUNT = 20
    VOCAB_20_XP = 100
    CORRECT_25_COUNT = 25
    CORRECT_25_XP = 100
    PRACTICE_25_COUNT = 25
    PRACTICE_25_XP = 150
    STUDY_3H_SECONDS = 10800
    STUDY_3H_XP = 300
    STREAK_14_DAYS = 14
    STREAK_14_XP = 200
    ALL_ROUNDER_COUNT = 10
    ALL_ROUNDER_XP = 250
    SINGLE_FEATURE_MILESTONES = {
        "theme_changed": ("theme_custom", 25),
        "font_changed": ("font_custom", 25),
        "ruler_used": ("ruler_used", 25),
        "tts_used": ("tts_first", 25),
        "explain_used": ("explain_first", 25),
        "summary_used": ("summary_first", 25),
        "highlight_used": ("highlight_first", 25),
        "library_visited": ("library_visit", 25),
        "feedback_sent": ("feedback_sent", 50),
        "practice_completed": ("practice_first", 30),
    }
    COUNT_FEATURE_MILESTONES = {
        "tts_used": (10, "tts_10", 75),
        "explain_used": (15, "explain_15", 100),
        "summary_used": (10, "summary_10", 100),
        "practice_completed": (10, "practice_10", 75),
    }
    LEVEL_THRESHOLDS = (
        0, 25, 50, 75, 125, 200, 300, 450, 650, 900, 1200,
        1550, 1950, 2400, 2900, 3450, 4050, 4700, 5400, 6200, 7000,
    )
    RANK_TIERS = (
        (20, "Huyền thoại LexiEase"),
        (18, "Bậc thầy ngôn ngữ"),
        (15, "Học giả kiên trì"),
        (12, "Chiến binh đọc hiểu"),
        (9, "Người khám phá ngôn từ"),
        (6, "Độc giả chăm chỉ"),
        (4, "Người bạn của chữ"),
        (2, "Mầm non đọc chữ"),
        (0, "Người mới bắt đầu"),
    )

    @classmethod
    def rank_title(cls, level: int) -> str:
        for min_level, title in cls.RANK_TIERS:
            if level >= min_level:
                return title
        return cls.RANK_TIERS[-1][1]

    def __init__(self, repository: GamificationRepository):
        self.repository = repository

    @classmethod
    def level_progress(cls, xp: int) -> tuple[int, int, int, int]:
        level = 0
        for candidate, threshold in enumerate(cls.LEVEL_THRESHOLDS[1:], start=1):
            if xp < threshold:
                break
            level = candidate
        if level >= len(cls.LEVEL_THRESHOLDS) - 1:
            return level, 0, cls.LEVEL_THRESHOLDS[-1], 100
        next_level_xp = cls.LEVEL_THRESHOLDS[level + 1]
        current_level_xp = cls.LEVEL_THRESHOLDS[level]
        span = next_level_xp - current_level_xp
        progress_percent = min(100, max(0, round((xp - current_level_xp) / span * 100)))
        return level, next_level_xp - xp, next_level_xp, progress_percent

    def _today_start(self) -> datetime:
        return datetime.now(self.APP_TIMEZONE).replace(hour=0, minute=0, second=0, microsecond=0)

    def _grant_milestone(self, user_id: int, profile: object, key: str, xp: int) -> int:
        event_key = f"milestone:{key}"
        if self.repository.get_event(user_id, event_key):
            return 0
        profile.xp += xp
        self.repository.add_event(LearningEvent(
            user_id=user_id, event_key=event_key, event_type="milestone", xp=xp
        ))
        return xp

    def _compute_base_achievements(self, profile: object, events: list[LearningEvent]) -> list[str]:
        lessons = sorted({e.lesson_id for e in events if e.event_type == "lesson_completed" and e.lesson_id})
        achievements: list[str] = []
        for milestone, (_, key) in self.LESSON_MILESTONES.items():
            if len(lessons) >= milestone:
                achievements.append(key)
        if profile.streak_days >= 3:
            achievements.append("three_day_streak")
        if profile.streak_days >= 7:
            achievements.append("seven_day_streak")
        if profile.streak_days >= self.STREAK_14_DAYS:
            achievements.append("streak_14")
        if profile.total_study_seconds >= self.STUDY_TIME_MILESTONE_SECONDS:
            achievements.append("study_30m")
        if profile.total_study_seconds >= self.STUDY_TIME_60M_SECONDS:
            achievements.append("study_60m")
        if profile.total_study_seconds >= self.STUDY_3H_SECONDS:
            achievements.append("study_3h")
        if sum(1 for e in events if e.event_type == "practice_completed") >= self.PRACTICE_25_COUNT:
            achievements.append("practice_25")
        if sum(1 for e in events if e.event_type == "vocab_saved") >= self.VOCAB_MILESTONE_COUNT:
            achievements.append("vocab_5")
        if sum(1 for e in events if e.event_type == "vocab_saved") >= self.VOCAB_20_COUNT:
            achievements.append("vocab_20")
        if sum(1 for e in events if e.event_type == "correct_answer") >= self.CORRECT_25_COUNT:
            achievements.append("correct_25")
        for ev_type, (m_key, _) in self.SINGLE_FEATURE_MILESTONES.items():
            if any(e.event_type == ev_type for e in events):
                achievements.append(m_key)
        for ev_type, (target_count, m_key, _) in self.COUNT_FEATURE_MILESTONES.items():
            if sum(1 for e in events if e.event_type == ev_type) >= target_count:
                achievements.append(m_key)
        for milestone, (_, key) in self.PDF_MILESTONES.items():
            if profile.pdf_upload_count >= milestone:
                achievements.append(key)
        return achievements

    def _maybe_grant_all_rounder(
        self,
        user_id: int,
        profile: object,
        events: list[LearningEvent] | None = None,
    ) -> tuple[bool, int]:
        all_events = events if events is not None else self.repository.list_events(user_id)
        base = self._compute_base_achievements(profile, all_events)
        if len(base) < self.ALL_ROUNDER_COUNT:
            return False, 0
        xp = self._grant_milestone(user_id, profile, "all_rounder", self.ALL_ROUNDER_XP)
        return True, xp

    def record_login(self, user_id: int, today: date | None = None) -> None:
        today = today or datetime.now(self.APP_TIMEZONE).date()
        profile = self.repository.get_or_create_profile(user_id, for_update=True)
        if profile.last_login_date == today:
            return
        if profile.last_login_date == today - timedelta(days=1):
            profile.streak_days += 1
        else:
            profile.streak_days = 1
        profile.last_login_date = today
        daily_xp = min(profile.streak_days, 7) * 5
        profile.xp += daily_xp
        self.repository.add_event(LearningEvent(
            user_id=user_id, event_key=f"login:{today.isoformat()}", event_type="login",
            xp=daily_xp,
        ))
        if profile.streak_days >= self.STREAK_14_DAYS:
            self._grant_milestone(user_id, profile, "streak_14", self.STREAK_14_XP)
        self._maybe_grant_all_rounder(user_id, profile)
        try:
            self.repository.commit()
        except IntegrityError:
            self.repository.rollback()

    def record_event(self, user_id: int, payload: LearningEventCreate) -> LearningEventRead:
        profile = self.repository.get_or_create_profile(user_id, for_update=True)
        existing = self.repository.get_event(user_id, payload.event_key)
        if existing:
            return LearningEventRead(accepted=False, awarded_xp=0, total_xp=profile.xp)

        xp = 0
        duration = 0
        event_type = payload.event_type
        if event_type == "lesson_completed":
            if not payload.lesson_id or payload.lesson_id not in self.VALID_LESSON_IDS:
                return LearningEventRead(accepted=False, awarded_xp=0, total_xp=profile.xp)
            xp = self.LESSON_XP
        elif event_type == "correct_answer":
            correct_today = self.repository.count_events_since(user_id, "correct_answer", self._today_start())
            if correct_today >= self.DAILY_CORRECT_ANSWER_LIMIT:
                return LearningEventRead(accepted=False, awarded_xp=0, total_xp=profile.xp)
            xp = self.CORRECT_XP
        elif event_type == "phonics_time":
            already_today = self.repository.sum_duration_since(user_id, "phonics_time", self._today_start())
            duration = min(payload.duration_seconds, max(0, self.DAILY_STUDY_LIMIT_SECONDS - already_today))
            xp = duration // 60 * self.PHONICS_XP_PER_MINUTE
        elif event_type == "vocab_saved":
            xp = 5
        elif event_type == "practice_completed":
            xp = 5

        profile.xp += xp
        profile.total_study_seconds += duration
        awarded_xp = xp
        self.repository.add_event(LearningEvent(
            user_id=user_id, event_key=payload.event_key, event_type=event_type,
            lesson_id=payload.lesson_id, xp=xp, duration_seconds=duration,
        ))
        if event_type == "lesson_completed":
            lesson_count = self.repository.count_distinct_lessons(user_id)
            for milestone, (bonus, _) in self.LESSON_MILESTONES.items():
                if lesson_count >= milestone:
                    awarded_xp += self._grant_milestone(user_id, profile, str(milestone), bonus)
        if profile.total_study_seconds >= self.STUDY_TIME_MILESTONE_SECONDS:
            awarded_xp += self._grant_milestone(user_id, profile, "study_30m", self.STUDY_TIME_XP)
        if profile.total_study_seconds >= self.STUDY_TIME_60M_SECONDS:
            awarded_xp += self._grant_milestone(user_id, profile, "study_60m", self.STUDY_TIME_60M_XP)
        if profile.total_study_seconds >= self.STUDY_3H_SECONDS:
            awarded_xp += self._grant_milestone(user_id, profile, "study_3h", self.STUDY_3H_XP)
        if event_type == "practice_completed":
            if self.repository.count_events_by_type(user_id, "practice_completed") >= self.PRACTICE_25_COUNT:
                awarded_xp += self._grant_milestone(user_id, profile, "practice_25", self.PRACTICE_25_XP)
        if event_type == "correct_answer":
            if self.repository.count_events_by_type(user_id, "correct_answer") >= self.CORRECT_25_COUNT:
                awarded_xp += self._grant_milestone(user_id, profile, "correct_25", self.CORRECT_25_XP)
        if event_type == "vocab_saved":
            vocab_count = self.repository.count_events_by_type(user_id, "vocab_saved")
            if vocab_count >= self.VOCAB_MILESTONE_COUNT:
                awarded_xp += self._grant_milestone(user_id, profile, "vocab_5", self.VOCAB_MILESTONE_XP)
            if vocab_count >= self.VOCAB_20_COUNT:
                awarded_xp += self._grant_milestone(user_id, profile, "vocab_20", self.VOCAB_20_XP)
        if event_type in self.SINGLE_FEATURE_MILESTONES:
            m_key, m_xp = self.SINGLE_FEATURE_MILESTONES[event_type]
            awarded_xp += self._grant_milestone(user_id, profile, m_key, m_xp)
        if event_type in self.COUNT_FEATURE_MILESTONES:
            target_count, m_key, m_xp = self.COUNT_FEATURE_MILESTONES[event_type]
            if self.repository.count_events_by_type(user_id, event_type) >= target_count:
                awarded_xp += self._grant_milestone(user_id, profile, m_key, m_xp)
        _, all_rounder_xp = self._maybe_grant_all_rounder(user_id, profile)
        awarded_xp += all_rounder_xp
        try:
            self.repository.commit()
        except IntegrityError:
            self.repository.rollback()
            profile = self.repository.get_or_create_profile(user_id)
            return LearningEventRead(accepted=False, awarded_xp=0, total_xp=profile.xp)
        return LearningEventRead(accepted=True, awarded_xp=awarded_xp, total_xp=profile.xp)

    def get_achievements(self, user_id: int) -> AchievementRead:
        # A saved browser session may stay authenticated across several days, so
        # the /auth/login endpoint is not necessarily called on a new day.
        self.record_login(user_id)
        profile = self.repository.get_or_create_profile(user_id)
        events = self.repository.list_events(user_id)
        lessons = sorted({e.lesson_id for e in events if e.event_type == "lesson_completed" and e.lesson_id})
        achievements = self._compute_base_achievements(profile, events)
        if len(achievements) >= self.ALL_ROUNDER_COUNT:
            if self._grant_milestone(user_id, profile, "all_rounder", self.ALL_ROUNDER_XP) > 0:
                self.repository.commit()
            achievements.append("all_rounder")
        level, xp_to_next_level, next_level_xp, level_progress_percent = self.level_progress(profile.xp)
        return AchievementRead(
            xp=profile.xp, level=level, max_level=len(self.LEVEL_THRESHOLDS) - 1,
            rank_title=self.rank_title(level),
            xp_to_next_level=xp_to_next_level,
            next_level_xp=next_level_xp, level_progress_percent=level_progress_percent,
            streak_days=profile.streak_days, last_login_date=profile.last_login_date,
            completed_lessons=lessons, total_study_seconds=profile.total_study_seconds,
            pdf_upload_count=profile.pdf_upload_count,
            achievements=achievements, updated_at=profile.updated_at,
        )

    def record_pdf_upload(self, user_id: int) -> tuple[int, list[str], int]:
        for attempt in range(2):
            profile = self.repository.get_or_create_profile(user_id, for_update=True)
            previous_count = profile.pdf_upload_count
            profile.pdf_upload_count += 1
            count = profile.pdf_upload_count
            new_achievements: list[str] = []
            awarded_xp = 0
            for milestone, (bonus, achievement_key) in self.PDF_MILESTONES.items():
                event_key = f"pdf-milestone:{milestone}"
                if previous_count < milestone <= count and not self.repository.get_event(user_id, event_key):
                    new_achievements.append(achievement_key)
                    awarded_xp += bonus
                    profile.xp += bonus
                    self.repository.add_event(LearningEvent(
                        user_id=user_id, event_key=event_key, event_type="milestone", xp=bonus
                    ))
            self.repository.add_event(LearningEvent(
                user_id=user_id,
                event_key=f"pdf-upload:{uuid4()}",
                event_type="pdf_upload",
                lesson_id=None,
            ))
            if profile.streak_days >= self.STREAK_14_DAYS:
                self._grant_milestone(user_id, profile, "streak_14", self.STREAK_14_XP)
            _, all_rounder_xp = self._maybe_grant_all_rounder(user_id, profile)
            if all_rounder_xp > 0:
                new_achievements.append("all_rounder")
                awarded_xp += all_rounder_xp
            try:
                self.repository.commit()
                return count, new_achievements, awarded_xp
            except IntegrityError:
                self.repository.rollback()
                if attempt == 1:
                    raise
        raise RuntimeError("unreachable")
