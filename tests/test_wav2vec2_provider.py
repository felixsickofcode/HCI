import io
import wave

import pytest

from app.core.exceptions import SpeechInputError
from app.services.groq_asr_provider import AsrTranscript
from app.services.wav2vec2_asr_provider import Wav2Vec2AsrProvider
from app.services.word_reading_service import (
    WordReadingService,
    compare_exact,
)


pytestmark = pytest.mark.no_db


def test_compare_exact_matches_target_with_tones():
    assert compare_exact("cá", AsrTranscript("cá", ())) == "matched"


def test_compare_exact_normalizes_case_and_punctuation():
    assert compare_exact("Cá.", AsrTranscript(" cá ", ())) == "matched"


def test_compare_exact_rejects_wrong_tone_and_word():
    assert compare_exact("cá", AsrTranscript("cà", ())) == "not_matched"
    assert compare_exact("cá", AsrTranscript("con cá", ())) == "not_matched"


def test_compare_exact_empty_transcript_is_unclear():
    assert compare_exact("cá", AsrTranscript("", ())) == "unclear"
    assert compare_exact("cá", AsrTranscript("   ", ())) == "unclear"


def test_wav2vec2_provider_attributes():
    provider = Wav2Vec2AsrProvider("test/model", "abc123")
    assert provider.provider == "wav2vec2"
    assert provider.model == "test/model"


def test_wav2vec2_invalid_audio_raises_before_model_load():
    provider = Wav2Vec2AsrProvider("test/model", "abc123")
    with pytest.raises(SpeechInputError):
        import asyncio

        asyncio.run(provider.transcribe(b"not-a-wav-file", "audio/wav", "reading.wav"))


def make_wav(seconds: float = 0.5) -> bytes:
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as recording:
        recording.setnchannels(1)
        recording.setsampwidth(2)
        recording.setframerate(16000)
        recording.writeframes(b"\x00\x00" * int(16000 * seconds))
    return buffer.getvalue()


def test_service_uses_exact_compare_for_wav2vec2_provider():
    class FakeWav2Vec2:
        provider = "wav2vec2"
        model = "test/model"

        async def transcribe(self, audio, content_type, filename):
            return AsrTranscript("cà", ())

    service = WordReadingService(FakeWav2Vec2())
    result = asyncio_run(
        service.recognize("bai-01", "step5:cá", make_wav(), "audio/wav", user_id=1)
    )
    assert result.outcome == "not_matched"
    assert result.provider == "wav2vec2"


def asyncio_run(coro):
    import asyncio

    return asyncio.run(coro)
