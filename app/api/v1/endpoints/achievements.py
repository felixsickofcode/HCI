from fastapi import APIRouter

from app.api.deps import CurrentUser, GamificationServiceDep
from app.schemas.gamification import AchievementRead, LearningEventCreate, LearningEventRead

router = APIRouter(prefix="/me/achievements", tags=["achievements"])


@router.get("", response_model=AchievementRead)
def get_achievements(current_user: CurrentUser, service: GamificationServiceDep) -> AchievementRead:
    return service.get_achievements(current_user.id)


@router.post("/events", response_model=LearningEventRead)
def record_learning_event(payload: LearningEventCreate, current_user: CurrentUser, service: GamificationServiceDep) -> LearningEventRead:
    return service.record_event(current_user.id, payload)
