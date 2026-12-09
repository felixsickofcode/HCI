# Kế hoạch: Tóm tắt LLM theo Embedding → Semantic Chunking → Ranking → 1 call LLM

> Nâng cấp đường `method = "llm"` của FR-08 (tóm tắt). Trạng thái: **bản thiết kế chờ duyệt** — chưa code.
> Người duyệt: Hồng Quyên + Minh (chủ FR-08: `app/services/summary_service.py`, `llm_provider.py`, endpoint `/assist/summarize`).
> Bản trước (map-reduce) bị thay bởi thiết kế này: xem mục 2 lý do.

---

## 1. Vấn đề của đường llm hiện tại

`SummaryService._summarize_llm` nhét toàn bộ segments (tối đa 500 đoạn / 50.000 ký tự) vào **một lời gọi Groq duy nhất**, bắt model tự gom ý:

- Chất lượng giảm dần theo độ dài: nội dung phụ lấn át, ý trộn chủ đề.
- Prompt càng dài càng khó ép JSON schema; hỏng 1 lần hỏng cả request.
- Độ trễ và chi phí tăng tuyến tính theo văn bản; không scale khi nâng `SUMMARY_MAX_CHARS`.

## 2. Các flow tóm tắt đang được dùng hiện nay và lựa chọn

| Flow | Số call LLM | Độ trễ | Phù hợp | Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| **Stuff** (nhét tất cả) | 1 | tăng theo tài liệu | tài liệu ngắn vừa cửa sổ ngữ cảnh | là cách hiện tại của dự án |
| **Map-reduce** (tóm tắt từng chunk rồi hợp) | N+1 | cao (song song vẫn nhiều đợt) | tài liệu rất dài vượt ngữ cảnh | bản thiết kế trước; bị loại vì N call dễ chạm rate limit + trễ 10–15s |
| **Refine** (tóm tắt rồi tinh chỉnh tuần tự) | N | cao nhất (tuần tự) | cần mạch lạc cao | chậm nhất, loại |
| **RAPTOR / GraphRAG** (cây tóm tắt đệ quy) | rất nhiều | rất cao | corpus truy vấn lặp nhiều lần | quá nặng cho tóm tắt từng click, loại |
| **Hybrid: chọn nội dung quan trọng (rank) rồi stuff** | 1 | **thấp, hằng số** | tóm tắt nhanh một tài liệu | **chọn flow này** |

Flow được chọn (thường gọi là *extractive prefilter + abstractive*): **embed → chunking ngữ nghĩa → ranking chọn phần quan trọng → gửi đúng 1 call LLM**. LLM chỉ thấy nội dung đã được sàng lọc nên prompt luôn gọn, chất lượng ổn, chi phí và độ trễ gần như hằng số bất kể văn bản dài bao nhiêu.

## 3. Kiến trúc

```
POST /assist/summarize (method="llm")
        │
        ▼
SummaryService.summarize → _validate (giữ nguyên: trùng id, utf-16, max 500 đoạn / 50k chars, min 300)
        │
        ▼
(1) EMBED   — EmbeddingProvider.embed(text từng segment) [local, nhanh]
        │
        ▼
(2) CHUNK   — semantic_chunker: gom segment liền kề theo cosine,
│             cắt tại "khoảng trống ngữ nghĩa"; min/max chars (chỉ là gói chứa, không tốn call)
        ▼
(3) RANK    — score(chunk) = centrality × hệ số vị trí:
│             centrality = cosine(emb_chunk, centroid toàn bài)
│             vị trí: chunk đầu/cuối ×1.15 (mở đầu + kết luận thường chứa ý chính)
        ▼
(4) SELECT  — lấy chunk theo thứ tự điểm số giảm dần cho tới khi chạm
│             ngân sách ký tự của `length` (short/medium/long), rồi sắp lại theo thứ tự đọc
        ▼
(5) LLM     — ĐÚNG 1 call GroqProvider.summarize_selected:
│             system prompt hiện tại + validSources = union id các segment của chunk được chọn;
│             item_budget theo length chỉ là gợi ý số ý
        ▼
(6) validate_sources (có sẵn) → SummarizeResponse (thêm coverage)
```

Trích nguồn không đổi: mỗi ý vẫn mang `sources` là id đoạn gốc, lọc bằng `validate_sources` cuối luồng.

## 4. Embedding (không đổi so với bản trước)

| | **Local: fastembed + `intfloat/multilingual-e5-small`** (mặc định) | **Groq: `nomic-embed-text-v1_5`** |
| :--- | :--- | :--- |
| Endpoint | trong tiến trình backend (ONNX, **không cần torch**) | `POST https://api.groq.com/openai/v1/embeddings` (chuẩn OpenAI) |
| Vector | 384 chiều | 768 chiều |
| Chi phí / rate-limit | 0, không giới hạn | tốn token, cộng thêm call mỗi lần tóm tắt |
| Tiếng Việt | mạnh (dòng e5 multilingual) | tốt hơn kém hơn e5 |

```python
class EmbeddingProvider(Protocol):
    def embed(self, texts: list[str]) -> list[list[float]]: ...
    @property
    def dim(self) -> int: ...
```

- `FastEmbedProvider(model_name)` — import lazy theo tiền lệ `edge_tts` (`app/services/tts_service.py`): thiếu gói → trả `None`, service tự rơi về tầng fallback mục 6, app không chết.
- `GroqEmbeddingProvider(api_key, model, timeout)` — tái dùng `httpx` + map lỗi theo mẫu `GroqProvider`.
- e5 cần tiền tố: mọi text gửi dạng `"passage: " + text`.
- Singleton module-level theo tiền lệ `_llm_assist_service` trong `app/api/deps.py` (model tải 1 lần, không tạo mỗi request).

## 5. Chunking + Ranking + Selection (chi tiết)

```
def semantic_chunks(segments, vectors, *, sim_threshold=0.50,
                   min_chars=200, max_chars=2400, max_chunks=32) -> list[Chunk]:
    # 1) Ghép đoạn < min_chars vào kề trước (trừ đoạn đầu tiên).
    # 2) sims[i] = cosine(v[i], v[i+1]); cắt tại i khi sims[i] < sim_threshold.
    #    Giữ thứ tự đọc (không clustering toàn cục) để sources và mạch văn ổn.
    # 3) Chunk vượt max_chars → chia đôi tại sims thấp nhất bên trong (đệ quy);
    #    Chunk dưới min_chars → gộp vào kề có sims biên cao hơn.
    # 4) Vượt max_chunks → gộp cặp kề có sims biên cao nhất dần xuống đủ hạn mức.
    # (Cap = 32 thoải mái vì chunk KHÔNG tốn call LLM — chỉ là đơn vị xếp hạng.)

def rank_and_select(chunks, embeddings, budget_chars) -> list[Chunk]:
    # centroid = trung bình vector tất cả chunk (đã chuẩn hoá)
    # score = cosine(emb_chunk, centroid) × (1.15 nếu chunk đầu hoặc cuối, ngược lại 1.0)
    # lấy theo score giảm dần cho tới budget_chars, rồi sort lại theo vị trí đọc
    # luôn giữ ít nhất chunk có score cao nhất tuyệt đối (best-effort toàn vẹn nội dung)
```

Ngân sách chọn theo `length` (đề xuất, hiệu chỉnh bằng golden set):

| length | Budget ký tự nạp vào LLM | Gợi ý số ý (item_budget) |
| :--- | :--- | :--- |
| short | ~6.000 | ~5 |
| medium | ~10.000 | ~9 |
| long | ~16.000 | ~14 |

- Với `SUMMARY_MAX_CHARS = 50.000`: long bỏ qua ~2/3 nội dung phụ — đúng chủ ý của tóm tắt.
- Prompt vẫn giữ câu "không đặt số lượng cứng và không tạo ý để đủ số" của bản hiện tại.

## 6. Fallback 2 tầng

1. **Thiếu embedding provider** (chưa cài `fastembed`, chưa có key Groq embed): rank bằng chính engine extractive sẵn có — `extractive_summarize_variants` trong `app/services/extractive_summary.py` đã chọn câu theo TextRank + MMR + cue-phrase và trả kèm `segment_id`. Chọn câu của length tương ứng cho tới khi đủ budget → gửi các câu đó (kèm id nguồn) vào 1 call LLM như thường. Vẫn 1 call, vẫn nhanh, tận dụng code đã test.
2. **`SUMMARY_EMBED_PROVIDER = "none"`**: tắt hẳn luồng mới, về đúng hành vi nhét-all hiện nay — công tắc an toàn khi có sự cố.

## 7. Thay đổi API/schema (tương thích ngược)

```python
class SummarizeResponse(CamelModel):
    ...  # giữ nguyên
    coverage: float | None = None   # method="llm": tỷ lệ ký tự được chọn / tổng, ví dụ 0.21
```

Request **không đổi** → frontend không bắt buộc sửa. (Tùy chọn sau: hiển thị "Tóm tắt dựa trên 21% nội dung quan trọng nhất" trên UI.)

## 8. Cache

Theo tiền lệ cache TTS (`app/services/tts_service.py` — LRU 64 mục / 32 MB):

- Key: `sha256(content_version + length)` (đã có sẵn `content_hash()`).
- Giá trị: `SummarizeResponse` cho method llm.
- Đổi method/length hoặc văn bản đổi → tự miss. Nhiều user đọc cùng bài hit chung cache.

## 9. Config mới (`app/core/config.py` + `.env.example`)

```
SUMMARY_EMBED_PROVIDER: Literal["local", "groq", "none"] = "local"
SUMMARY_EMBED_MODEL: str = "intfloat/multilingual-e5-small"
GROQ_EMBED_MODEL: str = "nomic-embed-text-v1_5"
SUMMARY_CHUNK_MAX_CHARS: int = 2400
SUMMARY_CHUNK_MIN_CHARS: int = 200
SUMMARY_CHUNK_SIM_THRESHOLD: float = 0.50
SUMMARY_MAX_CHUNKS: int = 32
SUMMARY_SELECT_BUDGET_SHORT: int = 6000
SUMMARY_SELECT_BUDGET_MEDIUM: int = 10000
SUMMARY_SELECT_BUDGET_LONG: int = 16000
SUMMARY_POSITION_BOOST: float = 1.15
```

## 10. Kế hoạch test

**Unit (không cần Groq; vector giả bằng numpy):**
- Chunker: đúng thứ tự; mỗi segment thuộc 1 chunk; cắt threshold; chia đôi max_chars; gom min_chars; cap; 1 đoạn duy nhất.
- Rank: centroid đúng chuẩn hoá; chunk đầu/cuối được boost; chọn theo score cắt đúng budget; thứ tự đọc được phục hồi sau select; best-chunk luôn được chọn.
- Coverage: tổng ký tự chọn / tổng, đúng số.
- Fallback tầng 1: provider `None` → dùng extractive selection, vẫn đủ sources; tầng 2: "none" → gọi đúng đường cũ.

**Integration (mock GroqProvider):**
- End-to-end method="llm": đúng 1 lời gọi LLM (đếm mock); validSources = union chunk được chọn; response camelCase + coverage.
- Lỗi 429/401/5xx → mapping lỗi giữ nguyên ngữ nghĩa hiện tại.

**Golden set (3 loại văn bản đúng system prompt hiện tại):** bài học thuật có mục đánh số (sample "Định phí và thẩm định rủi ro" của dự án), truyện/đoạn tường thuật, biên bản cuộc họp. So số ý và độ phủ giữa length; hiệu chỉnh `SUMMARY_CHUNK_SIM_THRESHOLD` + budget theo kết quả.

**Hiệu năng (máy dev CPU):** 500 đoạn / 50k ký tự: embed e5-small < 2s, rank < 50ms, 1 call gpt-oss-120b reasoning low ~3–6s → **tổng < 8s**, trần CI 15s. (Map-reduce bản trước ước 10–15s.)

## 11. Files

| File | Thao tác |
| :--- | :--- |
| `app/services/embedding.py` | **Thêm** — Protocol + FastEmbedProvider (lazy) + GroqEmbeddingProvider |
| `app/services/semantic_chunker.py` | **Thêm** — `semantic_chunks`, `rank_and_select` (hàm thuần, dễ test) |
| `app/services/summary_service.py` | **Sửa** — `_summarize_llm` → orchestrator embed–chunk–rank–select–1-call; cache LRU; fallback |
| `app/services/llm_provider.py` | **Sửa** — thêm `summarize_selected(segments, item_budget)` (giữ `summarize` cũ) |
| `app/core/config.py`, `.env.example` | **Sửa** — mục 9 |
| `app/api/deps.py` | **Sửa** — singleton embedding provider + inject |
| `app/schemas/summary.py` | **Sửa** — field `coverage` optional |
| `requirements.txt` | **Sửa** — thêm `fastembed` |
| `tests/test_semantic_chunker.py`, `tests/test_summary_rank_select.py` | **Thêm** |
| test summary hiện hữu | **Sửa** — theo schema mới |

## 12. Vì sao thay map-reduce bằng rank-and-stuff

| | Map-reduce (bản trước) | Rank-and-stuff (bản này) |
| :--- | :--- | :--- |
| Call Groq mỗi lần tóm tắt | N+1 (tối đa 13) | **1** |
| Độ trễ 50k chars | ~10–15s | **~6–8s** |
| Rủi ro rate limit | cao (nhiều call dồn cục) | thấp |
| Chi phí | ×13 | ×1 |
| Cấu trúc ý theo chủ đề | tốt (mỗi chunk 1 chủ đề) | tốt (chunk ngữ nghĩa + LLM thấy kèm thứ tự) |
| Mất nội dung | không | bỏ nội dung điểm thấp — có `coverage` minh bạch, hiệu chỉnh bằng budget |

Cả hai đều xử lý được mục 1; rank-and-stuff thắng ở "infer nhanh, cơ bản" đúng yêu cầu. Map-reduce chỉ trở lại khi nào nâng giới hạn độ dài vượt ngưỡng 1 prompt (không nằm trong đợt này).

## 13. Triển khai & phân công

- Nhánh: `feature/summary-rank-select` tách từ `main` (fr-08 của Minh đã merge sạch, không đụng nhánh ai).
- Thứ tự (mỗi bước test xanh):
  1. `embedding.py` + config + singleton `deps.py`.
  2. `semantic_chunker.py` + toàn bộ unit test chunker/rank/select.
  3. `summarize_selected` trong GroqProvider + unit test với mock.
  4. Orchestrator trong `SummaryService` (kèm fallback + cache + coverage) + integration test.
  5. Golden set, hiệu chỉnh threshold/budget, benchmark; cập nhật `docs/modules/`.
- Đề nghị **Minh review PR** (chủ FR-08).
