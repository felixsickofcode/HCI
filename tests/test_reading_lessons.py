"""Authored readings and transcript comparison keep Vietnamese tones intact."""
import unicodedata
from collections import Counter
from copy import deepcopy
from pathlib import Path

import pytest

pytestmark = pytest.mark.no_db


def test_reading_library_has_balanced_levels_and_grounded_questions():
    from app.services.reading_lesson_service import list_reading_lessons, reading_catalog

    lessons = list_reading_lessons()
    assert len(lessons) == 8
    assert Counter(lesson["level"] for lesson in lessons) == {"A1": 2, "A2": 2, "B1": 2, "B2": 2}
    assert len({lesson["id"] for lesson in lessons}) == len(lessons)
    public = Path(__file__).resolve().parents[1] / "frontend" / "public"
    for lesson in lessons:
        assert 5 <= len(lesson["sentences"]) <= 12
        assert 2 <= len(lesson["questions"]) <= 4
        assert lesson["topic"]
        assert lesson["coverImage"].startswith("/assets/reading/")
        cover = (public / lesson["coverImage"].lstrip("/")).resolve()
        assert cover.is_relative_to(public.resolve()) and cover.is_file()
        sentences = {item["id"]: item["text"] for item in lesson["sentences"]}
        assert all(0 < len(text) <= 180 for text in sentences.values())
        assert 3 <= len(lesson["paragraphs"]) <= 4
        assert [sid for paragraph in lesson["paragraphs"] for sid in paragraph] == list(sentences)
        assert all(1 <= len(paragraph) <= 4 for paragraph in lesson["paragraphs"])
        assert len({item["id"] for item in lesson["questions"]}) == len(lesson["questions"])
        # Default summarization requires at least 300 characters of source text.
        assert len(" ".join(sentences.values())) >= 300
        for question in lesson["questions"]:
            assert question["answer"] in question["options"]
            assert question["sourceSentenceId"] in sentences
            assert question["answer"].casefold() in sentences[question["sourceSentenceId"]].casefold()
        catalog = reading_catalog(lesson["id"])
        assert catalog["kind"] == "reading"
        assert catalog["contentVersion"] == lesson["contentVersion"]


def test_discovery_metadata_preserves_existing_practice_versions():
    from app.services.reading_lesson_service import _content_version, list_reading_lessons

    previous = {
        "reading:chu-meo-cua-lan": "ac0f45262d8479f174767d38169318d313e298b284716bc19da3e900de2b08b9",
        "reading:buoi-sang-o-vuon": "59d4ac3046e578803c45cbb4b0bc89c27bb5aa7f0de2c087ad186e204b7642dc",
        "reading:chiec-o-mau-xanh": "559c591f591569c7d30ccd66ea04ed8af90cc47b6103e2cde1cff9de4ae44db1",
    }
    lessons = list_reading_lessons()
    assert {lesson["id"]: lesson["contentVersion"] for lesson in lessons[:3]} == previous
    lesson = deepcopy(lessons[0])
    lesson.update(level="B2", topic="Chủ đề khác", coverImage="/assets/reading/other.webp")
    assert _content_version(lesson) == lessons[0]["contentVersion"]
    lesson["sentences"][0]["text"] = "Lan có hai con mèo."
    assert _content_version(lesson) != lessons[0]["contentVersion"]


def test_reading_library_response_keeps_paragraph_structure():
    from app.schemas.reading_lesson import ReadingLibraryRead
    from app.services.reading_lesson_service import list_reading_lessons

    lessons = list_reading_lessons()
    response = ReadingLibraryRead.model_validate({"items": lessons}).model_dump(by_alias=True)
    assert response["items"][0]["paragraphs"] == lessons[0]["paragraphs"]
    for source, item in zip(lessons, response["items"]):
        assert item["level"] == source["level"]
        assert item["topic"] == source["topic"]
        assert item["coverImage"] == source["coverImage"]


@pytest.mark.parametrize("actual,outcome", [
    ("lan có một con mèo", "matched"),
    ("Lan có một con mèo!", "matched"),
    (unicodedata.normalize("NFD", "Lan có một con mèo."), "matched"),
    ("Lan có một con meo.", "not_matched"),
    ("Mèo có một con Lan.", "not_matched"),
    ("Lan có con mèo.", "not_matched"),
    ("", "unclear"),
])
def test_sentence_matching_ignores_punctuation_but_preserves_order_and_tones(actual, outcome):
    from app.services.groq_asr_provider import AsrSegment, AsrTranscript
    from app.services.reading_lesson_service import compare_sentence

    assert compare_sentence("Lan có một con mèo.", AsrTranscript(actual, (AsrSegment(-0.1, 0.01),))) == outcome


def test_uncertain_recognition_is_not_reported_as_mismatch():
    from app.services.groq_asr_provider import AsrSegment, AsrTranscript
    from app.services.reading_lesson_service import compare_sentence

    assert compare_sentence("Lan có mèo.", AsrTranscript("Lan có mèo.", ())) == "unclear"
    assert compare_sentence("Lan có mèo.", AsrTranscript("Nội dung khác", (AsrSegment(-2, 0.8),))) == "unclear"
