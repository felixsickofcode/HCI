"""Versioned lesson catalog and tone-preserving comparison for word reading."""
from copy import deepcopy
from collections import deque
from dataclasses import dataclass
from functools import lru_cache
from io import BytesIO
import json
from pathlib import Path
from threading import Lock
import time
from typing import Protocol
import unicodedata
import wave

from app.core.exceptions import (
    NotFoundError,
    SpeechInputError,
    SpeechRateLimitError,
    SpeechTooLargeError,
    SpeechUnsupportedAudioError,
)
from app.schemas.word_reading import LearningCatalogItem, SpeechOutcome, WordPracticeRead
from app.services.azure_pronunciation_provider import PronunciationAssessment
from app.services.groq_asr_provider import AsrTranscript


CATALOG_PATH = Path(__file__).resolve().parents[1] / "data" / "phonics_word_practice.json"
MAX_AUDIO_BYTES = 2 * 1024 * 1024
MAX_AUDIO_SECONDS = 15


@lru_cache(maxsize=1)
def _catalog() -> dict:
    return json.loads(CATALOG_PATH.read_text(encoding="utf-8"))


def get_lesson_catalog(lesson_id: str) -> dict:
    lesson = _catalog().get(lesson_id)
    if lesson is None:
        raise NotFoundError("Không tìm thấy bài luyện đọc này.")
    # Callers may keep a session snapshot, never mutate the cached catalog.
    return deepcopy(lesson)


def get_chapter_catalogs(chapter_id: str) -> list[dict]:
    lessons = [deepcopy(lesson) for lesson in _catalog().values() if lesson["chapterId"] == chapter_id]
    if not lessons:
        raise NotFoundError("Không tìm thấy chương học này.")
    return lessons


def normalize_spoken_word(text: str) -> str:
    text = unicodedata.normalize("NFC", text).casefold().strip()
    while text and unicodedata.category(text[0]).startswith("P"):
        text = text[1:].lstrip()
    while text and unicodedata.category(text[-1]).startswith("P"):
        text = text[:-1].rstrip()
    return " ".join(text.split())


def compare_transcript(expected: str, transcript: AsrTranscript) -> SpeechOutcome:
    actual = normalize_spoken_word(transcript.text)
    if not actual or not transcript.segments:
        return "unclear"
    # Provisional rejection gates, NOT calibrated pronunciation confidence.
    # Their suitability must be checked against human-reviewed Vietnamese clips.
    if any(segment.no_speech_prob >= 0.6 or segment.avg_logprob < -1.0 for segment in transcript.segments):
        return "unclear"
    return "matched" if actual == normalize_spoken_word(expected) else "not_matched"


def compare_exact(expected: str, transcript: AsrTranscript) -> SpeechOutcome:
    """Quyết định cho Wav2Vec2: đối chiếu transcript greedy với từ mục tiêu.

    Wav2Vec2 không có metadata chất lượng kiểu Whisper, nên không điền giá trị
    giả để đi qua cổng của compare_transcript. Transcript rỗng là chưa đủ bằng
    chứng, trả unclear; còn lại so khớp chính xác sau chuẩn hóa.
    """
    actual = normalize_spoken_word(transcript.text)
    if not actual:
        return "unclear"
    return "matched" if actual == normalize_spoken_word(expected) else "not_matched"


def compare_pronunciation(
    expected: str, assessment: PronunciationAssessment, *, minimum_accuracy: float = 70,
) -> SpeechOutcome:
    actual = normalize_spoken_word(assessment.text)
    # Trial gates only: these are not calibrated Vietnamese pronunciation grades.
    if (not actual or not assessment.words or assessment.confidence is None
            or assessment.confidence < 0.5 or assessment.accuracy_score is None):
        return "unclear"
    supported_errors = {"None", "Mispronunciation", "Omission", "Insertion"}
    if any(word.accuracy_score is None or word.error_type not in supported_errors for word in assessment.words):
        return "unclear"
    target = normalize_spoken_word(expected)
    spoken_words = " ".join(normalize_spoken_word(word.word) for word in assessment.words)
    if actual != target or spoken_words != target:
        return "not_matched"
    if (assessment.accuracy_score < minimum_accuracy
            or any(word.error_type != "None" or word.accuracy_score < minimum_accuracy for word in assessment.words)):
        return "not_matched"
    return "matched"


class AsrProvider(Protocol):
    provider: str
    model: str

    async def transcribe(self, audio: bytes, content_type: str, filename: str) -> AsrTranscript: ...


class PronunciationProvider(Protocol):
    provider: str
    model: str

    async def assess(self, audio: bytes, content_type: str, reference: str) -> PronunciationAssessment: ...


@dataclass(frozen=True)
class SpeechRecognitionResult:
    transcript: str
    outcome: SpeechOutcome
    provider: str
    model: str


class WordReadingService:
    def __init__(
        self, provider: AsrProvider, *, hourly_limit: int = 120,
        pronunciation_provider: PronunciationProvider | None = None, pronunciation_min_accuracy: float = 70,
    ):
        self.provider = provider
        self.pronunciation_provider = pronunciation_provider
        self.pronunciation_min_accuracy = pronunciation_min_accuracy
        self.hourly_limit = hourly_limit
        self._requests: dict[int, deque[float]] = {}
        self._quota_lock = Lock()

    def _consume_quota(self, user_id: int) -> None:
        now = time.monotonic()
        with self._quota_lock:
            expired = [key for key, values in self._requests.items() if not values or values[-1] <= now - 3600]
            for key in expired:
                del self._requests[key]
            requests = self._requests.setdefault(user_id, deque())
            while requests and requests[0] <= now - 3600:
                requests.popleft()
            if len(requests) >= self.hourly_limit:
                raise SpeechRateLimitError("Bạn đã dùng hết lượt nhận dạng trong giờ này. Hãy thử lại sau.")
            requests.append(now)

    def practice(self, lesson_id: str) -> WordPracticeRead:
        lesson = get_lesson_catalog(lesson_id)
        mapping = []
        for kind, collection in (("sound", "sounds"), ("tone", "tones")):
            mapping.extend(
                LearningCatalogItem(id=item["id"], step=1, index=index, kind=kind)
                for index, item in enumerate(lesson["step1"][collection])
            )
        for step, kind in ((2, "example"), (3, "blend"), (4, "quiz")):
            mapping.extend(
                LearningCatalogItem(id=item["id"], step=step, index=index, kind=kind)
                for index, item in enumerate(lesson[f"step{step}"]["items"])
            )
        return WordPracticeRead(
            lesson_id=lesson_id,
            chapter_id=lesson["chapterId"],
            content_version=lesson["contentVersion"],
            items=lesson["step5"]["items"],
            learning_items=mapping,
        )

    @staticmethod
    def target_word(lesson_id: str, item_id: str, catalog: dict | None = None) -> str:
        lesson = catalog if catalog is not None else get_lesson_catalog(lesson_id)
        if lesson.get("lessonId") != lesson_id:
            raise SpeechInputError("Phiên luyện đọc không khớp bài học.")
        if lesson.get("kind") == "reading":
            for item in lesson["sentences"]:
                if item["id"] == item_id:
                    return item["text"]
            raise SpeechInputError("Câu luyện đọc không thuộc bài này. Hãy chọn lại câu trong bài.")
        for item in lesson["step5"]["items"]:
            if item["id"] == item_id:
                return item["word"]
        raise SpeechInputError("Từ luyện đọc không thuộc bài học này. Hãy tải lại bài học.")

    @staticmethod
    def validate_audio(audio: bytes, content_type: str) -> tuple[str, str]:
        if len(audio) > MAX_AUDIO_BYTES:
            raise SpeechTooLargeError()
        if not audio:
            raise SpeechInputError("Bản ghi âm trống. Hãy bật micro và ghi lại.")
        mime = content_type.split(";", 1)[0].lower().strip()
        formats = {
            "audio/webm": ("webm", audio.startswith(b"\x1aE\xdf\xa3")),
            "audio/ogg": ("ogg", audio.startswith(b"OggS")),
            "audio/wav": ("wav", audio.startswith(b"RIFF") and audio[8:12] == b"WAVE"),
            "audio/x-wav": ("wav", audio.startswith(b"RIFF") and audio[8:12] == b"WAVE"),
            "audio/mp4": ("m4a", len(audio) >= 12 and audio[4:8] == b"ftyp"),
            "audio/m4a": ("m4a", len(audio) >= 12 and audio[4:8] == b"ftyp"),
        }
        if mime not in formats:
            raise SpeechUnsupportedAudioError()
        extension, valid = formats[mime]
        if not valid:
            raise SpeechInputError("Bản ghi âm bị hỏng. Hãy ghi lại.")
        if extension == "wav":
            try:
                with wave.open(BytesIO(audio), "rb") as recording:
                    seconds = recording.getnframes() / recording.getframerate()
                    if seconds <= 0 or seconds > MAX_AUDIO_SECONDS:
                        raise SpeechInputError("Hãy ghi âm một từ trong tối đa 15 giây.")
            except (wave.Error, EOFError, ZeroDivisionError) as exc:
                raise SpeechInputError("Bản ghi âm bị hỏng. Hãy ghi lại.") from exc
        return mime, f"reading.{extension}"

    async def recognize(
        self, lesson_id: str, item_id: str, audio: bytes,
        content_type: str, filename: str = "", *, user_id: int, catalog: dict | None = None,
    ) -> SpeechRecognitionResult:
        expected = self.target_word(lesson_id, item_id, catalog)
        mime, safe_filename = self.validate_audio(audio, content_type)
        self._consume_quota(user_id)
        is_sentence = catalog is not None and catalog.get("kind") == "reading"
        if self.pronunciation_provider is not None and not is_sentence:
            assessment = await self.pronunciation_provider.assess(audio, mime, expected)
            if assessment.duration is not None and assessment.duration > MAX_AUDIO_SECONDS:
                raise SpeechInputError("Hãy ghi âm một từ trong tối đa 15 giây.")
            return SpeechRecognitionResult(
                transcript=assessment.text,
                outcome=compare_pronunciation(expected, assessment, minimum_accuracy=self.pronunciation_min_accuracy),
                provider=self.pronunciation_provider.provider,
                model=self.pronunciation_provider.model,
            )
        result = await self.provider.transcribe(audio, mime, safe_filename)
        if result.duration is not None and result.duration > MAX_AUDIO_SECONDS:
            raise SpeechInputError("Hãy ghi âm một từ trong tối đa 15 giây.")
        # Nhánh Wav2Vec2 dùng quy tắc riêng, không mượn cổng metadata của Whisper.
        if getattr(self.provider, "provider", "") == "wav2vec2":
            compare = compare_exact
        else:
            compare = compare_transcript
            if is_sentence:
                from app.services.reading_lesson_service import compare_sentence

                compare = compare_sentence
        return SpeechRecognitionResult(
            transcript=result.text,
            outcome=compare(expected, result),
            provider=self.provider.provider,
            model=self.provider.model,
        )
