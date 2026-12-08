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
    STREAK_14_DAYS = 14
    STREAK_14_XP = 200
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
    }
    COUNT_FEATURE_MILESTONES = {
        "tts_used": (10, "tts_10", 75),
        "explain_used": (15, "explain_15", 100),
        "summary_used": (10, "summary_10", 100),
    }
    LEVEL_THRESHOLDS = (0, 25, 50, 75, 125, 200, 300, 450, 650, 900, 1200)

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

    def record_login(self, user_id: int, today: date | None = None) -> None:
        today = today or datetime.now(self.APP_TIMEZONE).date()
        profile = self.repository.get_or_create_profile(user_id)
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
        if profile.streak_days >= self.STREAK_14_DAYS and not self.repository.get_event(user_id, "milestone:streak_14"):
            profile.xp += self.STREAK_14_XP
            self.repository.add_event(LearningEvent(
                user_id=user_id, event_key="milestone:streak_14", event_type="milestone", xp=self.STREAK_14_XP
            ))
        self.repository.commit()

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
            today = datetime.now(self.APP_TIMEZONE).date()
            correct_today = sum(
                1 for event in self.repository.list_events(user_id)
                if event.event_type == "correct_answer"
                and event.created_at.astimezone(self.APP_TIMEZONE).date() == today
            )
            if correct_today >= self.DAILY_CORRECT_ANSWER_LIMIT:
                return LearningEventRead(accepted=False, awarded_xp=0, total_xp=profile.xp)
            xp = self.CORRECT_XP
        elif event_type == "phonics_time":
            already_today = sum(
                event.duration_seconds for event in self.repository.list_events(user_id)
                if event.event_type == "phonics_time" and event.created_at.astimezone(self.APP_TIMEZONE).date() == datetime.now(self.APP_TIMEZONE).date()
            )
            duration = min(payload.duration_seconds, max(0, self.DAILY_STUDY_LIMIT_SECONDS - already_today))
            xp = duration // 60 * self.PHONICS_XP_PER_MINUTE
        elif event_type == "vocab_saved":
            xp = 5

        profile.xp += xp
        profile.total_study_seconds += duration
        awarded_xp = xp
        self.repository.add_event(LearningEvent(
            user_id=user_id, event_key=payload.event_key, event_type=event_type,
            lesson_id=payload.lesson_id, xp=xp, duration_seconds=duration,
        ))
        if event_type == "lesson_completed":
            completed_lessons = {
                event.lesson_id for event in self.repository.list_events(user_id)
                if event.event_type == "lesson_completed" and event.lesson_id
            }
            if payload.lesson_id:
                completed_lessons.add(payload.lesson_id)
            for milestone, (bonus, _) in self.LESSON_MILESTONES.items():
                if len(completed_lessons) >= milestone and not self.repository.get_event(user_id, f"milestone:{milestone}"):
                    profile.xp += bonus
                    awarded_xp += bonus
                    self.repository.add_event(LearningEvent(
                        user_id=user_id, event_key=f"milestone:{milestone}", event_type="milestone", xp=bonus
                    ))
        if profile.total_study_seconds >= self.STUDY_TIME_MILESTONE_SECONDS and not self.repository.get_event(user_id, "milestone:study_30m"):
            profile.xp += self.STUDY_TIME_XP
            awarded_xp += self.STUDY_TIME_XP
            self.repository.add_event(LearningEvent(
                user_id=user_id, event_key="milestone:study_30m", event_type="milestone", xp=self.STUDY_TIME_XP
            ))
        if profile.total_study_seconds >= self.STUDY_TIME_60M_SECONDS and not self.repository.get_event(user_id, "milestone:study_60m"):
            profile.xp += self.STUDY_TIME_60M_XP
            awarded_xp += self.STUDY_TIME_60M_XP
            self.repository.add_event(LearningEvent(
                user_id=user_id, event_key="milestone:study_60m", event_type="milestone", xp=self.STUDY_TIME_60M_XP
            ))
        if event_type == "correct_answer":
            correct_count = sum(1 for event in self.repository.list_events(user_id) if event.event_type == "correct_answer") + 1
            if correct_count >= self.CORRECT_25_COUNT and not self.repository.get_event(user_id, "milestone:correct_25"):
                profile.xp += self.CORRECT_25_XP
                awarded_xp += self.CORRECT_25_XP
                self.repository.add_event(LearningEvent(
                    user_id=user_id, event_key="milestone:correct_25", event_type="milestone", xp=self.CORRECT_25_XP
                ))
        if event_type == "vocab_saved":
            vocab_count = sum(1 for event in self.repository.list_events(user_id) if event.event_type == "vocab_saved") + 1
            if vocab_count >= self.VOCAB_MILESTONE_COUNT and not self.repository.get_event(user_id, "milestone:vocab_5"):
                profile.xp += self.VOCAB_MILESTONE_XP
                awarded_xp += self.VOCAB_MILESTONE_XP
                self.repository.add_event(LearningEvent(
                    user_id=user_id, event_key="milestone:vocab_5", event_type="milestone", xp=self.VOCAB_MILESTONE_XP
                ))
            if vocab_count >= self.VOCAB_20_COUNT and not self.repository.get_event(user_id, "milestone:vocab_20"):
                profile.xp += self.VOCAB_20_XP
                awarded_xp += self.VOCAB_20_XP
                self.repository.add_event(LearningEvent(
                    user_id=user_id, event_key="milestone:vocab_20", event_type="milestone", xp=self.VOCAB_20_XP
                ))
        if event_type in self.SINGLE_FEATURE_MILESTONES:
            m_key, m_xp = self.SINGLE_FEATURE_MILESTONES[event_type]
            if not self.repository.get_event(user_id, f"milestone:{m_key}"):
                profile.xp += m_xp
                awarded_xp += m_xp
                self.repository.add_event(LearningEvent(
                    user_id=user_id, event_key=f"milestone:{m_key}", event_type="milestone", xp=m_xp
                ))
        if event_type in self.COUNT_FEATURE_MILESTONES:
            target_count, m_key, m_xp = self.COUNT_FEATURE_MILESTONES[event_type]
            current_count = sum(1 for event in self.repository.list_events(user_id) if event.event_type == event_type) + 1
            if current_count >= target_count and not self.repository.get_event(user_id, f"milestone:{m_key}"):
                profile.xp += m_xp
                awarded_xp += m_xp
                self.repository.add_event(LearningEvent(
                    user_id=user_id, event_key=f"milestone:{m_key}", event_type="milestone", xp=m_xp
                ))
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
        if sum(1 for e in events if e.event_type == "vocab_saved") >= self.VOCAB_MILESTONE_COUNT:
            achievements.append("vocab_5")
        if sum(1 for e in events if e.event_type == "vocab_saved") >= self.VOCAB_20_COUNT:
            achievements.append("vocab_20")
        if sum(1 for e in events if e.event_type == "correct_answer") >= self.CORRECT_25_COUNT:
            achievements.append("correct_25")
        for ev_type, (_, m_key) in self.SINGLE_FEATURE_MILESTONES.items():
            if any(e.event_type == ev_type for e in events):
                achievements.append(m_key)
        for ev_type, (target_count, m_key, _) in self.COUNT_FEATURE_MILESTONES.items():
            if sum(1 for e in events if e.event_type == ev_type) >= target_count:
                achievements.append(m_key)
        if len(achievements) >= 10:
            achievements.append("all_rounder")
        for milestone, (_, key) in self.PDF_MILESTONES.items():
            if profile.pdf_upload_count >= milestone:
                achievements.append(key)
        level, xp_to_next_level, next_level_xp, level_progress_percent = self.level_progress(profile.xp)
        if profile.streak_days >= self.STREAK_14_DAYS and not self.repository.get_event(user_id, "milestone:streak_14"):
            profile.xp += self.STREAK_14_XP
            self.repository.add_event(LearningEvent(
                user_id=user_id, event_key="milestone:streak_14", event_type="milestone", xp=self.STREAK_14_XP
            ))
        self.repository.commit()
        return AchievementRead(
            xp=profile.xp, level=level, xp_to_next_level=xp_to_next_level,
            next_level_xp=next_level_xp, level_progress_percent=level_progress_percent,
            streak_days=profile.streak_days, last_login_date=profile.last_login_date,
            completed_lessons=lessons, total_study_seconds=profile.total_study_seconds,
            pdf_upload_count=profile.pdf_upload_count,
            achievements=achievements, updated_at=profile.updated_at,
        )

    def record_pdf_upload(self, user_id: int) -> tuple[int, list[str], int]:
        profile = self.repository.get_or_create_profile(user_id)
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
        if profile.streak_days >= self.STREAK_14_DAYS and not self.repository.get_event(user_id, "milestone:streak_14"):
            profile.xp += self.STREAK_14_XP
            self.repository.add_event(LearningEvent(
                user_id=user_id, event_key="milestone:streak_14", event_type="milestone", xp=self.STREAK_14_XP
            ))
        self.repository.commit()
        return count, new_achievements, awarded_xp
