from typing import Literal
from uuid import UUID

from pydantic import Field

from app.schemas.base import CamelModel


SpeechOutcome = Literal["matched", "not_matched", "unclear"]


class WordPracticeItem(CamelModel):
    id: str
    word: str


class LearningCatalogItem(CamelModel):
    id: str
    step: int = Field(ge=1, le=4)
    index: int = Field(ge=0)
    kind: Literal["sound", "tone", "example", "blend", "quiz"]


class WordPracticeRead(CamelModel):
    lesson_id: str
    chapter_id: str
    content_version: str
    items: list[WordPracticeItem]
    learning_items: list[LearningCatalogItem]


class SpeechAttemptRead(CamelModel):
    attempt_id: UUID
    item_id: str
    transcript: str
    outcome: SpeechOutcome
    provider: str
    model: str
