from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import Field, field_validator

from app.schemas.base import CamelModel


ActionType = Literal["viewed", "listened", "answer_submitted", "skipped", "review_requested", "technical_error", "checkpoint"]


class LearningSessionCreate(CamelModel):
    session_id: UUID
    lesson_id: str = Field(min_length=1, max_length=64)
    content_version: str = Field(min_length=1, max_length=80)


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
