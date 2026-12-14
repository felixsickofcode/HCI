"""Independent transcription. Expected answers are never sent to the ASR model."""
from dataclasses import dataclass
from math import isfinite

import httpx

from app.core.exceptions import (
    SpeechInputError,
    SpeechProviderError,
    SpeechRateLimitError,
    SpeechTimeoutError,
    SpeechUnavailableError,
)


@dataclass(frozen=True)
class AsrSegment:
    avg_logprob: float
    no_speech_prob: float


@dataclass(frozen=True)
class AsrTranscript:
    text: str
    segments: tuple[AsrSegment, ...]
    duration: float | None = None


class GroqAsrProvider:
    URL = "https://api.groq.com/openai/v1/audio/transcriptions"
    provider = "groq"

    def __init__(
        self,
        api_key: str | None,
        timeout: float = 20.0,
        model: str = "whisper-large-v3",
        *,
        transport: httpx.AsyncBaseTransport | None = None,
    ):
        self.api_key = api_key
        self.timeout = timeout
        self.model = model
        self.transport = transport

    async def transcribe(self, audio: bytes, content_type: str, filename: str) -> AsrTranscript:
        if not self.api_key:
            raise SpeechUnavailableError()
        try:
            async with httpx.AsyncClient(timeout=self.timeout, transport=self.transport) as client:
                response = await client.post(
                    self.URL,
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    data={
                        "model": self.model,
                        "language": "vi",
                        "temperature": "0",
                        "response_format": "verbose_json",
                        "timestamp_granularities[]": "segment",
                    },
                    files={"file": (filename, audio, content_type)},
                )
        except httpx.TimeoutException as exc:
            raise SpeechTimeoutError() from exc
        except httpx.RequestError as exc:
            raise SpeechUnavailableError() from exc
        if response.status_code == 429:
            raise SpeechRateLimitError()
        if response.status_code in (401, 403) or response.status_code >= 500:
            raise SpeechUnavailableError()
        if response.status_code in (400, 413, 415, 422):
            raise SpeechInputError("Dịch vụ không đọc được bản ghi âm. Hãy ghi lại từ đang hiển thị.")
        if response.status_code >= 400:
            raise SpeechProviderError()
        try:
            data = response.json()
            text = data["text"]
            raw_segments = data.get("segments", [])
            if not isinstance(text, str) or len(text) > 500 or not isinstance(raw_segments, list):
                raise ValueError("Invalid transcription shape")
            segments = []
            missing_metadata = False
            for segment in raw_segments:
                # Missing quality metadata cannot support a confident comparison.
                if "avg_logprob" not in segment or "no_speech_prob" not in segment:
                    missing_metadata = True
                    continue
                logprob = float(segment["avg_logprob"])
                no_speech = float(segment["no_speech_prob"])
                if not isfinite(logprob) or not isfinite(no_speech) or not 0 <= no_speech <= 1:
                    raise ValueError("Invalid quality metadata")
                segments.append(AsrSegment(logprob, no_speech))
            duration = data.get("duration")
            if duration is not None:
                duration = float(duration)
                if not isfinite(duration) or duration < 0:
                    raise ValueError("Invalid audio duration")
            return AsrTranscript(text=text.strip(), segments=() if missing_metadata else tuple(segments), duration=duration)
        except (ValueError, KeyError, TypeError, AttributeError) as exc:
            raise SpeechProviderError() from exc
