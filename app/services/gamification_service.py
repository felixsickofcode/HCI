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
    LESSON_MILESTONES = {1: (25, "first_lesson"), 3: (50, "three_lessons"), 5: (100, "five_lessons"), 10: (200, "ten_lessons")}
    PDF_MILESTONES = {1: (25, "pdf_upload_1"), 5: (50, "pdf_upload_5"), 20: (100, "pdf_upload_20"), 100: (250, "pdf_upload_100"), 500: (500, "pdf_upload_500")}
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
        self.repository.commit()

    def record_event(self, user_id: int, payload: LearningEventCreate) -> LearningEventRead:
        existing = self.repository.get_event(user_id, payload.event_key)
        if existing:
            profile = self.repository.get_or_create_profile(user_id)
            return LearningEventRead(accepted=False, awarded_xp=0, total_xp=profile.xp)

        profile = self.repository.get_or_create_profile(user_id)
        xp = 0
        duration = 0
        event_type = payload.event_type
        if event_type == "lesson_completed":
            xp = self.LESSON_XP
        elif event_type == "correct_answer":
            xp = self.CORRECT_XP
        elif event_type == "phonics_time":
            already_today = sum(
                event.duration_seconds for event in self.repository.list_events(user_id)
                if event.event_type == "phonics_time" and event.created_at.astimezone(self.APP_TIMEZONE).date() == datetime.now(self.APP_TIMEZONE).date()
            )
            duration = min(payload.duration_seconds, max(0, self.DAILY_STUDY_LIMIT_SECONDS - already_today))
            xp = duration // 60 * self.PHONICS_XP_PER_MINUTE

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
        for milestone, (_, key) in self.PDF_MILESTONES.items():
            if profile.pdf_upload_count >= milestone:
                achievements.append(key)
        level, xp_to_next_level, next_level_xp, level_progress_percent = self.level_progress(profile.xp)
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
        self.repository.commit()
        return count, new_achievements, awarded_xp
