from fastapi import APIRouter, Response, status

from app.schemas.reading_events import ReadingEventWrite
from app.services.reading_events_service import log_reading_event


router = APIRouter(prefix="/reading-events", tags=["reading-events"])


@router.post("", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
def record_reading_event(data: ReadingEventWrite) -> Response:
    log_reading_event(data)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
