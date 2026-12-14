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
        return next((session for session in self.db.scalars(statement.order_by(LearningSession.started_at.desc()))
                     if not session.catalog_snapshot.get("reviewItemIds")), None)

    def list_items(self, session_id: str) -> list[LearningItemResult]:
        return list(self.db.scalars(select(LearningItemResult).where(
            LearningItemResult.session_id == session_id,
        ).order_by(LearningItemResult.position)))

    def chapter_sessions(self, user_id: int, chapter_id: str) -> list[LearningSession]:
        return list(self.db.scalars(select(LearningSession).where(
            LearningSession.user_id == user_id, LearningSession.chapter_id == chapter_id,
        ).order_by(LearningSession.started_at, LearningSession.id)))

    def lesson_sessions(self, user_id: int, lesson_id: str, content_version: str) -> list[LearningSession]:
        return list(self.db.scalars(select(LearningSession).where(
            LearningSession.user_id == user_id, LearningSession.lesson_id == lesson_id,
            LearningSession.content_version == content_version,
        ).order_by(LearningSession.started_at, LearningSession.id)))

    def support_actions(self, session_id: str) -> list[LearningItemAction]:
        return list(self.db.scalars(select(LearningItemAction).where(
            LearningItemAction.session_id == session_id,
            LearningItemAction.action_type.in_(["word_explained", "word_selected", "passage_listened", "source_reviewed", "review_requested"]),
        ).order_by(LearningItemAction.sequence)))

    def list_actions(self, session_id: str) -> list[LearningItemAction]:
        return list(self.db.scalars(select(LearningItemAction).where(
            LearningItemAction.session_id == session_id,
        ).order_by(LearningItemAction.sequence)))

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
