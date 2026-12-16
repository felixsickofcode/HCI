from collections import OrderedDict, defaultdict, deque
from hashlib import sha256
from threading import Lock
from time import monotonic
from typing import Protocol

from app.core.exceptions import AssistInputError, AssistRateLimitError, AssistTooLargeError
from app.schemas.llm_assist import ExplainRequest, ExplainResponse, Explanation
from app.schemas.reading_questions import ReadingQuestionsRequest, ReadingQuestionsResponse
from app.services.reading_questions_service import validate_questions


class ExplanationProvider(Protocol):
    model: str

    async def explain(self, term: str, context: str) -> Explanation: ...

    async def reading_questions(self, request: ReadingQuestionsRequest) -> dict: ...


class LLMAssistService:
    CACHE_TTL_SECONDS = 900
    CACHE_MAX_ITEMS = 500
    PROMPT_VERSION = "explain-v1"

    def __init__(self, provider: ExplanationProvider, hourly_limit: int = 20):
        self.provider = provider
        self.hourly_limit = hourly_limit
        self._lock = Lock()
        self._cache: OrderedDict[str, tuple[float, Explanation]] = OrderedDict()
        self._usage: dict[int, deque[float]] = defaultdict(deque)

    def _prune_usage(self, user_id: int, now: float) -> deque[float]:
        usage = self._usage.get(user_id)
        if usage is None:
            usage = deque()
            self._usage[user_id] = usage
            return usage
        while usage and now - usage[0] >= 3600:
            usage.popleft()
        if not usage:
            self._usage.pop(user_id, None)
            usage = deque()
            self._usage[user_id] = usage
        return usage

    def _refund_usage(self, user_id: int, timestamp: float) -> None:
        with self._lock:
            usage = self._usage.get(user_id)
            if not usage:
                return
            for item in reversed(usage):
                if item == timestamp:
                    usage.remove(item)
                    break
            if not usage:
                self._usage.pop(user_id, None)

    async def reading_questions(self, request: ReadingQuestionsRequest, user_id: int) -> ReadingQuestionsResponse:
        now = monotonic()
        with self._lock:
            usage = self._prune_usage(user_id, now)
            if len(usage) >= self.hourly_limit:
                raise AssistRateLimitError("Đã hết lượt tạo câu hỏi trong giờ này. Hãy thử lại sau")
            usage.append(now)
        try:
            raw = await self.provider.reading_questions(request)
        except Exception:
            self._refund_usage(user_id, now)
            raise
        return validate_questions(raw, request)

    async def explain_word(self, request: ExplainRequest, user_id: int) -> ExplainResponse:
        context = request.context_text
        selected = request.selected_text
        if len(context.encode("utf-16-le")) // 2 > 4000 or len(selected.encode("utf-16-le")) // 2 > 120:
            raise AssistTooLargeError()
        encoded = context.encode("utf-16-le")
        if request.start >= request.end or request.end * 2 > len(encoded):
            raise AssistInputError()
        try:
            actual = encoded[request.start * 2 : request.end * 2].decode("utf-16-le")
        except UnicodeDecodeError as exc:
            raise AssistInputError() from exc
        if actual != selected or not selected.strip():
            raise AssistInputError()

        now = monotonic()
        digest = sha256(f"{self.PROMPT_VERSION}\0{self.provider.model}\0{user_id}\0{context}\0{request.start}\0{request.end}".encode()).hexdigest()
        with self._lock:
            entry = self._cache.get(digest)
            if entry and now - entry[0] < self.CACHE_TTL_SECONDS:
                self._cache.move_to_end(digest)
                explanation = entry[1]
                cached = True
            else:
                self._cache.pop(digest, None)
                explanation = None
                cached = False
                usage = self._prune_usage(user_id, now)
                if len(usage) >= self.hourly_limit:
                    raise AssistRateLimitError()
                usage.append(now)
        if explanation is None:
            try:
                explanation = await self.provider.explain(selected, context)
            except Exception:
                self._refund_usage(user_id, now)
                raise
            with self._lock:
                self._cache[digest] = (monotonic(), explanation)
                self._cache.move_to_end(digest)
                while len(self._cache) > self.CACHE_MAX_ITEMS:
                    self._cache.popitem(last=False)
        return ExplainResponse(
            document_id=request.document_id,
            content_version=request.content_version,
            segment_id=request.segment_id,
            start=request.start,
            end=request.end,
            term=selected,
            meaning=explanation.meaning,
            example=explanation.example,
            cached=cached,
        )
