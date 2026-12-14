from datetime import datetime, timezone
from types import SimpleNamespace

import pytest

from app.schemas.learning_result import LearningItemRead
from app.services.learning_history import apply_learning_history
from app.services.learning_progress import merge_items

pytestmark = pytest.mark.no_db


def result(outcome, second, action_id=None):
    return {"outcome": outcome, "actionId": action_id or f"action-{second}",
            "recordedAt": f"2026-12-12T00:00:{second:02d}+00:00"}


def item(**changes):
    values = dict(item_id="step5:cà", step=5, kind="word_reading", target="cà", status="not_started",
        attempt_count=0, listen_count=0, automatic_listen_count=0, skip_count=0, technical_error_count=0,
        review_requested=False, first_result=None, latest_result=None, latest_valid_result=None,
        last_error=None, updated_at=datetime(2026, 12, 12, tzinfo=timezone.utc))
    return LearningItemRead(**(values | changes))


def action(kind, second, *, payload=None, outcome=None):
    return SimpleNamespace(item_id="step5:cà", action_type=kind, sequence=second, status="succeeded",
        created_at=datetime(2026, 12, 12, 0, 0, second, tzinfo=timezone.utc), payload=payload or {}, result=outcome)


def test_source_review_is_support_not_an_indefinite_review_request():
    value = item(review_requested=True)
    apply_learning_history([value], [action("source_reviewed", 1)])
    assert not value.review_requested
    assert value.review_updated_at is None


def test_only_a_new_positive_result_resolves_a_graded_review_request():
    wrong = result("not_matched", 2)
    value = item(latest_result=wrong, latest_valid_result=wrong)
    history = [action("review_requested", 1), action("speech_checked", 2, outcome=wrong), action("listened", 3)]
    apply_learning_history([value], history)
    assert value.review_requested
    unclear = result("unclear", 4)
    value.latest_result = unclear
    apply_learning_history([value], history + [action("speech_checked", 4, outcome=unclear)])
    assert value.review_requested
    correct = result("matched", 5)
    value.latest_result = value.latest_valid_result = correct
    apply_learning_history([value], history + [action("speech_checked", 5, outcome=correct)])
    assert not value.review_requested
    assert value.review_updated_at.second == 5


def test_request_made_after_a_positive_result_remains_the_learners_choice():
    correct = result("matched", 1)
    value = item(latest_result=correct, latest_valid_result=correct)
    apply_learning_history([value], [action("speech_checked", 1, outcome=correct), action("review_requested", 2)])
    assert value.review_requested


def test_first_valid_attempt_excludes_unclear_and_technical_results():
    unclear, wrong, correct = result("unclear", 1), result("not_matched", 2), result("matched", 4)
    value = item(first_result=unclear, latest_result=correct, latest_valid_result=correct)
    apply_learning_history([value], [action("speech_checked", 1, outcome=unclear),
        action("speech_checked", 2, outcome=wrong), action("technical_error", 3),
        action("speech_checked", 4, outcome=correct)])
    assert value.first_result == unclear
    assert value.first_valid_result == wrong


def test_new_round_resolution_wins_but_an_untouched_round_does_not_hide_history():
    old = item(review_requested=True, review_updated_at=datetime(2026, 12, 12, 0, 0, 1, tzinfo=timezone.utc),
        first_valid_result=result("not_matched", 1), latest_valid_result=result("not_matched", 1))
    new = item(latest_valid_result=result("matched", 3), first_valid_result=result("matched", 3),
        review_updated_at=datetime(2026, 12, 12, 0, 0, 3, tzinfo=timezone.utc))
    merged = merge_items([{"itemId": "step5:cà", "step": 5, "kind": "word_reading", "target": "cà"}],
        [SimpleNamespace(items=[old]), SimpleNamespace(items=[new]), SimpleNamespace(items=[item()])])[0]
    assert not merged.review_requested
    assert merged.first_valid_result["outcome"] == "not_matched"
    assert merged.previous_round_result["outcome"] == "not_matched"
    assert merged.latest_valid_result["outcome"] == "matched"


def test_a_passive_review_finishes_only_after_its_required_action():
    value = item(step=2, kind="blending_example")
    history = [action("review_requested", 1), action("viewed", 2), action("listened", 3, payload={"automatic": True})]
    apply_learning_history([value], history)
    assert value.review_requested
    apply_learning_history([value], history + [action("listened", 4)])
    assert not value.review_requested
