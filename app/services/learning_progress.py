"""Evidence-based completion and deterministic merging, independent of rewards."""
from copy import deepcopy
from typing import Any

from app.schemas.learning_result import LearningItemRead, LearningProgress


def item_is_done(item: LearningItemRead) -> bool:
    if item.step == 1:
        return item.status in {"viewed", "completed"} or item.listen_count > 0
    if item.step == 2:
        return item.listen_count > 0
    return item.latest_valid_result is not None


def progress(items: list[LearningItemRead]) -> LearningProgress:
    missing = [item.item_id for item in items if not item_is_done(item)]
    return LearningProgress(total=len(items), completed=len(items) - len(missing), remaining=len(missing),
                            is_complete=bool(items) and not missing, missing_item_ids=missing)


def merge_items(definitions: list[dict[str, Any]], sessions: list[Any]) -> list[LearningItemRead]:
    merged = []
    for definition in definitions:
        candidates = [item for session in sessions for item in session.items if item.item_id == definition["itemId"]]
        if not candidates:
            from app.models.learning_result import utcnow

            merged.append(LearningItemRead(item_id=definition["itemId"], step=definition["step"], kind=definition["kind"],
                target=definition["target"], status="not_started", attempt_count=0, listen_count=0, automatic_listen_count=0,
                skip_count=0, technical_error_count=0, review_requested=False, first_result=None, latest_result=None,
                latest_valid_result=None, last_error=None, updated_at=utcnow()))
            continue
        result = candidates[-1].model_copy(deep=True)
        for field in ("attempt_count", "listen_count", "automatic_listen_count", "skip_count", "technical_error_count"):
            setattr(result, field, sum(getattr(item, field) for item in candidates))
        for field in ("first_result", "latest_result", "latest_valid_result"):
            records = [deepcopy(getattr(item, field)) for item in candidates if getattr(item, field)]
            records.sort(key=lambda value: value.get("recordedAt", ""))
            setattr(result, field, (records[0] if field == "first_result" else records[-1]) if records else None)
        first_valid = [item.first_valid_result for item in candidates if item.first_valid_result]
        result.first_valid_result = min(first_valid, key=lambda record: record["recordedAt"]) if first_valid else None
        previous_rounds = sorted([item.latest_valid_result for item in candidates if item.latest_valid_result],
                                 key=lambda record: record["recordedAt"])
        result.previous_round_result = deepcopy(previous_rounds[-2]) if len(previous_rounds) > 1 else None
        errors = [item.last_error for item in candidates if item.last_error]
        result.last_error = deepcopy(max(errors, key=lambda error: error["recordedAt"])) if errors else None
        meaningful = [item for item in candidates if item.review_requested or item.skip_count or item.listen_count
                      or item.latest_result or item.status != "not_started"]
        latest = max(meaningful or candidates, key=lambda item: item.updated_at)
        reviews = [item for item in candidates if item.review_updated_at is not None]
        review = max(reviews, key=lambda item: item.review_updated_at) if reviews else latest
        result.review_requested = review.review_requested
        result.review_updated_at = review.review_updated_at
        result.status = "completed" if item_is_done(result) else latest.status
        # A fresh untouched session must not erase viewed passive items.
        if result.step == 1 and any(item_is_done(item) for item in candidates):
            result.status = "completed"
        merged.append(result)
    return merged
