import re
import unicodedata
from collections import Counter

from pydantic import ValidationError

from app.schemas.reading_questions import (
    GeneratedQuestion, ReadingQuestion, ReadingQuestionsRequest, ReadingQuestionsResponse,
)


def utf16_slice(text: str, start: int, end: int) -> str:
    return text.encode('utf-16-le')[start * 2:end * 2].decode('utf-16-le')


def normalized(text: str) -> str:
    return re.sub(r'\W+', ' ', unicodedata.normalize('NFC', text).casefold()).strip()


def validate_questions(raw: dict, request: ReadingQuestionsRequest) -> ReadingQuestionsResponse:
    """Validate slots independently; resolve verbatim evidence server-side."""
    sources = {s.id: s for s in request.segments}
    slots = {s.slot_id: s for s in request.slots}
    questions = []
    accepted_slots = set()
    seen_prompts = {normalized(q.prompt) for q in request.accepted_question_summaries}
    seen_points = {normalized(q.tested_point) for q in request.accepted_question_summaries}
    valid_envelope = isinstance(raw, dict) and 'questions' in raw and set(raw) <= {'questions', 'unfilledSlots'}
    candidates = raw.get('questions', []) if valid_envelope else []
    unfilled = raw.get('unfilledSlots', []) if valid_envelope else []
    if not isinstance(candidates, list) or not isinstance(unfilled, list):
        candidates, unfilled = [], []
    counts = Counter(q.get('slotId') for q in candidates[:20] if isinstance(q, dict) and isinstance(q.get('slotId'), str))
    declared_unfilled = {q.get('slotId') for q in unfilled[:10] if isinstance(q, dict) and isinstance(q.get('slotId'), str)}
    for item in candidates[:20]:
        try:
            q = GeneratedQuestion.model_validate(item)
            slot = slots.get(q.slot_id)
            if not slot or counts[q.slot_id] != 1 or q.slot_id in declared_unfilled:
                continue
            if q.article_id != request.document_id or q.kind != slot.kind or not q.prompt.strip():
                continue
            if {c.id for c in q.choices} != {'a', 'b', 'c', 'd'}:
                continue
            if len({normalized(c.text) for c in q.choices}) != 4 or any(not c.text.strip() for c in q.choices):
                continue
            if set(q.choice_feedback) != {'a', 'b', 'c', 'd'} or any(
                not f.hint.strip() or not f.explanation.strip() for f in q.choice_feedback.values()
            ):
                continue
            evidence = []
            for e in q.evidence:
                if not e.quote.strip():
                    raise ValueError('Căn cứ rỗng.')
                source = sources[e.segment_id]
                positions = [m.start() for m in re.finditer(f'(?={re.escape(e.quote)})', source.text)]
                if e.occurrence > len(positions):
                    raise ValueError('Trích dẫn không khớp nguồn.')
                pos = positions[e.occurrence - 1]
                start = source.start + len(source.text[:pos].encode('utf-16-le')) // 2
                evidence.append({'segmentId': e.segment_id, 'quote': e.quote, 'start': start,
                                 'end': start + len(e.quote.encode('utf-16-le')) // 2})
            ids = {e['segmentId'] for e in evidence}
            if q.kind != 'main_idea' and slot.segment_id not in ids:
                continue
            if slot.related_segment_id and not {slot.segment_id, slot.related_segment_id} <= ids:
                continue
            if q.kind == 'vocabulary_in_context':
                if q.asked_phrase != slot.phrase or not any(
                    e['segmentId'] == slot.segment_id and q.asked_phrase in e['quote'] for e in evidence
                ):
                    continue
            elif q.asked_phrase is not None:
                continue
            point = normalized(q.choice_feedback[q.correct_choice_id].explanation)
            prompt = normalized(q.prompt)
            if prompt in seen_prompts or point in seen_points:
                continue
            payload = q.model_dump(by_alias=True, exclude={'slot_id'})
            payload.update(id=q.slot_id, evidence=evidence)
            if payload.get('askedPhrase') is None:
                payload.pop('askedPhrase', None)
            question = ReadingQuestion.model_validate(payload)
            questions.append(question)
            accepted_slots.add(q.slot_id)
            seen_prompts.add(prompt)
            seen_points.add(point)
        except (ValidationError, UnicodeError, ValueError, TypeError, KeyError):
            continue
    return ReadingQuestionsResponse(
        document_id=request.document_id, content_version=request.content_version,
        partial_source=request.partial_source, questions=questions,
        unfilled_slot_ids=[s.slot_id for s in request.slots if s.slot_id not in accepted_slots],
    )
