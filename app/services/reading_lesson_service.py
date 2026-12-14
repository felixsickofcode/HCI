"""Canonical short readings, independent of learner accounts or uploaded documents."""
from copy import deepcopy
from dataclasses import replace
from functools import lru_cache
from hashlib import sha256
import json
from pathlib import Path
import re
import unicodedata

from app.core.exceptions import NotFoundError
from app.services.groq_asr_provider import AsrTranscript
from app.services.word_reading_service import compare_transcript


def _content_version(lesson: dict) -> str:
    # Discovery metadata must not invalidate existing practice snapshots.
    metadata = {"level", "topic", "coverImage", "contentVersion"}
    content = {key: value for key, value in lesson.items() if key not in metadata}
    return sha256(json.dumps(content, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()


@lru_cache(maxsize=1)
def _lessons() -> list[dict]:
    path = Path(__file__).resolve().parents[1] / "data" / "reading_lessons.json"
    lessons = json.loads(path.read_text(encoding="utf-8"))
    for lesson in lessons:
        lesson["contentVersion"] = _content_version(lesson)
    return lessons


def list_reading_lessons() -> list[dict]:
    return deepcopy(_lessons())


def reading_catalog(lesson_id: str) -> dict:
    for lesson in _lessons():
        if lesson["id"] == lesson_id:
            return {**deepcopy(lesson), "kind": "reading", "lessonId": lesson_id, "chapterId": "reading-library"}
    raise NotFoundError("Không tìm thấy bài đọc. Bạn hãy chọn lại bài trong thư viện.")


def compare_sentence(expected: str, transcript: AsrTranscript) -> str:
    def normalize(text: str) -> str:
        # NFC preserves tones; punctuation/case are not errors when reading aloud.
        return " ".join(re.findall(r"[^\W_]+", unicodedata.normalize("NFC", text).casefold()))

    return compare_transcript(normalize(expected), replace(transcript, text=normalize(transcript.text)))
