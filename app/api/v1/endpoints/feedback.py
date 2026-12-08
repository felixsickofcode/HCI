from fastapi import APIRouter, status

from app.api.deps import FeedbackServiceDep, OptionalCurrentUser
from app.schemas.feedback import FeedbackRead, FeedbackWrite


router = APIRouter(prefix="/feedback", tags=["feedback"])


@router.post("", response_model=FeedbackRead, status_code=status.HTTP_201_CREATED)
def create_feedback(
    data: FeedbackWrite,
    current_user: OptionalCurrentUser,
    service: FeedbackServiceDep,
) -> FeedbackRead:
    return service.submit(data, user_id=current_user.id if current_user else None)
