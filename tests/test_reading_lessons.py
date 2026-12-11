"""Authored readings and transcript comparison keep Vietnamese tones intact."""
import unicodedata

import pytest

pytestmark = pytest.mark.no_db


def test_three_readings_have_short_sentences_and_grounded_questions():
    from app.services.reading_lesson_service import list_reading_lessons, reading_catalog

    lessons = list_reading_lessons()
    assert len(lessons) == 3
    for lesson in lessons:
        assert 5 <= len(lesson["sentences"]) <= 7
        assert len(lesson["questions"]) == 2
        sentences = {item["id"]: item["text"] for item in lesson["sentences"]}
        assert all(0 < len(text) <= 180 for text in sentences.values())
        assert len(lesson["paragraphs"]) == 3
        assert [sid for paragraph in lesson["paragraphs"] for sid in paragraph] == list(sentences)
        assert all(1 <= len(paragraph) <= 3 for paragraph in lesson["paragraphs"])
        # Default summarization requires at least 300 characters of source text.
        assert len(" ".join(sentences.values())) >= 300
        for question in lesson["questions"]:
            assert question["answer"] in question["options"]
            assert question["sourceSentenceId"] in sentences
            assert question["answer"].casefold() in sentences[question["sourceSentenceId"]].casefold()
        catalog = reading_catalog(lesson["id"])
        assert catalog["kind"] == "reading"
        assert catalog["contentVersion"] == lesson["contentVersion"]


def test_reading_library_response_keeps_paragraph_structure():
    from app.schemas.reading_lesson import ReadingLibraryRead
    from app.services.reading_lesson_service import list_reading_lessons

    lessons = list_reading_lessons()
    response = ReadingLibraryRead.model_validate({"items": lessons}).model_dump(by_alias=True)
    assert response["items"][0]["paragraphs"] == lessons[0]["paragraphs"]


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
