from typing import Literal

from app.schemas.base import CamelModel


class ReadingSentenceRead(CamelModel):
    id: str
    text: str


class ReadingQuestionRead(CamelModel):
    id: str
    prompt: str
    options: list[str]
    answer: str
    source_sentence_id: str


class ReadingLessonRead(CamelModel):
    id: str
    title: str
    description: str
    icon: str
    level: Literal["A1", "A2", "B1", "B2"]
    topic: str
    cover_image: str
    content_version: str
    sentences: list[ReadingSentenceRead]
    paragraphs: list[list[str]]
    questions: list[ReadingQuestionRead]


class ReadingLibraryRead(CamelModel):
    items: list[ReadingLessonRead]
