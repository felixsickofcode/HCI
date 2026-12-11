from uuid import uuid4

import pytest

from app.core.exceptions import InvalidRequestError
from app.repositories.learning_result_repository import LearningResultRepository
from app.schemas.learning_result import LearningActionCreate, LearningSessionCreate
from app.services.learning_result_service import LearningResultService
from app.services.word_reading_service import get_lesson_catalog


@pytest.fixture
def context(create_user):
    from app.db.session import SessionLocal

    uid, headers = create_user()
    with SessionLocal() as db:
        yield uid, headers, LearningResultService(LearningResultRepository(db))


def create(service, uid, ids=None):
    catalog = get_lesson_catalog('bai-01')
    return service.create(uid, LearningSessionCreate(
        session_id=uuid4(), lesson_id='bai-01', content_version=catalog['contentVersion'], review_item_ids=ids,
    ))


def record(service, uid, session, item_id, kind, payload=None):
    return service.record_action(uid, session.session_id, LearningActionCreate(
        action_id=uuid4(), item_id=item_id, action_type=kind, payload=payload or {},
    ))


def speech(service, uid, session, item_id, outcome):
    aid = str(uuid4())
    service.reserve_speech(uid, session.session_id, aid, item_id)
    return service.finish_speech(uid, session.session_id, aid, {'outcome': outcome, 'transcript': 'ca'})


def test_jump_and_skip_can_end_round_without_claiming_completion(context):
    uid, _, service = context
    session = create(service, uid)
    for item in session.items:
        if item.step == 5:
            record(service, uid, session, item.item_id, 'skipped')
    ended = service.complete(uid, session.session_id)
    assert ended.status == 'in_progress'
    assert ended.finished_at is not None
    assert ended.progress.completed == 0
    assert ended.progress.remaining == len(session.items)
    assert not ended.progress.is_complete


def test_scoped_review_has_only_selected_item_and_counts_attempt_not_correctness(context):
    uid, _, service = context
    session = create(service, uid, ['step4:cá'])
    assert [item.item_id for item in session.items] == ['step4:cá']
    assert session.review_item_ids == ['step4:cá']
    catalog = get_lesson_catalog('bai-01')
    question = next(item for item in catalog['step4']['items'] if item['id'] == 'step4:cá')
    wrong = next(choice for choice in question['options'] if choice != question['answer'])
    record(service, uid, session, 'step4:cá', 'answer_submitted', {'choice': wrong})
    result = service.complete(uid, session.session_id)
    assert result.status == 'completed'
    assert result.progress.completed == 1
    assert result.items[0].latest_result['outcome'] == 'incorrect'


def test_chapter_merges_per_item_ignores_untouched_replay_and_preserves_unclear(context):
    uid, _, service = context
    first = create(service, uid)
    record(service, uid, first, 'step3:cà', 'answer_submitted', {'consonant': 'c', 'vowel': 'a', 'tone': 'huyền'})
    speech(service, uid, first, 'step5:cà', 'matched')
    second = create(service, uid)
    record(service, uid, second, 'step4:cá', 'answer_submitted', {'choice': 'cá'})
    speech(service, uid, second, 'step5:cà', 'unclear')
    create(service, uid)
    summary = service.chapter_summary(uid, 'chapter-1')
    lesson = summary.lessons[0]
    assert len(summary.lessons) == 4
    assert lesson.progress.completed == 3
    word = next(item for item in lesson.items if item.item_id == 'step5:cà')
    assert word.latest_result['outcome'] == 'unclear'
    assert word.latest_valid_result['outcome'] == 'matched'
    assert word.attempt_count == 2
    assert not summary.is_complete


def test_reading_support_events_are_idempotent_bounded_and_do_not_grade(context):
    from app.services.reading_lesson_service import list_reading_lessons

    uid, _, service = context
    lesson = list_reading_lessons()[0]
    session = service.create(uid, LearningSessionCreate(session_id=uuid4(), lesson_id=lesson['id'], content_version=lesson['contentVersion']))
    event = LearningActionCreate(action_id=uuid4(), item_id=lesson['sentences'][0]['id'], action_type='word_explained', payload={'word': 'Lan'})
    service.record_action(uid, session.session_id, event)
    service.record_action(uid, session.session_id, event)
    result = service.get(uid, session.session_id)
    assert result.support.words == [{'word': 'Lan', 'explainCount': 1, 'selected': False}]
    assert result.items[0].attempt_count == 0
    with pytest.raises(InvalidRequestError):
        record(service, uid, session, lesson['sentences'][0]['id'], 'word_explained', {'word': 'x' * 181})


def test_chapter_api_is_account_scoped_and_unknown_chapter_is_404(context, create_user, client):
    uid, headers, service = context
    session = create(service, uid)
    record(service, uid, session, 'step4:cá', 'answer_submitted', {'choice': 'cá'})
    own = client.get('/api/v1/me/learning-sessions/chapters/chapter-1', headers=headers)
    assert own.status_code == 200
    assert own.json()['lessons'][0]['progress']['completed'] == 1
    assert own.json()['recentRound']['sessionId'] == session.session_id
    _, other = create_user('summary-other@example.com')
    other_summary = client.get('/api/v1/me/learning-sessions/chapters/chapter-1', headers=other).json()
    assert other_summary['lessons'][0]['progress']['completed'] == 0
    assert other_summary['recentRound'] is None
    assert client.get('/api/v1/me/learning-sessions/chapters/no-such-chapter', headers=headers).status_code == 404


def test_reading_review_merges_back_into_whole_reading_and_keeps_tools(context):
    from app.services.reading_lesson_service import list_reading_lessons

    uid, _, service = context
    lesson = list_reading_lessons()[0]
    first = service.create(uid, LearningSessionCreate(session_id=uuid4(), lesson_id=lesson['id'], content_version=lesson['contentVersion']))
    question = lesson['questions'][0]
    wrong = next(value for value in question['options'] if value != question['answer'])
    record(service, uid, first, question['id'], 'answer_submitted', {'choice': wrong})
    record(service, uid, first, first.items[0].item_id, 'word_selected', {'word': 'Lan'})
    review = service.create(uid, LearningSessionCreate(session_id=uuid4(), lesson_id=lesson['id'], content_version=lesson['contentVersion'], review_item_ids=[question['id']]))
    record(service, uid, review, question['id'], 'answer_submitted', {'choice': question['answer']})
    summary = service.lesson_summary(uid, lesson['id'])
    result = next(item for item in summary.items if item.item_id == question['id'])
    assert len(summary.items) == 9
    assert result.first_result['outcome'] == 'incorrect'
    assert result.latest_valid_result['outcome'] == 'correct'
    assert summary.progress.completed == 1
    assert summary.support.words[0]['word'] == 'Lan'
    assert result.first_valid_result['outcome'] == 'incorrect'
    assert result.previous_round_result['outcome'] == 'incorrect'
    assert summary.recent_round.session_id == review.session_id


def test_matched_scoped_review_resolves_old_intent_without_untouched_replay_hiding_it(context):
    uid, _, service = context
    first = create(service, uid)
    speech(service, uid, first, 'step5:cà', 'not_matched')
    record(service, uid, first, 'step5:cà', 'review_requested')
    review = create(service, uid, ['step5:cà'])
    speech(service, uid, review, 'step5:cà', 'matched')
    service.complete(uid, review.session_id)
    create(service, uid)
    summary = service.chapter_summary(uid, 'chapter-1')
    value = next(item for item in summary.lessons[0].items if item.item_id == 'step5:cà')
    assert not value.review_requested
    assert value.previous_round_result['outcome'] == 'not_matched'
    assert value.latest_valid_result['outcome'] == 'matched'
    assert summary.recent_round.session_id == review.session_id
    record(service, uid, first, 'step5:cà', 'review_requested')
    assert next(item for item in service.chapter_summary(uid, 'chapter-1').lessons[0].items
                if item.item_id == 'step5:cà').review_requested


def test_support_keeps_cursor_and_targets_source_outside_review_scope(context):
    from app.services.reading_lesson_service import list_reading_lessons

    uid, _, service = context
    lesson = list_reading_lessons()[0]
    session = service.create(uid, LearningSessionCreate(session_id=uuid4(), lesson_id=lesson['id'], content_version=lesson['contentVersion']))
    question = lesson['questions'][1]['id']
    record(service, uid, session, question, 'checkpoint')
    result = record(service, uid, session, lesson['sentences'][0]['id'], 'word_explained', {'word': 'Lan'})
    assert (result.current_step, result.current_item_id) == (4, question)
    selected = lesson['questions'][0]['id']
    review = service.create(uid, LearningSessionCreate(session_id=uuid4(), lesson_id=lesson['id'], content_version=lesson['contentVersion'], review_item_ids=[selected]))
    record(service, uid, review, selected, 'source_reviewed', {'sourceItemId': question})
    summary = service.lesson_summary(uid, lesson['id'])
    assert not next(item for item in summary.items if item.item_id == question).review_requested
    assert summary.support.source_reviews[-1]['itemId'] == question
    assert not next(item for item in summary.items if item.item_id == selected).review_requested


def test_latest_explicit_selection_wins_and_explanation_does_not_reselect(context):
    from app.services.reading_lesson_service import list_reading_lessons

    uid, _, service = context
    lesson = list_reading_lessons()[0]
    def run():
        return service.create(uid, LearningSessionCreate(session_id=uuid4(), lesson_id=lesson['id'], content_version=lesson['contentVersion']))
    first = run()
    record(service, uid, first, first.items[0].item_id, 'word_selected', {'word': 'Lan'})
    second = run()
    record(service, uid, second, second.items[0].item_id, 'word_selected', {'word': 'Lan', 'selected': False})
    record(service, uid, first, first.items[0].item_id, 'word_explained', {'word': 'Lan'})
    word = service.lesson_summary(uid, lesson['id']).support.words[0]
    assert not word['selected']
    assert word['explainCount'] == 1


def test_late_review_choice_from_older_round_is_not_hidden(context):
    uid, _, service = context
    first = create(service, uid)
    record(service, uid, first, 'step5:cà', 'review_requested')
    second = create(service, uid)
    record(service, uid, second, 'step5:cà', 'review_requested')
    record(service, uid, first, 'step5:cà', 'review_requested', {'requested': False})
    result = service.chapter_summary(uid, 'chapter-1')
    assert not next(item for item in result.lessons[0].items if item.item_id == 'step5:cà').review_requested


def test_full_canonical_chapter_completes_and_obsolete_versions_do_not_count(context, monkeypatch):
    from copy import deepcopy
    import app.services.word_reading_service as catalogs

    uid, _, service = context
    catalog = get_lesson_catalog('bai-01')
    catalog['step1'] = {'sounds': [], 'tones': []}
    for step in (2, 3):
        catalog[f'step{step}']['items'] = []
    catalog['step4']['items'] = catalog['step4']['items'][:1]
    catalog['step5']['items'] = catalog['step5']['items'][:1]
    service.catalog_loader = lambda _: deepcopy(catalog)
    monkeypatch.setattr(catalogs, 'get_chapter_catalogs', lambda _: [deepcopy(catalog)])
    session = create(service, uid)
    choice = catalog['step4']['items'][0]
    record(service, uid, session, choice['id'], 'answer_submitted', {'choice': choice['answer']})
    speech(service, uid, session, catalog['step5']['items'][0]['id'], 'not_matched')
    assert service.complete(uid, session.session_id).status == 'completed'
    assert service.chapter_summary(uid, 'chapter-1').is_complete
    catalog['contentVersion'] = 'changed-canonical-version'
    summary = service.chapter_summary(uid, 'chapter-1')
    assert not summary.is_complete
    assert summary.lessons[0].progress.completed == 0
