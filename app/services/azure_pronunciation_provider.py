"""Opt-in Vietnamese word assessment via Azure's short-audio REST API.

Only a session-owned reference is supplied. Raw audio and subscription keys
are never persisted, and provider errors never become reading outcomes.
"""
import base64
from dataclasses import dataclass
from io import BytesIO
import json
from math import isfinite
import re
from urllib.parse import urlsplit
import wave

import httpx

from app.core.exceptions import (
    SpeechInputError,
    SpeechProviderError,
    SpeechRateLimitError,
    SpeechTimeoutError,
    SpeechUnavailableError,
)


@dataclass(frozen=True)
class PronunciationWord:
    word: str
    accuracy_score: float | None
    error_type: str | None


@dataclass(frozen=True)
class PronunciationAssessment:
    text: str = ""
    words: tuple[PronunciationWord, ...] = ()
    confidence: float | None = None
    accuracy_score: float | None = None
    duration: float | None = None


def _number(value: object, maximum: float | None = None) -> float | None:
    if value is None:
        return None
    if isinstance(value, bool):
        raise ValueError("Invalid numeric metadata")
    number = float(value)
    if not isfinite(number) or number < 0 or maximum is not None and number > maximum:
        raise ValueError("Invalid numeric metadata")
    return number


def _assessment_fields(data: dict) -> dict:
    fields = data.get("PronunciationAssessment", data)
    if not isinstance(fields, dict):
        raise ValueError("Invalid assessment metadata")
    return fields


class AzurePronunciationProvider:
    provider = "azure"
    model = "pronunciation-assessment-vi-VN"

    def __init__(
        self, api_key: str | None, region: str | None, *, endpoint: str | None = None,
        timeout: float = 30.0, transport: httpx.AsyncBaseTransport | None = None,
    ):
        self.api_key = api_key
        self.region = region
        self.endpoint = endpoint
        self.timeout = timeout
        self.transport = transport

    def _url(self) -> str:
        # Limit credential-bearing requests to Azure public Speech hosts.
        if self.endpoint:
            try:
                parsed = urlsplit(self.endpoint.strip())
                if (parsed.scheme != "https" or parsed.username or parsed.password or parsed.port
                        or parsed.query or parsed.fragment or not re.fullmatch(
                            r"[a-z0-9][a-z0-9-]*\.cognitiveservices\.azure\.com", parsed.hostname or ""
                        ) or parsed.path not in ("", "/")):
                    raise ValueError("Invalid Speech endpoint")
                return f"https://{parsed.hostname}/stt/speech/recognition/conversation/cognitiveservices/v1"
            except ValueError as exc:
                raise SpeechUnavailableError() from exc
        region = (self.region or "").strip().lower()
        if not re.fullmatch(r"[a-z][a-z0-9-]{0,62}", region):
            raise SpeechUnavailableError()
        return f"https://{region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1"

    @staticmethod
    def _validate_wav(audio: bytes, content_type: str) -> None:
        try:
            if content_type.split(";", 1)[0] not in ("audio/wav", "audio/x-wav"):
                raise ValueError("PCM WAV required")
            with wave.open(BytesIO(audio), "rb") as recording:
                if (recording.getnchannels() != 1 or recording.getsampwidth() != 2
                        or recording.getframerate() != 16000 or recording.getcomptype() != "NONE"
                        or not 0 < recording.getnframes() <= 15 * 16000):
                    raise ValueError("Unsupported PCM format")
                frames = recording.readframes(recording.getnframes())
                if len(frames) != recording.getnframes() * 2:
                    raise ValueError("Truncated PCM data")
        except (wave.Error, EOFError, ValueError) as exc:
            raise SpeechInputError("Bản thu chưa ở định dạng phù hợp. Bạn hãy tải lại trang rồi thu lại.") from exc

    async def assess(self, audio: bytes, content_type: str, reference: str) -> PronunciationAssessment:
        if not self.api_key or not self.api_key.strip():
            raise SpeechUnavailableError()
        url = self._url()
        self._validate_wav(audio, content_type)
        params = {
            "ReferenceText": reference, "GradingSystem": "HundredMark", "Granularity": "Word",
            "Dimension": "Comprehensive", "EnableMiscue": True,
        }
        assessment_header = base64.b64encode(json.dumps(params, ensure_ascii=False).encode("utf-8")).decode("ascii")
        try:
            async with httpx.AsyncClient(timeout=self.timeout, transport=self.transport) as client:
                response = await client.post(
                    url, params={"language": "vi-VN", "format": "detailed"}, content=audio,
                    headers={
                        "Ocp-Apim-Subscription-Key": self.api_key,
                        "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
                        "Accept": "application/json", "Pronunciation-Assessment": assessment_header,
                    },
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
            raise SpeechInputError("Dịch vụ chưa đọc được bản thu. Bạn hãy thu lại từ đang hiển thị.")
        if response.status_code >= 400:
            raise SpeechProviderError()
        try:
            return self._parse(response.json())
        except (ValueError, TypeError, KeyError, AttributeError, OverflowError) as exc:
            raise SpeechProviderError() from exc

    @staticmethod
    def _parse(data: dict) -> PronunciationAssessment:
        if data["RecognitionStatus"] in ("NoMatch", "InitialSilenceTimeout", "BabbleTimeout"):
            return PronunciationAssessment()
        if data["RecognitionStatus"] != "Success":
            raise ValueError("Recognition failed")
        candidates = data.get("NBest", [])
        if not isinstance(candidates, list):
            raise ValueError("Invalid candidates")
        if not candidates:
            return PronunciationAssessment()
        best = candidates[0]
        text = best.get("Lexical", best.get("Display", ""))
        if not isinstance(text, str) or len(text) > 500:
            raise ValueError("Invalid recognized text")
        raw_words = best.get("Words", [])
        if not isinstance(raw_words, list):
            raise ValueError("Invalid words")
        words = []
        for item in raw_words:
            word = item["Word"]
            fields = _assessment_fields(item)
            error_type = fields.get("ErrorType")
            if not isinstance(word, str) or error_type is not None and not isinstance(error_type, str):
                raise ValueError("Invalid word metadata")
            words.append(PronunciationWord(word, _number(fields.get("AccuracyScore"), 100), error_type))
        ticks = _number(data.get("Duration"))
        return PronunciationAssessment(
            text=text.strip(), words=tuple(words), confidence=_number(best.get("Confidence"), 1),
            accuracy_score=_number(_assessment_fields(best).get("AccuracyScore"), 100),
            duration=ticks / 10_000_000 if ticks is not None else None,
        )
