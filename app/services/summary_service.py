from collections import OrderedDict
import hashlib
import json
from threading import Lock
from time import monotonic

from fastapi.concurrency import run_in_threadpool
from typing import Protocol

from app.core.config import Settings
from app.core.exceptions import (
    InvalidRequestError,
    LLMUnavailableError,
    PayloadTooLargeError,
    SummaryUnavailableError,
)
from app.schemas.summary import SegmentIn, SummarizeRequest, SummarizeResponse, SummaryItem, SummaryVariant
from app.services.extractive_summary import extractive_summarize_variants


def utf16_len(text: str) -> int:
    return len(text.encode("utf-16-le", errors="surrogatepass")) // 2


def content_hash(segments: list[SegmentIn]) -> str:
    payload = json.dumps(
        [[s.id, s.text] for s in segments], ensure_ascii=False, separators=(",", ":")
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


class SummaryProvider(Protocol):
    def summarize(self, segments: list[SegmentIn]) -> list[SummaryItem]: ...


def validate_sources(items: list[SummaryItem], valid_ids: set[str]) -> list[SummaryItem]:
    result: list[SummaryItem] = []
    for item in items:
        ids = [s for s in dict.fromkeys(item.sources) if s in valid_ids]
        text = item.text.strip()
        if not text or not ids:
            continue
        result.append(SummaryItem(id=f"summary-{len(result) + 1}", text=text, sources=ids))
    return result


_LLM_CACHE_TTL_SECONDS = 900
_LLM_CACHE_MAX_ITEMS = 64
_LLM_SUMMARY_LOCK = Lock()
_LLM_SUMMARY_CACHE: OrderedDict[tuple[str, str], tuple[float, list[SummaryItem]]] = OrderedDict()


class SummaryService:
    def __init__(self, cfg: Settings, llm_provider: SummaryProvider | None = None):
        self._cfg = cfg
        self._llm_provider = llm_provider

    async def summarize(self, data: SummarizeRequest) -> SummarizeResponse:
        self._validate(data)
        method = data.method
        variants: list[SummaryVariant] = []

        if method == "llm":
            items = await self._summarize_llm(data.segments)
        else:
            segments = [(s.id, s.text) for s in data.segments]
            extracted_variants = await run_in_threadpool(extractive_summarize_variants, segments)
            for length, extracted in extracted_variants.items():
                normalized = validate_sources(
                    [SummaryItem(id="", text=e.text, sources=[e.segment_id]) for e in extracted],
                    {s.id for s in data.segments},
                )
                variants.append(SummaryVariant(length=length, items=normalized))
            items = next(v.items for v in variants if v.length == data.length)

        items = validate_sources(items, {s.id for s in data.segments})
        if not items:
            raise SummaryUnavailableError("Văn bản không đủ nội dung để rút ý chính")
        return SummarizeResponse(
            document_id=data.document_id,
            content_version=content_hash(data.segments),
            method=method,
            items=items,
            variants=variants,
        )

    def _validate(self, data: SummarizeRequest) -> int:
        ids = [s.id for s in data.segments]
        if len(set(ids)) != len(ids):
            raise InvalidRequestError("Mã đoạn bị trùng")
        try:
            for s in data.segments:
                s.text.encode("utf-8")
        except UnicodeEncodeError:
            raise InvalidRequestError("Văn bản chứa ký tự không hợp lệ")
        total = sum(utf16_len(s.text) for s in data.segments)
        if len(ids) > self._cfg.SUMMARY_MAX_SEGMENTS or total > self._cfg.SUMMARY_MAX_CHARS:
            raise PayloadTooLargeError("Bài quá dài để tóm tắt")
        if total < self._cfg.SUMMARY_MIN_CHARS:
            raise SummaryUnavailableError("Bài quá ngắn để rút ý chính")
        return total

    async def _summarize_llm(self, segments: list[SegmentIn]) -> list[SummaryItem]:
        if self._llm_provider is None:
            raise LLMUnavailableError("Tóm tắt bằng AI chưa được cấu hình trên máy chủ")

        use_cache = bool(getattr(self._llm_provider, "api_key", None))
        cache_key = (str(getattr(self._llm_provider, "model", "")), content_hash(segments))
        if use_cache:
            now = monotonic()
            with _LLM_SUMMARY_LOCK:
                entry = _LLM_SUMMARY_CACHE.get(cache_key)
                if entry and now - entry[0] < _LLM_CACHE_TTL_SECONDS:
                    _LLM_SUMMARY_CACHE.move_to_end(cache_key)
                    return [item.model_copy(deep=True) for item in entry[1]]
                _LLM_SUMMARY_CACHE.pop(cache_key, None)

        chunk_max_chars = 3500
        total_chars = sum(utf16_len(s.text) for s in segments)
        if total_chars <= chunk_max_chars:
            result_items = await run_in_threadpool(self._llm_provider.summarize, segments)
        else:
            chunks: list[list[SegmentIn]] = []
            current_chunk: list[SegmentIn] = []
            current_chars = 0
            for seg in segments:
                seg_len = utf16_len(seg.text)
                if current_chunk and current_chars + seg_len > chunk_max_chars:
                    chunks.append(current_chunk)
                    current_chunk = [seg]
                    current_chars = seg_len
                else:
                    current_chunk.append(seg)
                    current_chars += seg_len
            if current_chunk:
                chunks.append(current_chunk)

            merged_items: list[SummaryItem] = []
            for chunk in chunks:
                chunk_items = await run_in_threadpool(self._llm_provider.summarize, chunk)
                merged_items.extend(chunk_items)
            result_items = merged_items

        if use_cache and result_items:
            with _LLM_SUMMARY_LOCK:
                _LLM_SUMMARY_CACHE[cache_key] = (
                    monotonic(),
                    [item.model_copy(deep=True) for item in result_items],
                )
                _LLM_SUMMARY_CACHE.move_to_end(cache_key)
                while len(_LLM_SUMMARY_CACHE) > _LLM_CACHE_MAX_ITEMS:
                    _LLM_SUMMARY_CACHE.popitem(last=False)

        return result_items
