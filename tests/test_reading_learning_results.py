"""Reading sessions reuse durable item evidence without changing phonics semantics."""
from uuid import uuid4

import pytest

from app.core.exceptions import ConflictError
from app.repositories.learning_result_repository import LearningResultRepository
from app.schemas.learning_result import LearningActionCreate, LearningSessionCreate
from app.services.learning_result_service import LearningResultService


@pytest.fixture
def reading_session(create_user):
    from app.db.session import SessionLocal
    from app.services.reading_lesson_service import list_reading_lessons

    uid, _ = create_user()
    lesson = list_reading_lessons()[0]
    with SessionLocal() as db:
        service = LearningResultService(LearningResultRepository(db))
        create = LearningSessionCreate(session_id=uuid4(), lesson_id=lesson["id"], content_version=lesson["contentVersion"])
        session = service.create(uid, create)
        yield uid, service, lesson, session, create


def act(service, uid, sid, item, kind, payload=None, action_id=None):
    return service.record_action(uid, sid, LearningActionCreate(
        action_id=action_id or uuid4(), item_id=item, action_type=kind, payload=payload or {},
    ))


def test_reading_session_requires_questions_and_sentences_before_completion(reading_session):
    uid, service, lesson, session, create = reading_session
    sid = session.session_id
    assert service.create(uid, create).session_id == sid
    assert len(session.items) == len(lesson["sentences"]) + len(lesson["questions"])
    assert session.current_step == 5
    for sentence in lesson["sentences"]:
        act(service, uid, sid, sentence["id"], "skipped")
    with pytest.raises(ConflictError):
        service.complete(uid, sid)
    for question in lesson["questions"]:
        act(service, uid, sid, question["id"], "skipped")
    ended = service.complete(uid, sid)
    assert ended.status == "in_progress"
    assert ended.finished_at is not None
    assert ended.progress.completed == 0


def test_answers_keep_first_latest_and_retries_do_not_invent_attempts(reading_session):
    uid, service, lesson, session, _ = reading_session
    q = lesson["questions"][0]
    wrong = next(choice for choice in q["options"] if choice != q["answer"])
    aid = uuid4()
    act(service, uid, session.session_id, q["id"], "answer_submitted", {"choice": wrong}, aid)
    act(service, uid, session.session_id, q["id"], "answer_submitted", {"choice": wrong}, aid)
    updated = act(service, uid, session.session_id, q["id"], "answer_submitted", {"choice": q["answer"]})
    item = next(item for item in updated.items if item.item_id == q["id"])
    assert item.attempt_count == 2
    assert item.first_result["outcome"] == "incorrect"
    assert item.latest_result["outcome"] == "correct"
    assert item.status == "completed"
    updated = act(service, uid, session.session_id, q["id"], "answer_submitted", {"choice": wrong})
    assert next(item for item in updated.items if item.item_id == q["id"]).status == "in_progress"


def test_unclear_sentence_remains_distinct_from_valid_result(reading_session):
    uid, service, lesson, session, _ = reading_session
    target = lesson["sentences"][0]
    for outcome in ("matched", "unclear"):
        aid = str(uuid4())
        service.reserve_speech(uid, session.session_id, aid, target["id"])
        updated = service.finish_speech(uid, session.session_id, aid, {"outcome": outcome, "transcript": target["text"]})
    item = next(item for item in updated.items if item.item_id == target["id"])
    assert item.latest_result["outcome"] == "unclear"
    assert item.latest_valid_result["outcome"] == "matched"
