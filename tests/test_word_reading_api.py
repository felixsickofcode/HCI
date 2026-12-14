import asyncio
from types import SimpleNamespace
from uuid import uuid4

import httpx
import pytest
from fastapi import FastAPI
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient

from app.core.exceptions import AppError, ConflictError, SpeechInputError, SpeechUnavailableError
from app.services.groq_asr_provider import AsrSegment, AsrTranscript
from app.services.word_reading_service import WordReadingService, get_lesson_catalog


pytestmark = pytest.mark.no_db
WEBM = b"\x1aE\xdf\xa3recorded-audio"


class FakeResults:
    def __init__(self):
        self.session = SimpleNamespace(catalog_snapshot={"catalog": get_lesson_catalog("bai-01")})
        self.actions = {}
        self.saved = []

    def require_session(self, uid, sid):
        return self.session

    def reserve_speech(self, uid, sid, aid, item):
        if aid in self.actions:
            if self.actions[aid] is None:
                raise ConflictError("Đang nhận dạng")
            if self.actions[aid].get("errorCode") in {
                "SpeechUnavailableError", "SpeechTimeoutError", "SpeechRateLimitError", "SpeechProviderError",
                "recognition_interrupted",
            }:
                self.actions[aid] = None
                return None, None
            return None, self.actions[aid]
        self.actions[aid] = None
        return None, None

    def finish_speech(self, uid, sid, aid, result):
        if self.actions[aid] and self.actions[aid].get("errorCode") == "recognition_cancelled":
            raise ConflictError("Bản thu đã được hủy")
        self.actions[aid] = result
        self.saved.append(result)

    def fail_speech(self, uid, sid, aid, code):
        self.actions[aid] = {"errorCode": code}


class FakeProvider:
    provider = "groq"
    model = "whisper-large-v3"

    def __init__(self, error=None):
        self.calls = 0
        self.error = error

    async def transcribe(self, *args):
        self.calls += 1
        if self.error:
            raise self.error
        return AsrTranscript("cá", (AsrSegment(-0.1, 0.01),), 1)


def make_app(provider=None, authenticated=True):
    # Keep DB/settings initialization inside a test, after the database fixture's setup.
    from app.api.deps import get_current_user, get_learning_result_service, get_word_reading_service
    from app.api.v1.endpoints.word_reading import router
    provider = provider or FakeProvider()
    service = WordReadingService(provider)
    results = FakeResults()
    app = FastAPI()
    app.include_router(router, prefix="/api/v1")

    @app.exception_handler(AppError)
    async def app_error_handler(request, exc):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})

    app.dependency_overrides[get_word_reading_service] = lambda: service
    app.dependency_overrides[get_learning_result_service] = lambda: results
    if authenticated:
        app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=7)
    return app, provider, results


def form():
    return {"sessionId": str(uuid4()), "attemptId": str(uuid4()), "lessonId": "bai-01", "itemId": "step5:cá"}


def post(client, data):
    return client.post("/api/v1/phonics/speech-attempts", data=data,
                       files={"audio": ("micro.webm", WEBM, "audio/webm")})


def test_public_catalog_and_authenticated_speech_contract():
    app, provider, results = make_app()
    client = TestClient(app)
    catalog = client.get("/api/v1/phonics/lessons/bai-01/word-practice")
    assert catalog.status_code == 200
    body = catalog.json()
    assert body["lessonId"] == "bai-01"
    assert body["chapterId"] == "chapter-1"
    assert body["items"][1] == {"id": "step5:cá", "word": "cá"}
    assert {item["step"] for item in body["learningItems"]} == {1, 2, 3, 4}
    data = form()
    response = post(client, data)
    assert response.status_code == 200
    assert response.json() == {"attemptId": data["attemptId"], "itemId": "step5:cá", "transcript": "cá",
                               "outcome": "matched", "provider": "groq", "model": "whisper-large-v3"}
    assert results.saved == [{"transcript": "cá", "outcome": "matched", "provider": "groq", "model": "whisper-large-v3"}]
    assert provider.calls == 1


def test_completed_attempt_is_reused_without_another_recognition():
    app, provider, _ = make_app()
    client = TestClient(app)
    data = form()
    assert post(client, data).json() == post(client, data).json()
    assert provider.calls == 1


def test_concurrent_duplicate_attempt_does_not_call_provider_twice():
    async def run():
        started, release = asyncio.Event(), asyncio.Event()

        class SlowProvider(FakeProvider):
            async def transcribe(self, *args):
                self.calls += 1
                started.set()
                await release.wait()
                return AsrTranscript("cá", (AsrSegment(-0.1, 0.01),), 1)

        app, provider, _ = make_app(SlowProvider())
        data = form()
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            first = asyncio.create_task(client.post("/api/v1/phonics/speech-attempts", data=data,
                                                    files={"audio": ("x.webm", WEBM, "audio/webm")}))
            await asyncio.wait_for(started.wait(), timeout=5)
            second = await client.post("/api/v1/phonics/speech-attempts", data=data,
                                       files={"audio": ("x.webm", WEBM, "audio/webm")})
            assert second.status_code == 409
            release.set()
            assert (await first).status_code == 200
            assert provider.calls == 1

    asyncio.run(run())


def test_retry_after_transient_failure_reuses_attempt_identity_and_records_one_result():
    app, provider, results = make_app(FakeProvider(SpeechUnavailableError()))
    client = TestClient(app)
    data = form()
    assert post(client, data).status_code == 503
    assert results.saved == []
    provider.error = None
    second = post(client, data)
    assert second.status_code == 200
    assert second.json()["attemptId"] == data["attemptId"]
    assert second.json()["outcome"] == "matched"
    assert post(client, data).json() == second.json()
    assert provider.calls == 2
    assert len(results.saved) == 1


def test_permanent_validation_failure_is_cached_without_another_provider_call():
    app, provider, results = make_app(FakeProvider(SpeechInputError()))
    client = TestClient(app)
    data = form()
    assert post(client, data).status_code == 422
    provider.error = None
    assert post(client, data).status_code == 422
    assert provider.calls == 1
    assert results.saved == []


def test_cancelled_attempt_returns_conflict_instead_of_a_late_matched_result():
    async def run():
        started, release = asyncio.Event(), asyncio.Event()

        class SlowProvider(FakeProvider):
            async def transcribe(self, *args):
                self.calls += 1
                started.set()
                await release.wait()
                return AsrTranscript("cá", (AsrSegment(-0.1, 0.01),), 1)

        app, provider, results = make_app(SlowProvider())
        data = form()
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            pending = asyncio.create_task(client.post("/api/v1/phonics/speech-attempts", data=data,
                                                     files={"audio": ("x.webm", WEBM, "audio/webm")}))
            await asyncio.wait_for(started.wait(), timeout=5)
            results.actions[data["attemptId"]] = {"errorCode": "recognition_cancelled"}
            release.set()
            assert (await pending).status_code == 409
            retry = await client.post("/api/v1/phonics/speech-attempts", data=data,
                                      files={"audio": ("x.webm", WEBM, "audio/webm")})
            assert retry.status_code == 409
            assert provider.calls == 1
            assert results.saved == []

    asyncio.run(run())


def test_wrong_lesson_and_invalid_uuid_do_not_call_provider():
    app, provider, _ = make_app()
    client = TestClient(app)
    data = form()
    data["lessonId"] = "bai-02"
    assert post(client, data).status_code == 422
    data = form()
    data["attemptId"] = "not-a-uuid"
    assert post(client, data).status_code == 422
    assert provider.calls == 0


def test_microphone_upload_requires_authentication_but_catalog_does_not():
    app, provider, _ = make_app(authenticated=False)
    client = TestClient(app)
    assert client.get("/api/v1/phonics/lessons/bai-01/word-practice").status_code == 200
    assert post(client, form()).status_code == 401
    assert provider.calls == 0
