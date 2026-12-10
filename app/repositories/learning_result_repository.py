from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.learning_result import LearningItemAction, LearningItemResult, LearningSession


class LearningResultRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_session(self, session_id: str, *, lock: bool = False) -> LearningSession | None:
        statement = select(LearningSession).where(LearningSession.id == session_id)
        if lock:
            statement = statement.with_for_update().execution_options(populate_existing=True)
        return self.db.scalar(statement)

    def latest_active(self, user_id: int, lesson_id: str, content_version: str | None) -> LearningSession | None:
        statement = select(LearningSession).where(
            LearningSession.user_id == user_id,
            LearningSession.lesson_id == lesson_id,
            LearningSession.status == "in_progress",
        )
        if content_version is not None:
            statement = statement.where(LearningSession.content_version == content_version)
        # A late upload from an older attempt must not replace the newer "Học lại" session.
        return self.db.scalar(statement.order_by(LearningSession.started_at.desc()).limit(1))

    def list_items(self, session_id: str) -> list[LearningItemResult]:
        return list(self.db.scalars(select(LearningItemResult).where(
            LearningItemResult.session_id == session_id,
        ).order_by(LearningItemResult.position)))

    def get_item(self, session_id: str, item_id: str) -> LearningItemResult | None:
        return self.db.scalar(select(LearningItemResult).where(
            LearningItemResult.session_id == session_id, LearningItemResult.item_id == item_id,
        ).execution_options(populate_existing=True))

    def get_action(self, action_id: str) -> LearningItemAction | None:
        return self.db.get(LearningItemAction, action_id)

    def pending_speech(self, session_id: str, item_id: str) -> LearningItemAction | None:
        return self.db.scalar(select(LearningItemAction).where(
            LearningItemAction.session_id == session_id,
            LearningItemAction.item_id == item_id,
            LearningItemAction.action_type == "speech_checked",
            LearningItemAction.status == "processing",
        ))

    def add(self, value: LearningSession | LearningItemResult | LearningItemAction) -> None:
        self.db.add(value)

    def flush(self) -> None:
        self.db.flush()

    def commit(self) -> None:
        self.db.commit()

    def rollback(self) -> None:
        self.db.rollback()
