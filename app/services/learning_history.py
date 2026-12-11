"""Project review intent and valid attempts without treating support as a deficit."""
from copy import deepcopy
from datetime import datetime, timezone
from typing import Any

from app.schemas.learning_result import LearningItemRead, LearningSessionRead


VALID_OUTCOMES = {"correct", "incorrect", "matched", "not_matched"}
POSITIVE_OUTCOMES = {"correct", "matched"}


def _time(value: datetime | str) -> datetime:
    parsed = datetime.fromisoformat(value) if isinstance(value, str) else value
    return parsed.replace(tzinfo=timezone.utc) if parsed.tzinfo is None else parsed


def apply_learning_history(items: list[LearningItemRead], actions: list[Any]) -> None:
    for item in items:
        relevant = [action for action in actions if action.item_id == item.item_id]
        valid = [action.result for action in relevant if action.status == "succeeded"
                 and action.result and action.result.get("outcome") in VALID_OUTCOMES]
        if valid:
            item.first_valid_result = deepcopy(min(valid, key=lambda result: _time(result["recordedAt"])))
        elif item.first_result and item.first_result.get("outcome") in VALID_OUTCOMES:
            item.first_valid_result = deepcopy(item.first_result)

        changes = []
        for action in relevant:
            if action.action_type == "review_requested":
                changes.append((_time(action.created_at), action.sequence, action.payload.get("requested", True)))
            elif (action.action_type == "viewed" and item.step == 1) or (
                action.action_type == "listened" and item.step <= 2 and not action.payload.get("automatic", False)
            ):
                changes.append((_time(action.created_at), action.sequence, False))
        result = item.latest_valid_result
        if result and result.get("outcome") in POSITIVE_OUTCOMES:
            changes.append((_time(result["recordedAt"]), 0, False))
        if changes:
            updated_at, _, requested = max(changes, key=lambda change: (change[0], change[1]))
            item.review_requested = requested
            item.review_updated_at = updated_at
        elif relevant:
            # Old source-review actions used to set this column to true. Looking
            # at evidence is support, not a permanent request to practise again.
            item.review_requested = False
            item.review_updated_at = None


def recent_learning_round(sessions: list[LearningSessionRead]) -> LearningSessionRead | None:
    meaningful = [session for session in sessions if any(
        item.latest_result or item.listen_count or item.skip_count
        or item.status in {"viewed", "completed"} for item in session.items
    )]
    return max(meaningful, key=lambda session: (session.started_at, session.session_id)) if meaningful else None
