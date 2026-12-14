import asyncio
from io import BytesIO
import json
import subprocess
import unicodedata
import wave

import httpx
import pytest

from app.core.exceptions import (
    NotFoundError,
    SpeechInputError,
    SpeechProviderError,
    SpeechRateLimitError,
    SpeechTimeoutError,
    SpeechTooLargeError,
    SpeechUnavailableError,
    SpeechUnsupportedAudioError,
)
from app.services.groq_asr_provider import AsrSegment, AsrTranscript, GroqAsrProvider
from app.services.azure_pronunciation_provider import PronunciationAssessment, PronunciationWord
from app.services.word_reading_service import (
    CATALOG_PATH,
    MAX_AUDIO_BYTES,
    WordReadingService,
    compare_transcript,
    get_lesson_catalog,
)

pytestmark = pytest.mark.no_db

WEBM = b"\x1aE\xdf\xa3recorded-audio"


def transcript(text="cá", logprob=-0.2, no_speech=0.01):
    return AsrTranscript(text, (AsrSegment(logprob, no_speech),), 1.0)


class FakeProvider:
    provider = "groq"
    model = "whisper-large-v3"

    def __init__(self, result=None, error=None):
        self.result = result or transcript()
        self.error = error
        self.calls = []

    async def transcribe(self, audio, content_type, filename):
        self.calls.append((audio, content_type, filename))
        if self.error:
            raise self.error
        return self.result


def recognize(service, **changes):
    args = dict(lesson_id="bai-01", item_id="step5:cá", audio=WEBM,
                content_type="audio/webm;codecs=opus", filename="private-name.webm", user_id=7)
    args.update(changes)
    return asyncio.run(service.recognize(**args))


@pytest.mark.parametrize("actual,expected", [
    ("CÁ.", "matched"),
    ("  “cá”  ", "matched"),
    (unicodedata.normalize("NFD", "cá"), "matched"),
    ("ca", "not_matched"),
    ("cà", "not_matched"),
    ("cả", "not_matched"),
    ("cá cá", "not_matched"),
    ("con cá", "not_matched"),
    ("c a", "not_matched"),
    ("", "unclear"),
])
def test_comparison_preserves_vietnamese_tones_and_requires_whole_transcript(actual, expected):
    assert compare_transcript("cá", transcript(actual)) == expected


def test_unclear_audio_is_separate_from_mismatch():
    assert compare_transcript("cá", transcript("cá", no_speech=0.8)) == "unclear"
    assert compare_transcript("cá", transcript("cá", logprob=-1.5)) == "unclear"
    assert compare_transcript("cá", AsrTranscript("cá", ())) == "unclear"


def test_service_uses_catalog_target_and_sanitizes_uploaded_filename():
    provider = FakeProvider()
    result = recognize(WordReadingService(provider))
    assert result.outcome == "matched"
    assert result.transcript == "cá"
    assert provider.calls == [(WEBM, "audio/webm", "reading.webm")]


def test_service_grades_using_session_catalog_snapshot():
    snapshot = get_lesson_catalog("bai-01")
    snapshot["step5"]["items"][1]["word"] = "cà"
    result = recognize(WordReadingService(FakeProvider()), catalog=snapshot)
    assert result.outcome == "not_matched"
    assert get_lesson_catalog("bai-01")["step5"]["items"][1]["word"] == "cá"


@pytest.mark.parametrize("changes,error", [
    ({"item_id": "step4:cá"}, SpeechInputError),
    ({"item_id": "step5:foreign"}, SpeechInputError),
    ({"lesson_id": "not-a-lesson"}, NotFoundError),
    ({"audio": b""}, SpeechInputError),
    ({"audio": b"not-an-audio-file"}, SpeechInputError),
    ({"audio": b"x" * (MAX_AUDIO_BYTES + 1)}, SpeechTooLargeError),
    ({"content_type": "text/plain"}, SpeechUnsupportedAudioError),
])
def test_service_validates_target_and_file_before_provider(changes, error):
    provider = FakeProvider()
    with pytest.raises(error):
        recognize(WordReadingService(provider), **changes)
    assert provider.calls == []


def test_per_user_quota_is_separate_and_expires(monkeypatch):
    now = [100.0]
    monkeypatch.setattr("app.services.word_reading_service.time.monotonic", lambda: now[0])
    provider = FakeProvider()
    service = WordReadingService(provider, hourly_limit=1)
    recognize(service)
    with pytest.raises(SpeechRateLimitError):
        recognize(service)
    recognize(service, user_id=8)
    now[0] += 3601
    recognize(service)
    assert len(provider.calls) == 3


def test_rejects_long_wav_before_asr_and_long_other_audio_after_asr():
    buffer = BytesIO()
    with wave.open(buffer, "wb") as recording:
        recording.setnchannels(1)
        recording.setsampwidth(2)
        recording.setframerate(16000)
        recording.writeframes(b"\0\0" * 16000 * 16)
    provider = FakeProvider()
    with pytest.raises(SpeechInputError):
        recognize(WordReadingService(provider), audio=buffer.getvalue(), content_type="audio/wav")
    assert provider.calls == []
    provider.result = AsrTranscript("cá", (AsrSegment(-0.2, 0.01),), 20.0)
    with pytest.raises(SpeechInputError):
        recognize(WordReadingService(provider))


def test_provider_request_is_vietnamese_transcription_without_answer_prompt():
    requests = []

    def handle(request):
        requests.append(request)
        return httpx.Response(200, json={"text": "cá", "duration": 1.2,
            "segments": [{"avg_logprob": -0.2, "no_speech_prob": 0.01}]})

    provider = GroqAsrProvider("test-key", transport=httpx.MockTransport(handle))
    result = asyncio.run(provider.transcribe(WEBM, "audio/webm", "reading.webm"))
    assert result.text == "cá"
    request = requests[0]
    body = request.content.decode("utf-8", errors="replace")
    assert request.url.path == "/openai/v1/audio/transcriptions"
    assert 'name="language"\r\n\r\nvi' in body
    assert 'name="model"\r\n\r\nwhisper-large-v3' in body
    assert 'name="response_format"\r\n\r\nverbose_json' in body
    assert 'name="prompt"' not in body
    assert 'name="hotwords"' not in body
    assert "cá" not in body


@pytest.mark.parametrize("status,error", [
    (400, SpeechInputError), (401, SpeechUnavailableError), (403, SpeechUnavailableError),
    (429, SpeechRateLimitError), (500, SpeechUnavailableError), (404, SpeechProviderError),
])
def test_provider_maps_technical_errors_without_inventing_learning_outcome(status, error):
    provider = GroqAsrProvider("test", transport=httpx.MockTransport(lambda _: httpx.Response(status)))
    with pytest.raises(error):
        asyncio.run(provider.transcribe(WEBM, "audio/webm", "reading.webm"))


def test_provider_timeout_missing_key_and_malformed_payload():
    def timeout(request):
        raise httpx.ReadTimeout("timeout", request=request)

    with pytest.raises(SpeechTimeoutError):
        asyncio.run(GroqAsrProvider("key", transport=httpx.MockTransport(timeout)).transcribe(WEBM, "audio/webm", "x"))
    with pytest.raises(SpeechUnavailableError):
        asyncio.run(GroqAsrProvider(None).transcribe(WEBM, "audio/webm", "x"))
    for payload in ({"text": 42}, {"text": "cá", "segments": [{"avg_logprob": float("nan"), "no_speech_prob": 0.1}]}):
        provider = GroqAsrProvider("key", transport=httpx.MockTransport(lambda _: httpx.Response(200, content=json.dumps(payload))))
        with pytest.raises(SpeechProviderError):
            asyncio.run(provider.transcribe(WEBM, "audio/webm", "x"))


def test_missing_any_segment_metadata_yields_unclear_not_a_confident_match():
    payload = {"text": "cá", "segments": [{"avg_logprob": -0.1, "no_speech_prob": 0.01}, {}]}
    provider = GroqAsrProvider("key", transport=httpx.MockTransport(lambda _: httpx.Response(200, json=payload)))
    result = asyncio.run(provider.transcribe(WEBM, "audio/webm", "x"))
    assert compare_transcript("cá", result) == "unclear"


def test_catalog_contains_28_lessons_in_seven_chapters_with_distinct_word_ids():
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    assert set(catalog) == {f"bai-{number:02}" for number in range(1, 29)}
    assert {item["chapterId"] for item in catalog.values()} == {f"chapter-{number}" for number in range(1, 8)}
    for lesson_id, lesson in catalog.items():
        words = lesson["step5"]["items"]
        assert 4 <= len(words) <= 6
        assert len({item["id"] for item in words}) == len(words)
        assert len({item["word"] for item in words}) == len(words)
        targets = {item["result"] for item in lesson["step2"]["items"]}
        targets |= {item["word"] for item in lesson["step3"]["items"]}
        targets |= {item["answer"] for item in lesson["step4"]["items"]}
        targets |= {item["example"] for item in lesson["step1"]["tones"]}
        assert all(item["word"] in targets and item["id"] == f"step5:{item['word']}" for item in words)
        read = WordReadingService(FakeProvider()).practice(lesson_id)
        assert read.content_version == lesson["contentVersion"]
        assert len(read.learning_items) == len(lesson["step1"]["sounds"]) + len(lesson["step1"]["tones"]) + 12


def test_checked_in_catalog_matches_canonical_frontend_and_reviewed_selections():
    root = CATALOG_PATH.parents[2]
    result = subprocess.run(["node", "scripts/export_phonics_catalog.cjs", "--check"], cwd=root,
                            capture_output=True, text=True, encoding="utf-8", timeout=30)
    assert result.returncode == 0, result.stdout + result.stderr


def pronunciation(**changes):
    values = dict(text="cá", confidence=0.95, accuracy_score=90.0, duration=0.8,
                  words=(PronunciationWord("cá", 90.0, "None"),))
    values.update(changes)
    return PronunciationAssessment(**values)


class FakePronunciationProvider:
    provider = "azure"
    model = "pronunciation-assessment-vi-VN"

    def __init__(self, result=None, error=None):
        self.result = result or pronunciation()
        self.error = error
        self.calls = []

    async def assess(self, audio, content_type, reference):
        self.calls.append((audio, content_type, reference))
        if self.error:
            raise self.error
        return self.result


@pytest.mark.parametrize("changes,expected", [
    ({}, "matched"),
    ({"text": "CÁ."}, "matched"),
    ({"text": unicodedata.normalize("NFD", "cá")}, "matched"),
    ({"text": "ca"}, "not_matched"),
    ({"text": "cà"}, "not_matched"),
    ({"text": "con cá"}, "not_matched"),
    ({"text": "cá cá"}, "not_matched"),
    ({"accuracy_score": 60}, "not_matched"),
    ({"words": (PronunciationWord("cá", 60, "None"),)}, "not_matched"),
    ({"words": (PronunciationWord("cà", 90, "None"),)}, "not_matched"),
    ({"words": (PronunciationWord("cá", 90, "Mispronunciation"),)}, "not_matched"),
    ({"words": (PronunciationWord("cá", 0, "Omission"),)}, "not_matched"),
    ({"text": ""}, "unclear"),
    ({"words": ()}, "unclear"),
    ({"confidence": 0.2}, "unclear"),
    ({"confidence": None}, "unclear"),
    ({"accuracy_score": None}, "unclear"),
    ({"words": (PronunciationWord("cá", None, "None"),)}, "unclear"),
    ({"words": (PronunciationWord("cá", 90, None),)}, "unclear"),
    ({"words": (PronunciationWord("cá", 90, "UnknownError"),)}, "unclear"),
])
def test_pronunciation_needs_tone_correct_text_and_supported_assessment_metadata(changes, expected):
    from app.services.word_reading_service import compare_pronunciation

    assert compare_pronunciation("cá", pronunciation(**changes), minimum_accuracy=70) == expected


def test_azure_receives_the_target_from_session_snapshot_instead_of_client_data():
    asr = FakeProvider()
    assessment = FakePronunciationProvider()
    snapshot = get_lesson_catalog("bai-01")
    snapshot["step5"]["items"][1]["word"] = "cà"
    result = recognize(WordReadingService(asr, pronunciation_provider=assessment), catalog=snapshot)
    assert result.provider == "azure"
    assert result.model == "pronunciation-assessment-vi-VN"
    assert result.outcome == "not_matched"
    assert assessment.calls == [(WEBM, "audio/webm", "cà")]
    assert asr.calls == []


def test_sentence_reading_keeps_independent_asr_even_when_word_assessment_is_enabled():
    asr = FakeProvider(result=transcript("Lan có cá."))
    assessment = FakePronunciationProvider(error=AssertionError("must not assess a sentence"))
    snapshot = {"kind": "reading", "lessonId": "reading-demo",
                "sentences": [{"id": "sentence:1", "text": "Lan có cá."}]}
    result = recognize(WordReadingService(asr, pronunciation_provider=assessment),
                       lesson_id="reading-demo", item_id="sentence:1", catalog=snapshot)
    assert result.outcome == "matched"
    assert result.provider == "groq"
    assert len(asr.calls) == 1
    assert assessment.calls == []


def test_azure_failure_does_not_silently_fall_back_to_whisper():
    asr = FakeProvider()
    assessment = FakePronunciationProvider(error=SpeechUnavailableError())
    with pytest.raises(SpeechUnavailableError):
        recognize(WordReadingService(asr, pronunciation_provider=assessment))
    assert asr.calls == []


def test_assessment_uses_existing_quota_and_configured_accuracy_threshold():
    assessment = FakePronunciationProvider(result=pronunciation(accuracy_score=75))
    service = WordReadingService(FakeProvider(), pronunciation_provider=assessment,
                                 pronunciation_min_accuracy=80, hourly_limit=1)
    assert recognize(service).outcome == "not_matched"
    with pytest.raises(SpeechRateLimitError):
        recognize(service)
    assert len(assessment.calls) == 1
