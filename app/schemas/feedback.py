from datetime import datetime
from typing import Annotated, Literal

from pydantic import ConfigDict, EmailStr, Field, field_validator

from app.schemas.base import CamelModel


FeedbackFeature = Literal[
    "reading", "upload", "speech", "explanation", "summary", "vocabulary",
    "phonics", "achievement", "account", "other",
]
FeedbackMessage = Annotated[str, Field(min_length=1, max_length=3000)]
FeedbackDetail = Annotated[str, Field(min_length=1, max_length=2000)]


class FeedbackFields(CamelModel):
    model_config = ConfigDict(extra="forbid")

    feature: FeedbackFeature
    reply_email: EmailStr | None = Field(default=None, max_length=254)

    @field_validator(
        "message", "steps", "expected_result", "benefit", "reply_email",
        mode="before", check_fields=False,
    )
    @classmethod
    def trim_text(cls, value: object) -> object:
        if isinstance(value, str):
            if "\x00" in value:
                raise ValueError("Text must not contain a null character")
            return value.strip() or None
        return value


class ExperienceFeedbackWrite(FeedbackFields):
    kind: Literal["experience"]
    ease_rating: int = Field(ge=1, le=5, strict=True)
    message: FeedbackMessage | None = None


class BugFeedbackWrite(FeedbackFields):
    kind: Literal["bug"]
    message: FeedbackMessage
    steps: FeedbackDetail | None = None
    expected_result: FeedbackDetail | None = None


class SuggestionFeedbackWrite(FeedbackFields):
    kind: Literal["suggestion"]
    message: FeedbackMessage
    benefit: FeedbackDetail | None = None


FeedbackWrite = Annotated[
    ExperienceFeedbackWrite | BugFeedbackWrite | SuggestionFeedbackWrite,
    Field(discriminator="kind"),
]


class FeedbackRead(CamelModel):
    id: int
    created_at: datetime
