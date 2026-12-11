from fastapi import APIRouter

from app.api.v1.endpoints.word_reading import recognize_word
from app.schemas.reading_lesson import ReadingLibraryRead
from app.schemas.word_reading import SpeechAttemptRead
from app.services.reading_lesson_service import list_reading_lessons

router = APIRouter(prefix="/reading-lessons", tags=["reading-lessons"])


@router.get("", response_model=ReadingLibraryRead)
def get_reading_lessons():
    return {"items": list_reading_lessons()}


# Same ownership checks, UUID reservation/cache, provider, quota and audio cleanup.
# The session snapshot selects either a word or a reading sentence on the server.
router.add_api_route("/speech-attempts", recognize_word, methods=["POST"], response_model=SpeechAttemptRead)
