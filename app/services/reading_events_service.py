import logging

from app.schemas.reading_events import ReadingEventWrite


# Uvicorn configures this logger at INFO by default, so diagnostics are visible
# in the same terminal as the backend without changing the app's global logging.
logger = logging.getLogger("uvicorn.error")


def log_reading_event(data: ReadingEventWrite) -> None:
    logger.info(
        "[ReadingResume] event=%s eventId=%s session=%s document=%s segment=%s source=%s reason=%s",
        data.event, data.event_id, data.session_id or "-", data.document_id or "-",
        data.segment_id or "-", data.source, data.reason or "-",
    )
