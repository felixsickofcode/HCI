"""Azure's HTTP boundary uses a trusted reference and real PCM WAV bytes."""
import asyncio
import base64
from copy import deepcopy
from io import BytesIO
import json
import wave

import httpx
import pytest

from app.core.exceptions import (
    SpeechInputError,
    SpeechProviderError,
    SpeechRateLimitError,
    SpeechTimeoutError,
    SpeechUnavailableError,
)

pytestmark = pytest.mark.no_db


def wav_audio(*, rate=16000, channels=1, width=2, seconds=1):
    buffer = BytesIO()
    with wave.open(buffer, "wb") as recording:
        recording.setnchannels(channels)
        recording.setsampwidth(width)
        recording.setframerate(rate)
        recording.writeframes(b"\0" * rate * channels * width * seconds)
    return buffer.getvalue()


def assessment_payload():
    # Fields follow the documented REST detailed response, not an SDK wrapper.
    return {
        "RecognitionStatus": "Success", "Offset": 1000000, "Duration": 8000000,
        "DisplayText": "Cá.", "SNR": 30.0,
        "NBest": [{
            "Confidence": 0.95, "Lexical": "cá", "ITN": "cá", "MaskedITN": "cá", "Display": "Cá.",
            "AccuracyScore": 90.0, "FluencyScore": 100.0, "CompletenessScore": 100.0, "PronScore": 95.0,
            "Words": [{"Word": "cá", "Offset": 1000000, "Duration": 8000000,
                       "Confidence": 0.0, "AccuracyScore": 90.0, "ErrorType": "None"}],
        }],
    }


def make_provider(handler, **kwargs):
    from app.services.azure_pronunciation_provider import AzurePronunciationProvider

    return AzurePronunciationProvider(
        kwargs.pop("api_key", "test-key"), kwargs.pop("region", "southeastasia"),
        transport=httpx.MockTransport(handler), **kwargs,
    )


def assess(provider, audio=None, content_type="audio/wav", reference="cá"):
    return asyncio.run(provider.assess(wav_audio() if audio is None else audio, content_type, reference))


def test_sends_pcm_wav_and_vietnamese_reference_in_assessment_header():
    requests = []

    def handle(request):
        requests.append(request)
        return httpx.Response(200, json=assessment_payload())

    result = assess(make_provider(handle))
    request = requests[0]
    assert request.url.host == "southeastasia.stt.speech.microsoft.com"
    assert request.url.params["language"] == "vi-VN"
    assert request.url.params["format"] == "detailed"
    assert request.headers["Ocp-Apim-Subscription-Key"] == "test-key"
    assert request.headers["Content-Type"] == "audio/wav; codecs=audio/pcm; samplerate=16000"
    params = json.loads(base64.b64decode(request.headers["Pronunciation-Assessment"]))
    assert params == {"ReferenceText": "cá", "GradingSystem": "HundredMark", "Granularity": "Word",
                      "Dimension": "Comprehensive", "EnableMiscue": True}
    assert request.content == wav_audio()
    assert result.text == "cá"
    assert result.confidence == 0.95
    assert result.accuracy_score == 90.0
    assert result.duration == 0.8
    assert [(word.word, word.accuracy_score, word.error_type) for word in result.words] == [("cá", 90.0, "None")]


def test_supports_resource_endpoint_from_azure_portal():
    requests = []
    provider = make_provider(lambda request: requests.append(request) or httpx.Response(200, json=assessment_payload()),
                             region=None, endpoint="https://lexiease.cognitiveservices.azure.com/")
    assess(provider)
    assert requests[0].url.host == "lexiease.cognitiveservices.azure.com"
    assert requests[0].url.path == "/stt/speech/recognition/conversation/cognitiveservices/v1"


@pytest.mark.parametrize("changes", [
    {"rate": 48000}, {"channels": 2}, {"width": 1}, {"seconds": 0}, {"seconds": 16},
])
def test_rejects_incompatible_wav_before_contacting_azure(changes):
    requests = []
    provider = make_provider(lambda request: requests.append(request) or httpx.Response(200, json=assessment_payload()))
    with pytest.raises(SpeechInputError):
        assess(provider, wav_audio(**changes))
    assert requests == []


@pytest.mark.parametrize("status", ["NoMatch", "InitialSilenceTimeout", "BabbleTimeout"])
def test_silence_or_unrecognized_audio_has_no_invented_reference_transcript(status):
    result = assess(make_provider(lambda _: httpx.Response(200, json={"RecognitionStatus": status})))
    assert result.text == ""
    assert result.words == ()
    assert result.confidence is None


def test_missing_assessment_metadata_is_preserved_as_inconclusive():
    payload = assessment_payload()
    payload["NBest"][0].pop("AccuracyScore")
    payload["NBest"][0]["Words"][0].pop("ErrorType")
    result = assess(make_provider(lambda _: httpx.Response(200, json=payload)))
    assert result.accuracy_score is None
    assert result.words[0].error_type is None


def test_parses_nested_assessment_metadata_returned_by_speech_service():
    payload = assessment_payload()
    best = payload["NBest"][0]
    best["PronunciationAssessment"] = {"AccuracyScore": best.pop("AccuracyScore")}
    word = best["Words"][0]
    word["PronunciationAssessment"] = {"AccuracyScore": word.pop("AccuracyScore"), "ErrorType": word.pop("ErrorType")}
    result = assess(make_provider(lambda _: httpx.Response(200, json=payload)))
    assert result.accuracy_score == 90.0
    assert result.words[0].error_type == "None"


@pytest.mark.parametrize("status,error", [
    (400, SpeechInputError), (401, SpeechUnavailableError), (403, SpeechUnavailableError),
    (429, SpeechRateLimitError), (500, SpeechUnavailableError), (404, SpeechProviderError),
])
def test_maps_upstream_failure_to_technical_error(status, error):
    with pytest.raises(error):
        assess(make_provider(lambda _: httpx.Response(status)))


@pytest.mark.parametrize("changes", [
    {"api_key": None}, {"region": None}, {"region": "https://other.example"},
    {"endpoint": "https://other.example"}, {"endpoint": "http://lexiease.cognitiveservices.azure.com"},
    {"endpoint": "https://key@lexiease.cognitiveservices.azure.com"},
])
def test_invalid_configuration_never_sends_credentials(changes):
    requests = []
    provider = make_provider(lambda request: requests.append(request) or httpx.Response(200, json=assessment_payload()), **changes)
    with pytest.raises(SpeechUnavailableError):
        assess(provider)
    assert requests == []


def test_timeout_and_network_failure_are_retryable_technical_errors():
    def timeout(request):
        raise httpx.ReadTimeout("timed out", request=request)

    def network(request):
        raise httpx.ConnectError("unavailable", request=request)

    with pytest.raises(SpeechTimeoutError):
        assess(make_provider(timeout))
    with pytest.raises(SpeechUnavailableError):
        assess(make_provider(network))


@pytest.mark.parametrize("mutation", [
    lambda payload: payload.update(RecognitionStatus="Error"),
    lambda payload: payload.update(NBest="bad"),
    lambda payload: payload["NBest"][0].update(Confidence=float("nan")),
    lambda payload: payload["NBest"][0].update(Confidence=1.2),
    lambda payload: payload["NBest"][0].update(AccuracyScore=101),
    lambda payload: payload["NBest"][0].update(Words=[None]),
    lambda payload: payload["NBest"][0]["Words"][0].update(AccuracyScore=-1),
])
def test_malformed_result_does_not_become_a_learning_outcome(mutation):
    payload = deepcopy(assessment_payload())
    mutation(payload)
    with pytest.raises(SpeechProviderError):
        assess(make_provider(lambda _: httpx.Response(200, content=json.dumps(payload))))
