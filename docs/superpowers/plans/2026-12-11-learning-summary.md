# Learning Results and Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Lưu đúng tiến độ, tổng kết chương/bài đọc và ôn đúng các mục đã chọn.

**Architecture:** Reuse existing item/action/session tables. Derive completion from canonical item evidence, aggregate chapters across sessions, and create scoped review sessions without counting untouched items. Extend the existing reader/phonics UI.

**Tech Stack:** FastAPI, SQLAlchemy, React, TypeScript, Vitest, pytest, Playwright; no new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-11-learning-summary-design.md`

## Global Constraints

- Vietnamese UI, Tailwind semantic tokens, common components, min 14px, targets 44px, warm yellow retry feedback.
- Existing branch and uncommitted part 1 are the baseline; preserve them. No commit/push without further request.
- Each UUID is idempotent; evidence independent of XP. Keep technical errors/unclear/skips distinct. Account ownership for all APIs.
- No database migration or raw audio storage.

## Review Focus

- Navigation and all-skipped microphone runs must not report chapter completion.
- A new partial/review run must not erase older valid evidence or duplicate completed items.
- Completion-response loss, account changes and duplicate events must preserve results without extra attempts.
- Changed catalog versions must not regrade obsolete results against new targets.
- Review must open exactly selected items and tool events must belong to the correct reading/account.

### Task 1: Canonical progress and chapter aggregation

**Files:** `app/services/learning_progress.py`, `app/services/learning_result_service.py`, `app/repositories/learning_result_repository.py`, `app/schemas/learning_result.py`, `app/api/v1/endpoints/learning_results.py`, `tests/test_learning_summary.py`, existing learning tests.

**Interfaces:** Session read adds `reviewItemIds` and `progress` (total/completed/remaining/isComplete/missingItemIds). GET `/me/learning-sessions/chapters/{chapterId}` returns canonical lessons/items and completion. Create accepts optional `reviewItemIds`; only those items are instantiated for review.

- [x] Write tests for navigation-only/all-skipped progress, valid/wrong/unclear outcomes, multi-session aggregation, untouched replay/version isolation, scoped review and authorization.
- [x] Run focused pytest and confirm new behavior fails.
- [x] Implement predicates, canonical aggregation, scoped review and end-vs-complete semantics; allow useful support events on the existing action table.
- [x] Run learning/reading/API tests and reconcile old completion expectations with the explicit new contract.

### Task 2: Frontend evidence and chapter result/review flow

**Files:** `frontend/src/lib/learning-results.ts`, `frontend/src/lib/learning-progress.ts`, `frontend/src/screens/PhonicsPractice/usePhonicsLearningSession.ts`, `usePhonicsLearningTracking.ts`, `PhonicsPracticeView.tsx`, new chapter summary/review components/hooks, existing phonics navigation.

**Interfaces:** `learningProgress(items)` mirrors server predicates; chapter client and guest aggregation return canonical item evidence. Selected review creates a session scoped to item IDs and reuses exercise components. Ended incomplete runs show remaining work, never celebration/XP completion.

- [x] Write and run failing progress/summary/review behavior tests.
- [x] Implement guest parity, truthful completion indicators, chapter access and scoped review using existing phonics exercises.
- [x] Run phonics/lib tests, lint and TypeScript.

### Task 3: Reading tools and targeted review

**Files:** `frontend/src/screens/MinimalReadingView/useReadingLessonSession.ts`, reader/practice/summary components, `frontend/src/lib/reading-activity.ts`, reading tests.

**Interfaces:** Existing action recording accepts bounded word/tool events; session scope selects sentences/questions. Existing source highlight and popover show exact review targets.

- [x] Write/run failing tests for skipped incomplete status, reading scoped review and useful-word/source suggestions.
- [x] Implement event recording, result selection, targeted replay and brief feedback while retaining current tools.
- [x] Run reading component/hook tests and browser flows.

### Task 4: Integration, docs and final verification

**Files:** `docs/modules/learning-summary.md`, phonics/reading module and design docs, relevant e2e tests.

- [x] Run lint, TypeScript/build, full frontend/backend tests and focused browser regression; inspect responsive/light/dark result UI.
- [x] Update docs with final completion/skip/review behavior and endpoints.
- [x] Request one fresh code review, fix important findings with regression tests and record evidence in ledger. Leave changes reviewable without committing unrelated work.
