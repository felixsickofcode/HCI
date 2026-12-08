from datetime import date, datetime, timezone
from types import SimpleNamespace

from app.schemas.gamification import LearningEventCreate
from app.services.gamification_service import GamificationService

import pytest

pytestmark = pytest.mark.no_db


class FakeRepository:
    def __init__(self):
        self.profile = SimpleNamespace(
            xp=0, streak_days=0, last_login_date=None, total_study_seconds=0,
            pdf_upload_count=0, updated_at=datetime.now(timezone.utc),
        )
        self.events = {}

    def get_or_create_profile(self, user_id, for_update: bool = False):
        return self.profile

    def get_event(self, user_id, event_key):
        return self.events.get(event_key)

    def add_event(self, event):
        if event.created_at is None:
            event.created_at = datetime.now(timezone.utc)
        self.events[event.event_key] = event

    def list_events(self, user_id):
        return list(self.events.values())

    def commit(self):
        pass

    def rollback(self):
        pass


def test_login_awards_increasing_streak_xp_once_per_day():
    repo = FakeRepository()
    service = GamificationService(repo)
    service.record_login(1, date(2026, 11, 25))
    service.record_login(1, date(2026, 11, 25))
    service.record_login(1, date(2026, 11, 26))
    assert repo.profile.streak_days == 2
    assert repo.profile.xp == 15


def test_opening_achievements_counts_existing_authenticated_session_for_today():
    repo = FakeRepository()
    service = GamificationService(repo)
    result = service.get_achievements(1)
    assert result.streak_days == 1
    assert result.xp == 5
    service.get_achievements(1)
    assert repo.profile.streak_days == 1
    assert repo.profile.xp == 5


def test_duplicate_event_key_does_not_award_twice():
    repo = FakeRepository()
    service = GamificationService(repo)
    event = LearningEventCreate(event_key="correct:bai-01:q1", event_type="correct_answer")
    assert service.record_event(1, event).awarded_xp == 5
    duplicate = service.record_event(1, event)
    assert duplicate.accepted is False
    assert repo.profile.xp == 5


def test_lesson_milestone_bonus_awarded_on_completion():
    repo = FakeRepository()
    service = GamificationService(repo)
    result = service.record_event(1, LearningEventCreate(
        event_key="lesson:bai-01:completed", event_type="lesson_completed", lesson_id="bai-01"
    ))
    assert result.awarded_xp == 75
    assert "first_lesson" in service.get_achievements(1).achievements


def test_phonics_time_award_is_limited_to_sixty_minutes_per_day():
    repo = FakeRepository()
    service = GamificationService(repo)
    first = service.record_event(1, LearningEventCreate(
        event_key="study:first", event_type="phonics_time", duration_seconds=3600
    ))
    second = service.record_event(1, LearningEventCreate(
        event_key="study:second", event_type="phonics_time", duration_seconds=3600
    ))
    assert first.awarded_xp == 120 + GamificationService.STUDY_TIME_XP + GamificationService.STUDY_TIME_60M_XP
    assert second.awarded_xp == 0
    assert repo.profile.total_study_seconds == 3600


def test_pdf_upload_milestones_award_once_and_show_in_achievements():
    repo = FakeRepository()
    service = GamificationService(repo)
    first = service.record_pdf_upload(1)
    assert first == (1, ["pdf_upload_1"], 25)
    for _ in range(3):
        service.record_pdf_upload(1)
    fifth = service.record_pdf_upload(1)
    assert fifth[0] == 5
    assert fifth[1] == ["pdf_upload_5"]
    assert fifth[2] == 50
    progress = service.get_achievements(1)
    assert progress.pdf_upload_count == 5
    assert "pdf_upload_5" in progress.achievements


def test_level_thresholds_match_first_and_fifth_pdf_rewards():
    assert GamificationService.level_progress(25)[0] == 1
    assert GamificationService.level_progress(50)[0] == 2
    assert GamificationService.level_progress(75)[0] == 3
    assert GamificationService.level_progress(125)[0] == 4


def test_invalid_lesson_id_is_rejected():
    repo = FakeRepository()
    service = GamificationService(repo)
    res = service.record_event(1, LearningEventCreate(
        event_key="lesson:hack:completed", event_type="lesson_completed", lesson_id="hack-99"
    ))
    assert res.accepted is False
    assert res.awarded_xp == 0
    assert repo.profile.xp == 0


def test_correct_answer_daily_cap():
    repo = FakeRepository()
    service = GamificationService(repo)
    for i in range(GamificationService.DAILY_CORRECT_ANSWER_LIMIT):
        res = service.record_event(1, LearningEventCreate(
            event_key=f"correct:bai-01:q{i}", event_type="correct_answer"
        ))
        assert res.accepted is True
    over_cap = service.record_event(1, LearningEventCreate(
        event_key="correct:bai-01:over", event_type="correct_answer"
    ))
    assert over_cap.accepted is False
    assert over_cap.awarded_xp == 0
