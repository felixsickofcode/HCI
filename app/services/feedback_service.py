from app.models.feedback import FeedbackSubmission
from app.repositories.feedback_repository import FeedbackRepository
from app.schemas.feedback import FeedbackRead, FeedbackWrite


class FeedbackService:
    def __init__(self, repo: FeedbackRepository):
        self.repo = repo

    def submit(self, data: FeedbackWrite, user_id: int | None) -> FeedbackRead:
        submission = FeedbackSubmission(user_id=user_id, **data.model_dump())
        submission_id, created_at = self.repo.create(submission)
        return FeedbackRead(id=submission_id, created_at=created_at)
