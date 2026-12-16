from fastapi import APIRouter

from app.api.deps import CurrentUser, LLMAssistServiceDep
from app.schemas.llm_assist import ExplainRequest, ExplainResponse
from app.schemas.reading_questions import ReadingQuestionsRequest, ReadingQuestionsResponse

router = APIRouter(prefix="/assist", tags=["assist"])


@router.post("/explain", response_model=ExplainResponse)
def explain_word(data: ExplainRequest, service: LLMAssistServiceDep, user: CurrentUser):
    return service.explain_word(data, user.id)


@router.post('/reading-questions')
def reading_questions(data: ReadingQuestionsRequest, service: LLMAssistServiceDep, user: CurrentUser) -> ReadingQuestionsResponse:
    return service.reading_questions(data, user.id)
