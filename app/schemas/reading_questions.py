from typing import Literal

from pydantic import ConfigDict, Field, model_validator

from app.schemas.base import CamelModel


QuestionKind = Literal['main_idea', 'vocabulary_in_context', 'detail', 'inference']


class QuestionSource(CamelModel):
    id: str = Field(min_length=1, max_length=120)
    text: str = Field(min_length=1, max_length=8000)
    start: int = Field(default=0, ge=0)


class QuestionTarget(CamelModel):
    slot_id: str = Field(min_length=1, max_length=32)
    segment_id: str = Field(min_length=1, max_length=120)
    kind: QuestionKind
    phrase: str | None = Field(default=None, max_length=120)
    related_segment_id: str | None = Field(default=None, max_length=120)
    reason: Literal['main_idea', 'marked', 'lookup', 'revisit', 'coverage'] = 'coverage'


class AcceptedQuestionSummary(CamelModel):
    prompt: str = Field(min_length=1, max_length=1200)
    tested_point: str = Field(min_length=1, max_length=3000)


class ReadingQuestionsRequest(CamelModel):
    model_config = ConfigDict(extra='forbid')
    document_id: str = Field(min_length=1, max_length=120)
    content_version: str = Field(pattern=r'^[a-f0-9]{64}$')
    segments: list[QuestionSource] = Field(min_length=1, max_length=8)
    slots: list[QuestionTarget] = Field(min_length=1, max_length=10)
    accepted_question_summaries: list[AcceptedQuestionSummary] = Field(default_factory=list, max_length=10)
    prompt_version: Literal['reading_questions_v2'] = 'reading_questions_v2'
    target_count: int = Field(default=6, ge=6, le=7)
    reading_completed: Literal[True]
    consent: Literal[True]
    partial_source: bool = False

    @model_validator(mode='after')
    def check_sources(self):
        if sum(len(s.text.encode('utf-16-le')) // 2 for s in self.segments) > 8000:
            raise ValueError('Chỉ gửi tối đa 8.000 đơn vị UTF-16.')
        ids = [s.id for s in self.segments]
        if len(set(ids)) != len(ids) or any(not s.text.strip() for s in self.segments):
            raise ValueError('Đoạn nguồn rỗng hoặc trùng mã.')
        if len({s.slot_id for s in self.slots}) != len(self.slots):
            raise ValueError('Mã suất câu hỏi bị trùng.')
        if sum(s.kind == 'main_idea' for s in self.slots) > 1:
            raise ValueError('Chỉ có một suất ý chính.')
        for target in self.slots:
            if target.segment_id not in ids:
                raise ValueError('Đoạn cần hỏi không khớp nguồn.')
            if target.related_segment_id and target.related_segment_id not in ids:
                raise ValueError('Thiếu đoạn nguồn liên quan.')
            source = next(s for s in self.segments if s.id == target.segment_id)
            if target.phrase and target.phrase not in source.text:
                raise ValueError('Cụm từ không nằm trong đoạn nguồn.')
            if target.kind == 'vocabulary_in_context' and not target.phrase:
                raise ValueError('Câu nghĩa từ cần cụm từ trong nguồn.')
        return self


class QuestionChoice(CamelModel):
    model_config = ConfigDict(extra='forbid')
    id: str = Field(pattern=r'^[a-z][a-z0-9_-]*$', max_length=32)
    text: str = Field(min_length=1, max_length=800)


class QuestionEvidence(CamelModel):
    segment_id: str = Field(min_length=1, max_length=120)
    quote: str = Field(min_length=1, max_length=3000)
    start: int | None = Field(default=None, ge=0)
    end: int | None = Field(default=None, ge=0)


class ChoiceFeedback(CamelModel):
    model_config = ConfigDict(extra='forbid')
    hint: str = Field(min_length=1, max_length=1200)
    explanation: str = Field(min_length=1, max_length=1200)


class ReadingQuestion(CamelModel):
    id: str = Field(min_length=1, max_length=120)
    article_id: str = Field(min_length=1, max_length=120)
    kind: QuestionKind
    prompt: str = Field(min_length=1, max_length=1200)
    choices: list[QuestionChoice] = Field(min_length=2, max_length=5)
    correct_choice_id: str
    evidence: list[QuestionEvidence] = Field(min_length=1, max_length=8)
    asked_phrase: str | None = Field(default=None, max_length=120)
    choice_feedback: dict[str, ChoiceFeedback]
    retry_question_id: str | None = None


class ReadingQuestionsResponse(CamelModel):
    document_id: str
    content_version: str
    partial_source: bool
    questions: list[ReadingQuestion]
    unfilled_slot_ids: list[str] = Field(default_factory=list)


class GeneratedEvidence(CamelModel):
    model_config = ConfigDict(extra='forbid')
    segment_id: str = Field(min_length=1, max_length=120)
    quote: str = Field(min_length=1, max_length=3000)
    occurrence: int = Field(ge=1, le=8000)


class GeneratedQuestion(CamelModel):
    model_config = ConfigDict(extra='forbid')
    slot_id: str = Field(min_length=1, max_length=32)
    article_id: str = Field(min_length=1, max_length=120)
    kind: QuestionKind
    prompt: str = Field(min_length=1, max_length=1200)
    choices: list[QuestionChoice] = Field(min_length=4, max_length=4)
    correct_choice_id: Literal['a', 'b', 'c', 'd']
    evidence: list[GeneratedEvidence] = Field(min_length=1, max_length=8)
    asked_phrase: str | None = Field(default=None, max_length=120)
    choice_feedback: dict[str, ChoiceFeedback]


class UnfilledSlot(CamelModel):
    model_config = ConfigDict(extra='forbid')
    slot_id: str = Field(min_length=1, max_length=32)
    reason_code: Literal['insufficient_evidence', 'duplicate_idea', 'unsupported_relation']


class GeneratedQuestions(CamelModel):
    model_config = ConfigDict(extra='forbid')
    questions: list[GeneratedQuestion] = Field(max_length=10)
    unfilled_slots: list[UnfilledSlot] = Field(max_length=10)
