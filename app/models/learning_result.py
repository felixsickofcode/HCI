"""Item-level learning evidence, independent from XP and achievement events."""

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


RESULT_JSON = JSON().with_variant(JSONB, "postgresql")


class LearningSession(Base):
    __tablename__ = "learning_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    lesson_id: Mapped[str] = mapped_column(String(64), index=True)
    chapter_id: Mapped[str] = mapped_column(String(64), index=True)
    content_version: Mapped[str] = mapped_column(String(80))
    catalog_snapshot: Mapped[dict[str, Any]] = mapped_column(RESULT_JSON)
    status: Mapped[str] = mapped_column(String(20), default="in_progress")
    action_sequence: Mapped[int] = mapped_column(Integer, default=0)
    current_step: Mapped[int] = mapped_column(Integer, default=1)
    current_item_id: Mapped[str | None] = mapped_column(String(180), nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class LearningItemResult(Base):
    __tablename__ = "learning_item_results"
    __table_args__ = (UniqueConstraint("session_id", "item_id", name="uq_learning_item_session_item"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[str] = mapped_column(ForeignKey("learning_sessions.id", ondelete="CASCADE"), index=True)
    item_id: Mapped[str] = mapped_column(String(180))
    step: Mapped[int] = mapped_column(Integer)
    kind: Mapped[str] = mapped_column(String(32))
    target: Mapped[str] = mapped_column(String(180))
    position: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default="not_started")
    attempt_count: Mapped[int] = mapped_column(Integer, default=0)
    listen_count: Mapped[int] = mapped_column(Integer, default=0)
    automatic_listen_count: Mapped[int] = mapped_column(Integer, default=0)
    skip_count: Mapped[int] = mapped_column(Integer, default=0)
    technical_error_count: Mapped[int] = mapped_column(Integer, default=0)
    review_requested: Mapped[bool] = mapped_column(Boolean, default=False)
    first_result: Mapped[dict[str, Any] | None] = mapped_column(RESULT_JSON, nullable=True)
    latest_result: Mapped[dict[str, Any] | None] = mapped_column(RESULT_JSON, nullable=True)
    latest_valid_result: Mapped[dict[str, Any] | None] = mapped_column(RESULT_JSON, nullable=True)
    latest_result_sequence: Mapped[int] = mapped_column(Integer, default=0)
    latest_valid_sequence: Mapped[int] = mapped_column(Integer, default=0)
    last_error: Mapped[dict[str, Any] | None] = mapped_column(RESULT_JSON, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class LearningItemAction(Base):
    __tablename__ = "learning_item_actions"
    __table_args__ = (UniqueConstraint("session_id", "sequence", name="uq_learning_action_session_sequence"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    session_id: Mapped[str] = mapped_column(ForeignKey("learning_sessions.id", ondelete="CASCADE"), index=True)
    item_id: Mapped[str] = mapped_column(String(180))
    action_type: Mapped[str] = mapped_column(String(32))
    sequence: Mapped[int] = mapped_column(Integer)
    payload: Mapped[dict[str, Any]] = mapped_column(RESULT_JSON, default=dict)
    result: Mapped[dict[str, Any] | None] = mapped_column(RESULT_JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="succeeded")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    processing_started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
