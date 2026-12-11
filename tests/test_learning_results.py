"""Learning evidence survives navigation, retries, and independent recognition errors."""

from copy import deepcopy
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import uuid4

import pytest
from sqlalchemy import select

from app.core.exceptions import ConflictError, NotFoundError
from app.models.learning_result import LearningItemAction
from app.repositories.learning_result_repository import LearningResultRepository
from app.schemas.learning_result import LearningActionCreate, LearningSessionCreate
from app.services.learning_result_service import LearningResultService
from app.services.word_reading_service import get_lesson_catalog


@pytest.fixture
def learning_service(create_user):
    user_id, _headers = create_user()
    from app.db.session import SessionLocal

    with SessionLocal() as db:
        service = LearningResultService(LearningResultRepository(db), get_lesson_catalog)
        yield user_id, service


def new_session(service, user_id):
    catalog = get_lesson_catalog("bai-01")
    payload = LearningSessionCreate(session_id=uuid4(), lesson_id="bai-01", content_version=catalog["contentVersion"])
    return service.create(user_id, payload), payload


def action(item_id, action_type, payload=None, action_id=None):
    return LearningActionCreate(action_id=action_id or uuid4(), item_id=item_id, action_type=action_type, payload=payload or {})


def find_item(session, item_id):
    return next(item for item in session.items if item.item_id == item_id)


def test_session_contains_every_step_and_resume_is_idempotent(learning_service):
    user_id, service = learning_service
    session, create = new_session(service, user_id)
    assert {item.step for item in session.items} == {1, 2, 3, 4, 5}
    assert service.create(user_id, create).session_id == session.session_id
    first_id = session.items[0].item_id
    service.record_action(user_id, session.session_id, action(first_id, "viewed"))
    result = service.record_action(user_id, session.session_id, action("step3:cà", "checkpoint"))
    assert result.current_step == 3
    assert result.current_item_id == "step3:cà"
    assert service.active(user_id, "bai-01", session.content_version).session_id == session.session_id
    assert result.status == "in_progress"
    assert result.finished_at is None
    another, _payload = new_session(service, user_id)
    assert another.session_id != session.session_id
    assert all(item.status == "not_started" for item in another.items)
    service.record_action(user_id, session.session_id, action(first_id, "listened"))
    assert service.active(user_id, "bai-01", session.content_version).session_id == another.session_id


def test_passive_steps_do_not_get_fabricated_grades_or_attempts(learning_service):
    user_id, service = learning_service
    session, _payload = new_session(service, user_id)
    sound = next(item for item in session.items if item.kind == "sound")
    example = next(item for item in session.items if item.step == 2)
    service.record_action(user_id, session.session_id, action(sound.item_id, "viewed"))
    listened = action(example.item_id, "listened")
    service.record_action(user_id, session.session_id, listened)
    service.record_action(user_id, session.session_id, listened)
    updated = service.record_action(user_id, session.session_id, action(example.item_id, "listened", {"automatic": True}))
    result = find_item(updated, example.item_id)
    assert result.listen_count == 1
    assert result.automatic_listen_count == 1
    assert result.attempt_count == 0
    assert result.first_result is None
    assert result.status == "viewed"


def test_answers_are_graded_by_canonical_target_and_first_latest_are_retained(learning_service):
    user_id, service = learning_service
    session, _payload = new_session(service, user_id)
    wrong = action("step3:cà", "answer_submitted", {"consonant": "c", "vowel": "o", "tone": "huyền"})
    service.record_action(user_id, session.session_id, wrong)
    service.record_action(user_id, session.session_id, wrong)
    latest = service.record_action(user_id, session.session_id, action("step3:cà", "answer_submitted", {"consonant": "c", "vowel": "a", "tone": "huyền"}))
    result = find_item(latest, "step3:cà")
    assert result.first_result["outcome"] == "incorrect"
    assert result.latest_result["outcome"] == "correct"
    assert result.latest_valid_result["outcome"] == "correct"
    assert result.attempt_count == 2
    assert result.status == "completed"
    choice = next(item for item in session.items if item.step == 4)
    latest = service.record_action(user_id, session.session_id, action(choice.item_id, "answer_submitted", {"choice": choice.target}))
    assert find_item(latest, choice.item_id).latest_result["outcome"] == "correct"


def test_idempotency_payload_collision_and_ownership_are_checked(learning_service, create_user):
    user_id, service = learning_service
    session, _payload = new_session(service, user_id)
    command = action("step3:cà", "answer_submitted", {"consonant": "c", "vowel": "a", "tone": "huyền"})
    service.record_action(user_id, session.session_id, command)
    with pytest.raises(ConflictError):
        service.record_action(user_id, session.session_id, action("step3:cà", "answer_submitted", {"consonant": "c", "vowel": "o", "tone": "huyền"}, command.action_id))
    other_user, _headers = create_user("other-results@example.com")
    with pytest.raises(NotFoundError):
        service.get(other_user, session.session_id)


def test_speech_retry_cache_and_errors_keep_latest_valid_learning_result(learning_service):
    user_id, service = learning_service
    session, _payload = new_session(service, user_id)
    target = next(item for item in session.items if item.step == 5)
    attempt_id = str(uuid4())
    reserved, cached = service.reserve_speech(user_id, session.session_id, attempt_id, target.item_id)
    assert reserved.status == "processing" and cached is None
    with pytest.raises(ConflictError):
        service.reserve_speech(user_id, session.session_id, attempt_id, target.item_id)
    service.finish_speech(user_id, session.session_id, attempt_id, {"outcome": "matched", "transcript": target.target, "provider": "test", "model": "test"})
    _reserved, cached = service.reserve_speech(user_id, session.session_id, attempt_id, target.item_id)
    assert cached["outcome"] == "matched"
    unclear_id = str(uuid4())
    service.reserve_speech(user_id, session.session_id, unclear_id, target.item_id)
    service.finish_speech(user_id, session.session_id, unclear_id, {"outcome": "unclear", "transcript": "", "reason": "no_speech"})
    error_id = str(uuid4())
    service.reserve_speech(user_id, session.session_id, error_id, target.item_id)
    updated = service.fail_speech(user_id, session.session_id, error_id, "provider_timeout")
    item = find_item(updated, target.item_id)
    assert item.attempt_count == 2
    assert item.technical_error_count == 1
    assert item.first_result["outcome"] == "matched"
    assert item.latest_result["outcome"] == "unclear"
    assert item.latest_valid_result["outcome"] == "matched"
    assert item.last_error["code"] == "provider_timeout"
    _reserved, cached = service.reserve_speech(user_id, session.session_id, error_id, target.item_id)
    assert cached is None  # Retry the same recording after a transient provider failure.
    recovered = service.finish_speech(user_id, session.session_id, error_id, {"outcome": "matched", "transcript": target.target})
    assert find_item(recovered, target.item_id).attempt_count == 3
    service.finish_speech(user_id, session.session_id, error_id, {"outcome": "matched", "transcript": target.target})
    assert find_item(service.get(user_id, session.session_id), target.item_id).attempt_count == 3


def test_complete_requires_handled_words_and_keeps_skip_and_review(learning_service):
    user_id, service = learning_service
    session, _payload = new_session(service, user_id)
    with pytest.raises(ConflictError):
        service.complete(user_id, session.session_id)
    words = [item for item in session.items if item.step == 5]
    for item in words:
        service.record_action(user_id, session.session_id, action(item.item_id, "skipped"))
    updated = service.record_action(user_id, session.session_id, action(words[0].item_id, "review_requested"))
    assert find_item(updated, words[0].item_id).review_requested is True
    result = service.complete(user_id, session.session_id)
    assert result.status == "in_progress" and result.finished_at is not None
    assert service.active(user_id, "bai-01", session.content_version).session_id == session.session_id
    assert all(item.attempt_count == 0 for item in result.items)
    assert service.complete(user_id, session.session_id).finished_at == result.finished_at
    resumed = service.record_action(user_id, session.session_id, action(words[0].item_id, "viewed"))
    assert resumed.finished_at is None


def test_catalog_version_conflict_and_session_snapshot(learning_service):
    user_id, service = learning_service
    catalog = get_lesson_catalog("bai-01")
    with pytest.raises(ConflictError):
        service.create(user_id, LearningSessionCreate(session_id=uuid4(), lesson_id="bai-01", content_version="old-version"))
    session, _payload = new_session(service, user_id)
    changed = deepcopy(catalog)
    changed["step3"]["items"][0]["word"] = "changed"
    service.catalog_loader = lambda _lesson_id: changed
    result = service.record_action(user_id, session.session_id, action("step3:cà", "answer_submitted", {"consonant": "c", "vowel": "a", "tone": "huyền"}))
    assert find_item(result, "step3:cà").latest_result["outcome"] == "correct"
    stored = service.repository.db.scalars(select(LearningItemAction).where(LearningItemAction.session_id == session.session_id)).all()
    assert len(stored) == 1


def test_learning_result_api_auth_and_foreign_session(client, create_user):
    assert client.get("/api/v1/me/learning-sessions", params={"lessonId": "bai-01"}).status_code == 401
    _user_id, headers = create_user()
    catalog = get_lesson_catalog("bai-01")
    payload = {"sessionId": str(uuid4()), "lessonId": "bai-01", "contentVersion": catalog["contentVersion"]}
    response = client.post("/api/v1/me/learning-sessions", headers=headers, json=payload)
    assert response.status_code == 200, response.text
    assert {item["step"] for item in response.json()["items"]} == {1, 2, 3, 4, 5}
    _other_id, other_headers = create_user("foreign-session@example.com")
    response = client.get(f'/api/v1/me/learning-sessions/{payload["sessionId"]}', headers=other_headers)
    assert response.status_code == 404


def test_concurrent_item_updates_do_not_lose_attempts(learning_service):
    user_id, service = learning_service
    session, _payload = new_session(service, user_id)
    barrier = Barrier(2)
    from app.db.session import SessionLocal

    def submit():
        with SessionLocal() as db:
            independent_service = LearningResultService(LearningResultRepository(db), get_lesson_catalog)
            barrier.wait(timeout=5)
            independent_service.record_action(user_id, session.session_id, action(
                "step3:cà", "answer_submitted", {"consonant": "c", "vowel": "o", "tone": "huyền"},
            ))

    with ThreadPoolExecutor(max_workers=2) as executor:
        futures = [executor.submit(submit) for _ in range(2)]
        for future in futures:
            future.result(timeout=15)
    service.repository.db.expire_all()
    result = service.get(user_id, session.session_id)
    assert find_item(result, "step3:cà").attempt_count == 2
    actions = service.repository.db.scalars(select(LearningItemAction).where(LearningItemAction.session_id == session.session_id)).all()
    assert sorted(action.sequence for action in actions) == [1, 2]


def test_concurrent_speech_reservation_is_idempotent(learning_service):
    user_id, service = learning_service
    session, _payload = new_session(service, user_id)
    word = next(item for item in session.items if item.step == 5)
    attempt_id = str(uuid4())
    barrier = Barrier(2)
    from app.db.session import SessionLocal

    def reserve():
        with SessionLocal() as db:
            independent_service = LearningResultService(LearningResultRepository(db), get_lesson_catalog)
            barrier.wait(timeout=5)
            try:
                independent_service.reserve_speech(user_id, session.session_id, attempt_id, word.item_id)
                return "reserved"
            except ConflictError:
                return "already_processing"

    with ThreadPoolExecutor(max_workers=2) as executor:
        futures = [executor.submit(reserve) for _ in range(2)]
        assert sorted(future.result(timeout=15) for future in futures) == ["already_processing", "reserved"]
    actions = service.repository.db.scalars(select(LearningItemAction).where(LearningItemAction.session_id == session.session_id)).all()
    assert len(actions) == 1
    assert actions[0].id == attempt_id


def test_skip_cancels_pending_recognition_and_late_result_cannot_replace_it(learning_service):
    user_id, service = learning_service
    session, _payload = new_session(service, user_id)
    words = [item for item in session.items if item.step == 5]
    attempt_id = str(uuid4())
    service.reserve_speech(user_id, session.session_id, attempt_id, words[0].item_id)
    service.record_action(user_id, session.session_id, action(words[0].item_id, "skipped"))
    with pytest.raises(ConflictError):
        service.finish_speech(user_id, session.session_id, attempt_id, {"outcome": "matched", "transcript": words[0].target})
    result = service.get(user_id, session.session_id)
    item = find_item(result, words[0].item_id)
    assert item.status == "skipped"
    assert item.attempt_count == 0
    assert item.technical_error_count == 0
    assert item.latest_result is None
    for word in words[1:]:
        service.record_action(user_id, session.session_id, action(word.item_id, "skipped"))
    assert service.complete(user_id, session.session_id).status == "in_progress"


def test_failed_old_recording_cannot_retry_while_new_recording_is_processing(learning_service):
    user_id, service = learning_service
    session, _payload = new_session(service, user_id)
    word = next(item for item in session.items if item.step == 5)
    old_id, new_id = str(uuid4()), str(uuid4())
    service.reserve_speech(user_id, session.session_id, old_id, word.item_id)
    service.fail_speech(user_id, session.session_id, old_id, "SpeechTimeoutError")
    service.reserve_speech(user_id, session.session_id, new_id, word.item_id)
    with pytest.raises(ConflictError):
        service.reserve_speech(user_id, session.session_id, old_id, word.item_id)
    item = find_item(service.get(user_id, session.session_id), word.item_id)
    assert item.attempt_count == 0
    assert item.technical_error_count == 1


def test_technical_error_advances_the_session_snapshot_timestamp(learning_service):
    user_id, service = learning_service
    session, _payload = new_session(service, user_id)
    word = next(item for item in session.items if item.step == 5)
    attempt_id = str(uuid4())
    service.reserve_speech(user_id, session.session_id, attempt_id, word.item_id)
    before = service.get(user_id, session.session_id).updated_at
    failed = service.fail_speech(user_id, session.session_id, attempt_id, "SpeechTimeoutError")
    assert failed.updated_at > before
