# Word Pronunciation Assessment Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement the tasks in order. The user has approved implementation in this chat; continue without another approval gate.

**Goal:** Keep the existing one-word phonics exercises and add an opt-in Azure pronunciation assessment path.

**Architecture:** Use the existing HTTP client to assess PCM WAV audio against the server-owned session target. Route only phonics words to Azure when configured; sentence reading continues through the existing Groq provider. Convert phonics uploads to mono, 16 kHz, 16-bit PCM WAV in the browser.

**Tech Stack:** FastAPI, httpx, Python wave, TypeScript Web Audio, pytest, Vitest, Playwright. No added packages or migrations.

**Spec:** The user-approved design in this chat: preserve each learned word, assess its recording with a reference, preserve listening/re-recording, and provide configuration instructions because no Azure resource exists yet.

## Global Constraints

- Keep Vietnamese tones and whole-target matching; a reference alone cannot produce a successful outcome.
- Obtain the reference only from the authenticated session catalog, never from client-supplied answers.
- Preserve quotas, attempt caching, cancellation, error handling, and existing result fields.
- Keep technical errors distinct from reading outcomes; no numeric grade on the learner interface.
- Never persist audio or expose subscription keys in the frontend or logs.
- Opt in with `WORD_READING_PROVIDER=azure`; retain `groq` as the default until credentials are configured. Never silently fall back after an Azure error.
- Work in the existing clean non-main checkout `grouped-review-feedback`; do not commit or publish during this trial.

## Review Focus

- A wrong Vietnamese tone or an extra spoken word must not pass even with a high assessment score.
- Silence, low confidence, or missing assessment metadata must yield `unclear`.
- Missing credentials, malformed responses, and upstream failures must remain technical errors.
- Browser conversion must send actual mono PCM WAV and respect cancellation before upload.
- Sentence reading must never be routed to the pronunciation provider.

### Task 1: Azure REST provider

**Files:** Create `app/services/azure_pronunciation_provider.py`, `tests/test_azure_pronunciation.py`.

**Interfaces:** `AzurePronunciationProvider.assess(audio: bytes, content_type: str, reference: str) -> PronunciationAssessment`; immutable word/result metadata consumed by Task 2.

- [x] Write and run failing contract tests for the Vietnamese reference header, WAV constraints, score metadata, silence, malformed responses, and technical errors.
- [x] Implement the REST client with `httpx`, PCM format validation, strict response parsing, and existing error classes.
- [x] Run the provider tests and confirm they pass.

### Task 2: Route and compare phonics assessments

**Files:** Modify `app/services/word_reading_service.py`, `app/api/deps.py`, `app/core/config.py`, `.env.example`, `tests/test_word_reading.py`.

**Interfaces:** Optional `pronunciation_provider` and provisional `pronunciation_min_accuracy=70` in `WordReadingService`; existing `SpeechRecognitionResult` remains unchanged.

- [x] Write and run failing tests for trusted snapshot references, word-only routing, unchanged sentence transcription, tone/extra-word mismatch, and inconclusive metadata.
- [x] Add provider selection and the assessment comparator; require confidence >= 0.5, matching text/word coverage, explicit error metadata, and sufficient word accuracy.
- [x] Run the word/reading API and service tests.

### Task 3: Browser WAV uploads

**Files:** Create `frontend/src/lib/word-recording-audio.ts`, its tests, and `frontend/src/lib/word-reading.test.ts`; modify `frontend/src/lib/word-reading.ts`.

**Interfaces:** `prepareWordRecordingAudio(audio: Blob, signal?: AbortSignal): Promise<Blob>` returns mono 16 kHz PCM16 WAV; `checkWordReading` uploads it with a `.wav` filename.

- [x] Write and run failing tests for WAV headers/sample encoding, duration bounds, cleanup, cancellation, upload content, and conversion errors.
- [x] Implement browser decoding/resampling and WAV encoding without new dependencies.
- [x] Run Vitest and a real Chromium conversion test.

### Task 4: Documentation and verification

**Files:** Modify `docs/modules/word-reading.md`, `docs/design/pages/phonics.md` only where behavior descriptions change.

- [x] Document Azure resource setup, server-only keys, enabling/reverting the trial, format requirements, and provisional thresholds.
- [x] Run `.venv/Scripts/python.exe -m pytest`, frontend lint, TypeScript build check, and frontend tests; report any failures precisely.
- [x] Review the complete diff and confirm that only authorized files changed. Record that real Azure/voice accuracy is unverified without credentials.

## Verification results

- Provider TDD: 32 failing tests before implementation, then 32 passed.
- Routing/comparison TDD: 24 new failures before implementation; provider, word service, word API, and sentence API then passed 103 tests together.
- WAV/upload TDD: 9 failures before implementation, then 9 passed.
- Full backend: 430 passed, 4 skipped, 10 expected failures; one existing FastAPI/httpx deprecation warning. PostgreSQL access timed out under the sandbox; the complete rerun outside the sandbox exited 0.
- Frontend: lint and `npx tsc -b` exited 0; Vitest reported 260 passed plus 2 expected-failure cases (262 total).
- Chromium: 5 E2E tests passed, exit 0, including actual browser Opus encoding, WAV conversion, recording cleanup, retry identity/content, reload restoration, and existing theme/narrow-layout coverage. Synthetic media uses `MediaStreamTrackGenerator` so it does not depend on a Windows audio output device. The sandbox hung during Playwright teardown; the complete rerun outside the sandbox exited 0.
- Fresh independent read-only review: no confirmed defects. No commit, migration, added dependency, real provider request, or credential change.

## Trial limits

Azure remains opt-in and inactive until the user configures a Speech resource. Real tone/extra-word/silence/noise discrimination, threshold calibration, and regional/accent suitability remain unverified without real recordings and credentials. Only Chromium was exercised; Safari/Firefox conversion is not verified. Existing database behavior was covered by the root agent's full backend test run.
