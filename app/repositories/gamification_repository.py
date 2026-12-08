from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.gamification import LearningEvent, LearningProfile


class GamificationRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_or_create_profile(self, user_id: int, for_update: bool = False) -> LearningProfile:
        if for_update:
            profile = self.db.scalar(
                select(LearningProfile).where(LearningProfile.user_id == user_id).with_for_update()
            )
        else:
            profile = self.db.get(LearningProfile, user_id)
        if profile is None:
            profile = LearningProfile(user_id=user_id)
            self.db.add(profile)
            self.db.flush()
        return profile

    def get_event(self, user_id: int, event_key: str) -> LearningEvent | None:
        return self.db.scalar(select(LearningEvent).where(
            LearningEvent.user_id == user_id, LearningEvent.event_key == event_key
        ))

    def add_event(self, event: LearningEvent) -> None:
        self.db.add(event)

    def list_events(self, user_id: int) -> list[LearningEvent]:
        return list(self.db.scalars(select(LearningEvent).where(
            LearningEvent.user_id == user_id
        ).order_by(LearningEvent.created_at)))

    def commit(self) -> None:
        self.db.commit()

    def rollback(self) -> None:
        self.db.rollback()

    def refresh(self, entity: object) -> None:
        self.db.refresh(entity)
