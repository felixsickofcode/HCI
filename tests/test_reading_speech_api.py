"""Readings share phonics transcription, quota, reservation, and technical errors."""
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import FastAPI
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient

from app.core.exceptions import AppError, SpeechUnavailableError
from app.services.groq_asr_provider import AsrSegment, AsrTranscript
from app.services.word_reading_service import WordReadingService
from tests.test_word_reading_api import FakeResults

pytestmark = pytest.mark.no_db
WEBM = b"\x1aE\xdf\xa3recorded-audio"


class Provider:
    provider = "test"
    model = "test"

    def __init__(self, text="Lan có một con mèo", error=None):
        self.text, self.error, self.calls = text, error, 0

    async def transcribe(self, *args):
        self.calls += 1
        if self.error:
            raise self.error
        return AsrTranscript(self.text, (AsrSegment(-0.1, 0.01),), 2)


def setup(authenticated=True, provider=None):
    from app.api.deps import get_current_user, get_learning_result_service, get_word_reading_service
    from app.api.v1.endpoints.reading_lessons import router
    from app.services.reading_lesson_service import list_reading_lessons, reading_catalog

    lesson = list_reading_lessons()[0]
    results = FakeResults()
    results.session.catalog_snapshot = {"catalog": reading_catalog(lesson["id"])}
    provider = provider or Provider()
    service = WordReadingService(provider)
    app = FastAPI()
    app.include_router(router, prefix="/api/v1")

    @app.exception_handler(AppError)
    async def handle_error(request, exc):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})

    app.dependency_overrides[get_learning_result_service] = lambda: results
    app.dependency_overrides[get_word_reading_service] = lambda: service
    if authenticated:
        app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=3)
    data = {"lessonId": lesson["id"], "itemId": "sentence:1", "sessionId": str(uuid4()), "attemptId": str(uuid4())}
    return TestClient(app), data, provider, results


def post(client, data, audio=WEBM):
    return client.post("/api/v1/reading-lessons/speech-attempts", data=data,
                       files={"audio": ("reading.webm", audio, "audio/webm")})


def test_public_readings_and_cached_sentence_attempt():
    client, data, provider, results = setup()
    assert len(client.get("/api/v1/reading-lessons").json()["items"]) == 3
    first = post(client, data)
    assert first.status_code == 200, first.text
    assert first.json()["outcome"] == "matched"
    assert post(client, data).json() == first.json()
    assert provider.calls == 1
    assert len(results.saved) == 1


def test_sentence_with_different_tone_does_not_match():
    client, data, _, _ = setup(provider=Provider("Lan có một con meo"))
    assert post(client, data).json()["outcome"] == "not_matched"


def test_guests_cannot_call_speech():
    client, data, provider, _ = setup(authenticated=False)
    assert post(client, data).status_code == 401
    assert provider.calls == 0


def test_catalog_snapshot_rejects_a_different_reading_or_question_as_speech():
    client, data, provider, _ = setup()
    assert post(client, {**data, "lessonId": "reading:other"}).status_code == 422
    assert post(client, {**data, "itemId": "question:1"}).status_code == 422
    assert provider.calls == 0


def test_provider_error_is_retryable_without_a_reading_result():
    client, data, provider, results = setup(provider=Provider(error=SpeechUnavailableError()))
    assert post(client, data).status_code == 503
    assert not results.saved
    provider.error = None
    assert post(client, data).status_code == 200
    assert len(results.saved) == 1


def test_reading_endpoint_rejects_large_audio_before_provider():
    client, data, provider, _ = setup()
    assert post(client, data, WEBM + b"0" * (2 * 1024 * 1024)).status_code == 413
    assert provider.calls == 0
