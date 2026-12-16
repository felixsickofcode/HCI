"""Wav2Vec2 ASR provider: greedy CTC decoding, chạy cục bộ, không gửi audio đi đâu.

Model chỉ tải một lần khi nhận yêu cầu đầu tiên (lazy), suy luận chạy ở thread
riêng để không chặn event loop. Frontend đã chuyển bản thu thành WAV mono
PCM16 16 kHz trước khi upload, nên provider chỉ đọc định dạng WAV.
"""
import asyncio
from io import BytesIO
from threading import Lock

import soundfile as sf

from app.core.exceptions import SpeechInputError, SpeechUnavailableError
from app.services.groq_asr_provider import AsrTranscript


class Wav2Vec2AsrProvider:
    provider = "wav2vec2"

    def __init__(self, model_id: str, revision: str):
        self.model = model_id
        self.revision = revision
        self._checkpoint: tuple | None = None
        self._load_lock = Lock()

    def _ensure_loaded(self) -> tuple:
        if self._checkpoint is not None:
            return self._checkpoint
        try:
            import torch
            from transformers import AutoModelForCTC, AutoProcessor
        except ImportError as exc:
            raise SpeechUnavailableError() from exc
        with self._load_lock:
            if self._checkpoint is None:
                processor = AutoProcessor.from_pretrained(self.model, revision=self.revision)
                model = AutoModelForCTC.from_pretrained(self.model, revision=self.revision)
                model.eval()
                self._checkpoint = (processor, model)
        return self._checkpoint

    def _transcribe_sync(self, audio: bytes) -> AsrTranscript:
        import torch

        try:
            wav, sample_rate = sf.read(BytesIO(audio), dtype="float32")
        except (sf.LibsndfileError, RuntimeError, ValueError) as exc:
            raise SpeechInputError("Bản ghi âm bị hỏng. Hãy ghi lại từ đang hiển thị.") from exc
        if wav.ndim > 1:
            wav = wav.mean(axis=1)
        if wav.size == 0:
            raise SpeechInputError("Bản ghi âm trống. Hãy bật micro và ghi lại.")
        processor, model = self._ensure_loaded()
        inputs = processor(wav, sampling_rate=sample_rate, return_tensors="pt")
        with torch.inference_mode():
            logits = model(inputs.input_values).logits
        predicted = torch.argmax(logits, dim=-1)
        text = processor.batch_decode(predicted)[0].strip()
        return AsrTranscript(text=text, segments=())

    async def transcribe(self, audio: bytes, content_type: str, filename: str) -> AsrTranscript:
        # Chạy suy luận CPU ở thread riêng: không chặn event loop của FastAPI.
        return await asyncio.to_thread(self._transcribe_sync, audio)
