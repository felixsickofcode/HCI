from collections.abc import Iterator
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.feedback import FeedbackSubmission


class FeedbackRepository:
    def __init__(self, db: Session):
        self.db = db

    def create(self, submission: FeedbackSubmission) -> tuple[int, datetime]:
        self.db.add(submission)
        try:
            self.db.flush()
            receipt = submission.id, submission.created_at
            self.db.commit()
        except SQLAlchemyError:
            self.db.rollback()
            raise
        return receipt

    def iter_for_export(self) -> Iterator[FeedbackSubmission]:
        statement = select(FeedbackSubmission).order_by(FeedbackSubmission.id)
        return self.db.scalars(statement.execution_options(yield_per=200))
