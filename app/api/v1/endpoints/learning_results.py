from uuid import UUID

from fastapi import APIRouter, Query

from app.api.deps import CurrentUser, LearningResultServiceDep
from app.schemas.learning_result import LearningActionCreate, LearningSessionCreate, LearningSessionRead, LearningChapterRead, LearningLessonSummary


router = APIRouter(prefix="/me/learning-sessions", tags=["learning-results"])


@router.post("", response_model=LearningSessionRead)
def create_session(payload: LearningSessionCreate, user: CurrentUser, service: LearningResultServiceDep):
    return service.create(user.id, payload)


@router.get("", response_model=LearningSessionRead | None)
def active_session(user: CurrentUser, service: LearningResultServiceDep, lesson_id: str = Query(alias="lessonId", max_length=64), content_version: str | None = Query(default=None, alias="contentVersion", max_length=80)):
    return service.active(user.id, lesson_id, content_version)


@router.get("/chapters/{chapter_id}", response_model=LearningChapterRead)
def chapter_summary(chapter_id: str, user: CurrentUser, service: LearningResultServiceDep):
    return service.chapter_summary(user.id, chapter_id)


@router.get("/lessons/{lesson_id}", response_model=LearningLessonSummary)
def lesson_summary(lesson_id: str, user: CurrentUser, service: LearningResultServiceDep):
    return service.lesson_summary(user.id, lesson_id)


@router.get("/{session_id}", response_model=LearningSessionRead)
def read_session(session_id: UUID, user: CurrentUser, service: LearningResultServiceDep):
    return service.get(user.id, str(session_id))


@router.post("/{session_id}/actions", response_model=LearningSessionRead)
def record_action(session_id: UUID, payload: LearningActionCreate, user: CurrentUser, service: LearningResultServiceDep):
    return service.record_action(user.id, str(session_id), payload)


@router.post("/{session_id}/complete", response_model=LearningSessionRead)
def complete_session(session_id: UUID, user: CurrentUser, service: LearningResultServiceDep):
    return service.complete(user.id, str(session_id))
