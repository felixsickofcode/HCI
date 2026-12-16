import asyncio
from dataclasses import asdict
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Form, UploadFile

from app.api.deps import CurrentUser, LearningResultServiceDep, WordReadingServiceDep
from app.core.exceptions import (
    AppError,
    ConflictError,
    SpeechInputError,
    SpeechProviderError,
    SpeechRateLimitError,
    SpeechTimeoutError,
    SpeechTooLargeError,
    SpeechUnavailableError,
    SpeechUnsupportedAudioError,
)
from app.schemas.word_reading import SpeechAttemptRead, WordPracticeRead
from app.services.word_reading_service import MAX_AUDIO_BYTES


router = APIRouter(prefix="/phonics", tags=["phonics"])


@router.get("/lessons/{lesson_id}/word-practice", response_model=WordPracticeRead)
def get_word_practice(lesson_id: str, service: WordReadingServiceDep):
    return service.practice(lesson_id)


_CACHED_ERRORS = {
    error.__name__: error for error in (
        SpeechInputError, SpeechProviderError, SpeechRateLimitError, SpeechTimeoutError,
        SpeechTooLargeError, SpeechUnavailableError, SpeechUnsupportedAudioError,
    )
}


@router.post("/speech-attempts", response_model=SpeechAttemptRead)
async def recognize_word(
    service: WordReadingServiceDep,
    results: LearningResultServiceDep,
    user: CurrentUser,
    lesson_id: Annotated[str, Form(alias="lessonId", min_length=1, max_length=64)],
    item_id: Annotated[str, Form(alias="itemId", min_length=1, max_length=160)],
    attempt_id: Annotated[UUID, Form(alias="attemptId")],
    session_id: Annotated[UUID, Form(alias="sessionId")],
    audio: Annotated[UploadFile, File()],
):
    try:
        session = results.require_session(user.id, str(session_id))
        catalog = session.catalog_snapshot["catalog"]
        service.target_word(lesson_id, item_id, catalog)
        _, cached = results.reserve_speech(user.id, str(session_id), str(attempt_id), item_id)
        if cached is not None:
            if "errorCode" in cached:
                if cached["errorCode"] == "recognition_cancelled":
                    raise ConflictError("Bản thu này đã được hủy. Bạn hãy thu lại nếu muốn luyện đọc tiếp.")
                raise _CACHED_ERRORS.get(cached["errorCode"], SpeechUnavailableError)()
            return SpeechAttemptRead(attempt_id=attempt_id, item_id=item_id, **{
                key: cached[key] for key in ("transcript", "outcome", "provider", "model")
            })

        try:
            # Bound memory before handing bytes to the service. Audio is never persisted.
            recorded = await audio.read(MAX_AUDIO_BYTES + 1)
            result = await service.recognize(
                lesson_id, item_id, recorded, audio.content_type or "", audio.filename or "",
                user_id=user.id, catalog=catalog,
            )
        except AppError as exc:
            results.fail_speech(user.id, str(session_id), str(attempt_id), type(exc).__name__)
            raise
        except asyncio.CancelledError:
            results.fail_speech(user.id, str(session_id), str(attempt_id), "recognition_interrupted")
            raise
        except Exception:
            results.fail_speech(user.id, str(session_id), str(attempt_id), "unexpected_error")
            raise

        payload = asdict(result)
        results.finish_speech(user.id, str(session_id), str(attempt_id), payload)
        return SpeechAttemptRead(attempt_id=attempt_id, item_id=item_id, **payload)
    finally:
        await audio.close()
