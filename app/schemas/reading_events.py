from typing import Annotated, Literal

from pydantic import ConfigDict, Field

from app.schemas.base import CamelModel


SafeIdentifier = Annotated[str, Field(min_length=1, max_length=160, pattern=r"^[A-Za-z0-9_.:-]+$")]


class ReadingEventWrite(CamelModel):
    """Lifecycle diagnostics only: never reading text, samples, images or client timestamps."""

    model_config = ConfigDict(extra="forbid")

    event_id: SafeIdentifier
    event: Literal[
        "gaze_checkpoint", "resume_departed", "resume_returned", "resume_shown",
        "resume_accepted", "resume_dismissed", "resume_unavailable",
    ]
    session_id: SafeIdentifier | None = None
    document_id: SafeIdentifier | None = None
    segment_id: SafeIdentifier | None = None
    source: Literal["calibrated", "validated", "reader_position", "document_start", "none"] = "none"
    reason: Literal["disabled"] | None = None
