from datetime import date, datetime

from pydantic import Field

from app.schemas.base import CamelModel


class LearningEventCreate(CamelModel):
    event_key: str = Field(min_length=1, max_length=160)
    event_type: str = Field(pattern="^(lesson_completed|correct_answer|phonics_time|vocab_saved|practice_completed|theme_changed|font_changed|ruler_used|tts_used|explain_used|summary_used|highlight_used|library_visited|feedback_sent)$")
    lesson_id: str | None = Field(default=None, max_length=64)
    duration_seconds: int = Field(default=0, ge=0, le=3600)


class LearningEventRead(CamelModel):
    accepted: bool
    awarded_xp: int
    total_xp: int


class AchievementRead(CamelModel):
    xp: int
    level: int
    max_level: int = 20
    rank_title: str
    xp_to_next_level: int
    next_level_xp: int
    level_progress_percent: int
    streak_days: int
    last_login_date: date | None
    completed_lessons: list[str]
    total_study_seconds: int
    pdf_upload_count: int
    achievements: list[str]
    updated_at: datetime
