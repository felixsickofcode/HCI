import logging

import pytest
from fastapi.testclient import TestClient


pytestmark = pytest.mark.no_db


def _client() -> TestClient:
    from app.main import app

    return TestClient(app)


def event_data(event="resume_shown"):
    return {"eventId": "event-1", "event": event, "sessionId": "session-1",
            "documentId": "doc-1", "segmentId": "block-2", "source": "calibrated"}


@pytest.mark.parametrize("event", ["gaze_checkpoint", "resume_departed", "resume_returned", "resume_shown",
                                  "resume_accepted", "resume_dismissed", "resume_unavailable"])
def test_guest_events_are_logged_in_the_backend_without_database(event, caplog):
    caplog.set_level(logging.INFO, logger="uvicorn.error")
    response = _client().post("/api/v1/reading-events", json=event_data(event))
    assert response.status_code == 204
    assert response.content == b""
    records = [record for record in caplog.records if "[ReadingResume]" in record.getMessage()]
    assert len(records) == 1
    assert f"event={event}" in records[0].getMessage()
    assert "session=session-1 document=doc-1 segment=block-2 source=calibrated" in records[0].getMessage()


@pytest.mark.parametrize("field", ["x", "y", "samples", "timestamp", "image", "video", "text"])
def test_raw_data_and_document_text_are_rejected_before_logging(field, caplog):
    caplog.set_level(logging.INFO, logger="uvicorn.error")
    response = _client().post("/api/v1/reading-events", json={**event_data(), field: "private-content"})
    assert response.status_code == 422
    assert not any("[ReadingResume]" in record.getMessage() for record in caplog.records)
    assert "private-content" not in caplog.text


@pytest.mark.parametrize("change", [{"sessionId": "injected\nlog"}, {"event": "arbitrary"},
                                   {"source": "raw-camera"}, {"segmentId": "x" * 161}])
def test_invalid_identifiers_and_events_are_rejected(change, caplog):
    caplog.set_level(logging.INFO, logger="uvicorn.error")
    response = _client().post("/api/v1/reading-events", json={**event_data(), **change})
    assert response.status_code == 422
    assert not any("[ReadingResume]" in record.getMessage() for record in caplog.records)


def test_generic_return_and_disabled_reason_can_be_traced(caplog):
    caplog.set_level(logging.INFO, logger="uvicorn.error")
    response = _client().post("/api/v1/reading-events", json={"eventId": "event-2",
        "event": "resume_unavailable", "source": "none", "reason": "disabled"})
    assert response.status_code == 204
    assert "segment=- source=none reason=disabled" in caplog.text
