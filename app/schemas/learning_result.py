from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import Field, field_validator

from app.schemas.base import CamelModel


ActionType = Literal["viewed", "listened", "answer_submitted", "skipped", "review_requested", "technical_error", "checkpoint", "word_explained", "word_selected", "passage_listened", "source_reviewed", "review_feedback"]


class LearningSessionCreate(CamelModel):
    session_id: UUID
    lesson_id: str = Field(min_length=1, max_length=64)
    content_version: str = Field(min_length=1, max_length=80)
    review_item_ids: list[str] | None = Field(default=None, min_length=1, max_length=200)


class LearningActionCreate(CamelModel):
    action_id: UUID
    item_id: str = Field(min_length=1, max_length=180)
    action_type: ActionType
    payload: dict[str, Any] = Field(default_factory=dict)

    @field_validator("payload")
    @classmethod
    def bounded_payload(cls, value: dict[str, Any]) -> dict[str, Any]:
        import json

        if len(json.dumps(value, ensure_ascii=False).encode("utf-8")) > 4096:
            raise ValueError("Dữ liệu kết quả quá dài.")
        return value


class LearningItemRead(CamelModel):
    item_id: str
    step: int
    kind: str
    target: str
    status: str
    attempt_count: int
    listen_count: int
    automatic_listen_count: int
    skip_count: int
    technical_error_count: int
    review_requested: bool
    first_result: dict[str, Any] | None
    latest_result: dict[str, Any] | None
    latest_valid_result: dict[str, Any] | None
    last_error: dict[str, Any] | None
    updated_at: datetime
    review_updated_at: datetime | None = None
    first_valid_result: dict[str, Any] | None = None
    previous_round_result: dict[str, Any] | None = None


class LearningProgress(CamelModel):
    total: int
    completed: int
    remaining: int
    is_complete: bool
    missing_item_ids: list[str]


class LearningSupport(CamelModel):
    words: list[dict[str, Any]] = Field(default_factory=list)
    passage_listen_count: int = 0
    source_review_count: int = 0
    explain_count: int = 0
    source_reviews: list[dict[str, Any]] = Field(default_factory=list)
    review_feedback: list[dict[str, Any]] = Field(default_factory=list)


class LearningSessionRead(CamelModel):
    session_id: str
    lesson_id: str
    chapter_id: str
    content_version: str
    status: str
    current_step: int
    current_item_id: str | None
    started_at: datetime
    updated_at: datetime
    finished_at: datetime | None
    items: list[LearningItemRead]
    review_item_ids: list[str] | None = None
    progress: LearningProgress
    support: LearningSupport = Field(default_factory=LearningSupport)


class LearningLessonSummary(CamelModel):
    lesson_id: str
    content_version: str
    items: list[LearningItemRead]
    progress: LearningProgress
    support: LearningSupport = Field(default_factory=LearningSupport)
    recent_round: LearningSessionRead | None = None


class LearningChapterRead(CamelModel):
    chapter_id: str
    is_complete: bool
    completed_lesson_ids: list[str]
    lessons: list[LearningLessonSummary]
    recent_round: LearningSessionRead | None = None
