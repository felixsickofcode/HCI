from datetime import datetime
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.gamification import LearningEvent, LearningProfile


class GamificationRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_or_create_profile(self, user_id: int, for_update: bool = False) -> LearningProfile:
        def _fetch() -> LearningProfile | None:
            if for_update:
                return self.db.scalar(
                    select(LearningProfile).where(LearningProfile.user_id == user_id).with_for_update()
                )
            return self.db.get(LearningProfile, user_id)

        profile = _fetch()
        if profile is None:
            try:
                with self.db.begin_nested():
                    profile = LearningProfile(user_id=user_id)
                    self.db.add(profile)
                    self.db.flush()
            except IntegrityError:
                profile = _fetch()
                if profile is None:
                    raise
        return profile

    def get_event(self, user_id: int, event_key: str) -> LearningEvent | None:
        return self.db.scalar(select(LearningEvent).where(
            LearningEvent.user_id == user_id, LearningEvent.event_key == event_key
        ))

    def add_event(self, event: LearningEvent) -> None:
        self.db.add(event)
        self.db.flush()

    def list_events(self, user_id: int) -> list[LearningEvent]:
        return list(self.db.scalars(select(LearningEvent).where(
            LearningEvent.user_id == user_id
        ).order_by(LearningEvent.created_at)))

    def count_events_by_type(self, user_id: int, event_type: str) -> int:
        return self.db.scalar(
            select(func.count()).select_from(LearningEvent).where(
                LearningEvent.user_id == user_id,
                LearningEvent.event_type == event_type,
            )
        ) or 0

    def count_distinct_lessons(self, user_id: int) -> int:
        return self.db.scalar(
            select(func.count(func.distinct(LearningEvent.lesson_id))).where(
                LearningEvent.user_id == user_id,
                LearningEvent.event_type == "lesson_completed",
                LearningEvent.lesson_id.is_not(None),
            )
        ) or 0

    def sum_duration_since(self, user_id: int, event_type: str, since: datetime) -> int:
        return self.db.scalar(
            select(func.coalesce(func.sum(LearningEvent.duration_seconds), 0)).where(
                LearningEvent.user_id == user_id,
                LearningEvent.event_type == event_type,
                LearningEvent.created_at >= since,
            )
        ) or 0

    def count_events_since(self, user_id: int, event_type: str, since: datetime) -> int:
        return self.db.scalar(
            select(func.count()).select_from(LearningEvent).where(
                LearningEvent.user_id == user_id,
                LearningEvent.event_type == event_type,
                LearningEvent.created_at >= since,
            )
        ) or 0

    def commit(self) -> None:
        self.db.commit()

    def rollback(self) -> None:
        self.db.rollback()

    def refresh(self, entity: object) -> None:
        self.db.refresh(entity)
