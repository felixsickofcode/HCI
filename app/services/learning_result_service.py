"""Persist learning evidence; neither an XP service nor a summary generator."""

from collections.abc import Callable
from datetime import timedelta
from typing import Any

from sqlalchemy.exc import IntegrityError

from app.core.exceptions import ConflictError, InvalidRequestError, NotFoundError
from app.models.learning_result import LearningItemAction, LearningItemResult, LearningSession, utcnow
from app.repositories.learning_result_repository import LearningResultRepository
from app.schemas.learning_result import LearningActionCreate, LearningItemRead, LearningSessionCreate, LearningSessionRead, LearningSupport, LearningChapterRead, LearningLessonSummary
from app.services.learning_progress import progress, merge_items
from app.services.learning_history import apply_learning_history, recent_learning_round


RETRYABLE_SPEECH_ERRORS = {
    "SpeechRateLimitError", "SpeechProviderError", "SpeechUnavailableError", "SpeechTimeoutError",
    "recognition_interrupted", "provider_timeout",
}
SUPPORT_ACTIONS = {"review_requested", "word_explained", "word_selected", "passage_listened", "source_reviewed", "review_feedback"}


def flatten_catalog(catalog: dict[str, Any]) -> list[dict[str, Any]]:
    """Freeze canonical targets with a content version, independent of UI indices."""
    if catalog.get("kind") == "reading":
        return [
            *({"itemId": item["id"], "step": 5, "kind": "sentence_reading", "target": item["text"]} for item in catalog["sentences"]),
            *({"itemId": item["id"], "step": 4, "kind": "reading_question", "target": item["answer"], "options": item["options"]} for item in catalog["questions"]),
        ]
    items: list[dict[str, Any]] = []
    for item in catalog["step1"]["sounds"]:
        items.append({"itemId": item["id"], "step": 1, "kind": "sound", "target": item["symbol"]})
    for item in catalog["step1"]["tones"]:
        items.append({"itemId": item["id"], "step": 1, "kind": "tone", "target": item["example"]})
    for step, kind, key in [(2, "blending_example", "result"), (3, "blend_answer", "word"), (4, "choice_answer", "answer"), (5, "word_reading", "word")]:
        for item in catalog[f"step{step}"]["items"]:
            frozen = {"itemId": item["id"], "step": step, "kind": kind, "target": item[key]}
            if step == 3:
                frozen["expected"] = {name: item[name] for name in ("consonant", "vowel", "tone")}
            if step == 4:
                frozen["options"] = item["options"]
            items.append(frozen)
    if not items or len({item["itemId"] for item in items}) != len(items):
        raise InvalidRequestError("Danh mục bài học chưa có mã mục hợp lệ.")
    return items


class LearningResultService:
    def __init__(self, repository: LearningResultRepository, catalog_loader: Callable[[str], dict[str, Any]] | None = None):
        self.repository = repository
        self.catalog_loader = catalog_loader

    def _catalog(self, lesson_id: str) -> dict[str, Any]:
        if self.catalog_loader is not None:
            return self.catalog_loader(lesson_id)
        if lesson_id.startswith("reading:"):
            from app.services.reading_lesson_service import reading_catalog

            return reading_catalog(lesson_id)
        from app.services.word_reading_service import get_lesson_catalog

        return get_lesson_catalog(lesson_id)

    def require_session(self, user_id: int, session_id: str, *, lock: bool = False) -> LearningSession:
        session = self.repository.get_session(str(session_id), lock=lock)
        if session is None or session.user_id != user_id:
            raise NotFoundError("Không tìm thấy lượt học của bạn.")
        return session

    def _require_item(self, session: LearningSession, item_id: str) -> LearningItemResult:
        item = self.repository.get_item(session.id, item_id)
        if item is None:
            raise InvalidRequestError("Mục này không thuộc lượt học đang mở.")
        return item

    @staticmethod
    def _item_definition(session: LearningSession, item_id: str) -> dict[str, Any]:
        return next(item for item in session.catalog_snapshot["items"] if item["itemId"] == item_id)

    def _read(self, session: LearningSession) -> LearningSessionRead:
        items = [LearningItemRead.model_validate(item, from_attributes=True) for item in self.repository.list_items(session.id)]
        actions = self.repository.list_actions(session.id)
        words: dict[str, dict[str, Any]] = {}
        support = LearningSupport()
        for action in actions:
            if action.action_type in {"word_explained", "word_selected"}:
                word = action.payload["word"]
                entry = words.setdefault(word, {"word": word, "explainCount": 0, "selected": False})
                if action.action_type == "word_explained":
                    entry["explainCount"] += 1
                    support.explain_count += 1
                else:
                    entry["selected"] = action.payload.get("selected", True)
                    entry["selectedAt"] = action.created_at.isoformat()
            elif action.action_type == "passage_listened":
                support.passage_listen_count += 1
            elif action.action_type == "source_reviewed":
                support.source_review_count += 1
                support.source_reviews.append({"itemId": action.payload.get("sourceItemId", action.item_id),
                                               "recordedAt": action.created_at.isoformat()})
            elif action.action_type == "review_feedback":
                support.review_feedback.append({"helpful": action.payload["helpful"], "recordedAt": action.created_at.isoformat()})
        apply_learning_history(items, actions)
        support.words = list(words.values())
        return LearningSessionRead(
            session_id=session.id, lesson_id=session.lesson_id, chapter_id=session.chapter_id,
            content_version=session.content_version, status=session.status,
            current_step=session.current_step, current_item_id=session.current_item_id,
            started_at=session.started_at, updated_at=session.updated_at, finished_at=session.finished_at,
            items=items, progress=progress(items), review_item_ids=session.catalog_snapshot.get("reviewItemIds"), support=support,
        )

    def chapter_summary(self, user_id: int, chapter_id: str) -> LearningChapterRead:
        from app.services.word_reading_service import get_chapter_catalogs

        catalogs = get_chapter_catalogs(chapter_id)
        sessions = [self._read(session) for session in self.repository.chapter_sessions(user_id, chapter_id)]
        lessons = []
        for catalog in catalogs:
            matching = [session for session in sessions if session.lesson_id == catalog["lessonId"] and session.content_version == catalog["contentVersion"]]
            items = merge_items(flatten_catalog(catalog), matching)
            lessons.append(LearningLessonSummary(lesson_id=catalog["lessonId"], content_version=catalog["contentVersion"],
                items=items, progress=progress(items), recent_round=recent_learning_round(matching)))
        done = [lesson.lesson_id for lesson in lessons if lesson.progress.is_complete]
        recent = recent_learning_round([lesson.recent_round for lesson in lessons if lesson.recent_round])
        return LearningChapterRead(chapter_id=chapter_id, is_complete=len(done) == len(lessons),
            completed_lesson_ids=done, lessons=lessons, recent_round=recent)

    def lesson_summary(self, user_id: int, lesson_id: str) -> LearningLessonSummary:
        catalog = self._catalog(lesson_id)
        sessions = [self._read(session) for session in self.repository.lesson_sessions(user_id, lesson_id, catalog["contentVersion"])]
        items = merge_items(flatten_catalog(catalog), sessions)
        support = LearningSupport()
        words: dict[str, dict[str, Any]] = {}
        for session in sessions:
            support.explain_count += session.support.explain_count
            support.passage_listen_count += session.support.passage_listen_count
            support.source_review_count += session.support.source_review_count
            support.source_reviews.extend(session.support.source_reviews)
            support.review_feedback.extend(session.support.review_feedback)
            for word in session.support.words:
                merged = words.setdefault(word["word"], {"word": word["word"], "explainCount": 0, "selected": False})
                merged["explainCount"] += word["explainCount"]
                if word.get("selectedAt") and word["selectedAt"] >= merged.get("selectedAt", ""):
                    merged["selected"] = word["selected"]
                    merged["selectedAt"] = word["selectedAt"]
        support.words = list(words.values())
        return LearningLessonSummary(lesson_id=lesson_id, content_version=catalog["contentVersion"], items=items,
            progress=progress(items), support=support, recent_round=recent_learning_round(sessions))

    def get(self, user_id: int, session_id: str) -> LearningSessionRead:
        return self._read(self.require_session(user_id, session_id))

    def active(self, user_id: int, lesson_id: str, content_version: str | None = None) -> LearningSessionRead | None:
        session = self.repository.latest_active(user_id, lesson_id, content_version)
        return self._read(session) if session else None

    def create(self, user_id: int, payload: LearningSessionCreate) -> LearningSessionRead:
        existing = self.repository.get_session(str(payload.session_id))
        if existing:
            self.require_session(user_id, existing.id)
            if (existing.lesson_id, existing.content_version, existing.catalog_snapshot.get("reviewItemIds")) != (payload.lesson_id, payload.content_version, payload.review_item_ids):
                raise ConflictError("Mã lượt học đã dùng cho nội dung khác.")
            return self._read(existing)
        catalog = self._catalog(payload.lesson_id)
        if catalog["contentVersion"] != payload.content_version:
            raise ConflictError("Nội dung bài đã đổi. Bạn hãy tải lại bài học.")
        items = flatten_catalog(catalog)
        if payload.review_item_ids is not None:
            selected = set(payload.review_item_ids)
            if len(selected) != len(payload.review_item_ids) or not selected.issubset({item["itemId"] for item in items}):
                raise InvalidRequestError("Mục ôn không thuộc bài học này hoặc bị trùng.")
            items = [item for item in items if item["itemId"] in selected]
        session = LearningSession(
            id=str(payload.session_id), user_id=user_id, lesson_id=payload.lesson_id,
            chapter_id=catalog["chapterId"], content_version=payload.content_version,
            catalog_snapshot={"items": items, "catalog": catalog, "reviewItemIds": payload.review_item_ids}, status="in_progress", action_sequence=0,
            current_step=items[0]["step"], current_item_id=items[0]["itemId"],
        )
        self.repository.add(session)
        try:
            self.repository.flush()
            for position, definition in enumerate(items):
                self.repository.add(LearningItemResult(
                    session_id=session.id, item_id=definition["itemId"], step=definition["step"],
                    kind=definition["kind"], target=definition["target"], position=position,
                ))
            self.repository.commit()
        except IntegrityError:
            self.repository.rollback()
            # A retry or second tab can create the same UUID concurrently.
            existing = self.repository.get_session(str(payload.session_id))
            if existing is None:
                raise
            self.require_session(user_id, existing.id)
            if (existing.lesson_id, existing.content_version, existing.catalog_snapshot.get("reviewItemIds")) != (payload.lesson_id, payload.content_version, payload.review_item_ids):
                raise ConflictError("Mã lượt học đã dùng cho nội dung khác.")
            return self._read(existing)
        return self._read(session)

    @staticmethod
    def _ensure_open(session: LearningSession) -> None:
        if session.status != "in_progress":
            raise ConflictError("Lượt học này đã kết thúc. Bạn hãy chọn học lại để tạo lượt mới.")

    def _existing_action(self, session: LearningSession, action_id: str, item_id: str, action_type: str) -> LearningItemAction | None:
        action = self.repository.get_action(str(action_id))
        if action and (action.session_id != session.id or action.item_id != item_id or action.action_type != action_type):
            raise ConflictError("Mã thao tác đã được dùng cho mục khác.")
        return action

    def _new_action(self, session: LearningSession, action_id: str, item_id: str, action_type: str, payload: dict[str, Any], *, status: str = "succeeded") -> LearningItemAction:
        session.action_sequence += 1
        if action_type in {"answer_submitted", "speech_checked", "skipped"}:
            session.finished_at = None
        if action_type not in SUPPORT_ACTIONS:
            session.current_item_id = item_id
        session.updated_at = utcnow()
        action = LearningItemAction(
            id=str(action_id), session_id=session.id, item_id=item_id, action_type=action_type,
            sequence=session.action_sequence, payload=payload, status=status,
            processing_started_at=utcnow() if status == "processing" else None,
            finished_at=utcnow() if status == "succeeded" else None,
        )
        self.repository.add(action)
        try:
            self.repository.flush()
        except IntegrityError as error:
            self.repository.rollback()
            raise ConflictError("Mã thao tác đã được dùng. Bạn hãy tải lại lượt học.") from error
        return action

    @staticmethod
    def _save_outcome(item: LearningItemResult, action: LearningItemAction, result: dict[str, Any]) -> None:
        record = {**result, "actionId": action.id, "recordedAt": utcnow().isoformat()}
        action.result = record
        item.attempt_count += 1
        if item.first_result is None:
            item.first_result = record
        if action.sequence >= item.latest_result_sequence:
            item.latest_result = record
            item.latest_result_sequence = action.sequence
        if result["outcome"] in {"correct", "incorrect", "matched", "not_matched"} and action.sequence >= item.latest_valid_sequence:
            item.latest_valid_result = record
            item.latest_valid_sequence = action.sequence
            if result["outcome"] in {"correct", "matched"}:
                item.review_requested = False
        if item.kind == "reading_question":
            item.status = "completed" if result["outcome"] == "correct" else "in_progress"
        elif item.step == 5 or result["outcome"] == "correct":
            item.status = "completed"
        elif item.status != "completed":
            item.status = "in_progress"
        item.updated_at = utcnow()

    def record_action(self, user_id: int, session_id: str, payload: LearningActionCreate) -> LearningSessionRead:
        session = self.require_session(user_id, session_id, lock=True)
        existing = self._existing_action(session, str(payload.action_id), payload.item_id, payload.action_type)
        if existing:
            if existing.payload != payload.payload:
                raise ConflictError("Mã thao tác đã được dùng với dữ liệu khác.")
            return self._read(session)
        support_action = payload.action_type in SUPPORT_ACTIONS
        if not support_action:
            self._ensure_open(session)
        item = self._require_item(session, payload.item_id)
        definition = self._item_definition(session, item.item_id)
        data = payload.payload
        outcome: dict[str, Any] | None = None
        if payload.action_type == "answer_submitted":
            if item.step == 3:
                if set(data) != {"consonant", "vowel", "tone"} or not all(data[key] is None or isinstance(data[key], str) for key in data):
                    raise InvalidRequestError("Đáp án ghép âm chưa hợp lệ.")
                correct = data == definition["expected"]
                outcome = {"outcome": "correct" if correct else "incorrect", "answer": data}
            elif item.step == 4:
                if set(data) != {"choice"} or data.get("choice") not in definition["options"]:
                    raise InvalidRequestError("Lựa chọn không thuộc câu hỏi này.")
                outcome = {"outcome": "correct" if data["choice"] == item.target else "incorrect", "answer": data}
            else:
                raise InvalidRequestError("Mục này không nhận đáp án chọn hoặc ghép âm.")
        elif payload.action_type == "skipped" and item.step != 5 and item.kind != "reading_question":
            raise InvalidRequestError("Chỉ có thể bỏ qua mục đọc từ ở bước 5.")
        elif payload.action_type == "listened" and (set(data) - {"automatic"} or not isinstance(data.get("automatic", False), bool)):
            raise InvalidRequestError("Dữ liệu nghe mẫu chưa hợp lệ.")
        elif payload.action_type == "technical_error" and (set(data) != {"code"} or not isinstance(data.get("code"), str) or len(data["code"]) > 80):
            raise InvalidRequestError("Mã lỗi kỹ thuật chưa hợp lệ.")
        elif payload.action_type == "review_requested" and (set(data) - {"requested"} or not isinstance(data.get("requested", True), bool)):
            raise InvalidRequestError("Lựa chọn luyện lại chưa hợp lệ.")
        elif payload.action_type in {"viewed", "skipped", "checkpoint"} and data:
            raise InvalidRequestError("Thao tác này không nhận dữ liệu bổ sung.")
        elif payload.action_type in {"word_explained", "word_selected"}:
            word = data.get("word")
            catalog = session.catalog_snapshot["catalog"]
            if catalog.get("kind") != "reading" or set(data) - {"word", "selected"} or not isinstance(word, str) or not 1 <= len(word.strip()) <= 180 or not isinstance(data.get("selected", True), bool):
                raise InvalidRequestError("Từ cần ôn chưa hợp lệ.")
            text = " ".join(sentence["text"] for sentence in catalog["sentences"])
            if " ".join(word.casefold().split()) not in " ".join(text.casefold().split()):
                raise InvalidRequestError("Từ này không thuộc bài đọc.")
        elif payload.action_type == "source_reviewed":
            if set(data) - {"sourceItemId"} or (data.get("sourceItemId") is not None and (not isinstance(data["sourceItemId"], str) or data["sourceItemId"] not in {item["itemId"] for item in flatten_catalog(session.catalog_snapshot["catalog"])})):
                raise InvalidRequestError("Đoạn nguồn không thuộc bài đang luyện.")
        elif payload.action_type == "passage_listened" and data:
            raise InvalidRequestError("Thao tác hỗ trợ này không nhận dữ liệu bổ sung.")
        elif payload.action_type == "review_feedback" and (set(data) != {"helpful"} or not isinstance(data.get("helpful"), bool)):
            raise InvalidRequestError("Phản hồi ôn tập chưa hợp lệ.")
        if session.finished_at is not None and not support_action:
            session.finished_at = None
        action = self._new_action(session, str(payload.action_id), item.item_id, payload.action_type, data)
        if not support_action:
            session.current_step = item.step
        item.updated_at = utcnow()
        if outcome:
            self._save_outcome(item, action, outcome)
        elif payload.action_type == "listened":
            if data.get("automatic", False):
                item.automatic_listen_count += 1
            else:
                item.listen_count += 1
            if item.status == "not_started":
                item.status = "viewed"
        elif payload.action_type == "viewed" and item.status == "not_started":
            item.status = "viewed"
        elif payload.action_type == "skipped":
            pending = self.repository.pending_speech(session.id, item.item_id)
            if pending:
                # The child can leave while recognition runs. A late provider response
                # must not undo that choice or keep completion waiting for a worker.
                pending.status = "cancelled"
                pending.result = {"errorCode": "recognition_cancelled"}
                pending.finished_at = utcnow()
            item.status = "skipped"
            item.skip_count += 1
        elif payload.action_type == "review_requested":
            item.review_requested = data.get("requested", True)
        elif payload.action_type == "technical_error":
            item.technical_error_count += 1
            item.last_error = {"code": data["code"], "recordedAt": utcnow().isoformat()}
        self.repository.commit()
        return self._read(session)

    def reserve_speech(self, user_id: int, session_id: str, action_id: str, item_id: str) -> tuple[LearningItemAction, dict[str, Any] | None]:
        """Reserve before calling Groq; repeats never trigger another provider call."""
        session = self.require_session(user_id, session_id, lock=True)
        existing = self._existing_action(session, action_id, item_id, "speech_checked")
        if existing:
            if existing.status == "processing":
                created = existing.processing_started_at or existing.created_at
                if created.tzinfo is None:
                    created = created.replace(tzinfo=utcnow().tzinfo)
                if utcnow() - created >= timedelta(minutes=2):
                    self.fail_speech(user_id, session_id, action_id, "recognition_interrupted")
                    return self.reserve_speech(user_id, session_id, action_id, item_id)
                raise ConflictError("Bản thu này đang được nhận dạng. Bạn hãy đợi một chút.")
            if existing.status == "technical_error" and (existing.result or {}).get("errorCode") in RETRYABLE_SPEECH_ERRORS:
                self._ensure_open(session)
                item = self._require_item(session, item_id)
                if item.status == "skipped":
                    raise ConflictError("Bạn đã bỏ qua từ này. Hãy chọn đọc lại để tạo bản thu mới.")
                if self.repository.pending_speech(session.id, item_id):
                    raise ConflictError("Từ này đã có bản thu mới đang được nhận dạng. Bạn hãy đợi kết quả.")
                existing.status = "processing"
                existing.result = None
                existing.processing_started_at = utcnow()
                existing.finished_at = None
                session.updated_at = utcnow()
                self.repository.commit()
                return existing, None
            return existing, existing.result
        self._ensure_open(session)
        item = self._require_item(session, item_id)
        if item.step != 5:
            raise InvalidRequestError("Chỉ nhận dạng các từ ở bước 5.")
        pending = self.repository.pending_speech(session.id, item.item_id)
        if pending:
            # Recover from a worker that died without finishing; do not count it as a child's failure.
            created = pending.processing_started_at or pending.created_at
            if created.tzinfo is None:
                created = created.replace(tzinfo=utcnow().tzinfo)
            if utcnow() - created < timedelta(minutes=2):
                raise ConflictError("Từ này đang được nhận dạng. Bạn hãy đợi kết quả trước khi thu lại.")
            pending.status = "technical_error"
            pending.result = {"errorCode": "recognition_interrupted"}
            pending.finished_at = utcnow()
            item.technical_error_count += 1
            item.last_error = {"code": "recognition_interrupted", "recordedAt": utcnow().isoformat()}
        action = self._new_action(session, action_id, item_id, "speech_checked", {}, status="processing")
        session.current_step = 5
        self.repository.commit()
        return action, None

    def finish_speech(self, user_id: int, session_id: str, action_id: str, result: dict[str, Any]) -> LearningSessionRead:
        session = self.require_session(user_id, session_id, lock=True)
        action = self.repository.get_action(str(action_id))
        if action is None or action.session_id != session.id or action.action_type != "speech_checked":
            raise NotFoundError("Không tìm thấy lượt nhận dạng này.")
        if action.status in {"cancelled", "technical_error"}:
            raise ConflictError("Bản thu đã được hủy hoặc bị gián đoạn. Bạn hãy ghi lại nếu muốn thử tiếp.")
        if action.status != "processing":
            return self._read(session)
        if result.get("outcome") not in {"matched", "not_matched", "unclear"}:
            raise InvalidRequestError("Kết quả nhận dạng chưa hợp lệ.")
        item = self._require_item(session, action.item_id)
        # Audio is never stored. Keep only a bounded transcript and recognition metadata.
        sanitized = {key: result[key] for key in ("outcome", "transcript", "provider", "model", "reason") if key in result}
        if not all(isinstance(value, str) and len(value) <= 500 for value in sanitized.values()):
            raise InvalidRequestError("Dữ liệu nhận dạng quá dài.")
        self._save_outcome(item, action, sanitized)
        action.status = "succeeded"
        action.finished_at = utcnow()
        session.updated_at = utcnow()
        self.repository.commit()
        return self._read(session)

    def fail_speech(self, user_id: int, session_id: str, action_id: str, error_code: str) -> LearningSessionRead:
        session = self.require_session(user_id, session_id, lock=True)
        action = self.repository.get_action(str(action_id))
        if action is None or action.session_id != session.id or action.action_type != "speech_checked":
            raise NotFoundError("Không tìm thấy lượt nhận dạng này.")
        if action.status == "processing":
            action.status = "technical_error"
            action.result = {"errorCode": error_code[:80]}
            action.finished_at = utcnow()
            item = self._require_item(session, action.item_id)
            item.technical_error_count += 1
            item.last_error = {"code": error_code[:80], "recordedAt": utcnow().isoformat()}
            item.updated_at = utcnow()
            session.updated_at = item.updated_at
            self.repository.commit()
        return self._read(session)

    def complete(self, user_id: int, session_id: str) -> LearningSessionRead:
        session = self.require_session(user_id, session_id, lock=True)
        if session.status == "completed" or session.finished_at is not None:
            return self._read(session)
        items = self.repository.list_items(session.id)
        words = [item for item in items if item.step == 5]
        if session.catalog_snapshot["catalog"].get("kind") == "reading":
            questions = [item for item in items if item.kind == "reading_question"]
            if any(item.status != "skipped" and item.latest_result is None for item in questions):
                raise ConflictError("Bạn hãy trả lời hoặc chọn bỏ qua các câu hỏi còn lại.")
        if (not words and not session.catalog_snapshot.get("reviewItemIds")) or any(item.status not in {"completed", "skipped"} for item in words):
            raise ConflictError("Bạn hãy đọc hoặc chọn bỏ qua các từ còn lại trước khi kết thúc bài.")
        if any(self.repository.pending_speech(session.id, item.item_id) for item in words):
            raise ConflictError("Bạn hãy đợi nhận dạng xong trước khi kết thúc bài.")
        session.status = "completed" if progress([LearningItemRead.model_validate(item, from_attributes=True) for item in items]).is_complete else "in_progress"
        session.finished_at = utcnow()
        session.updated_at = session.finished_at
        self.repository.commit()
        return self._read(session)
