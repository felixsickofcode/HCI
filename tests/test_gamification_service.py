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

    def count_events_by_type(self, user_id, event_type):
        return sum(1 for e in self.events.values() if e.event_type == event_type)

    def count_distinct_lessons(self, user_id):
        return len({e.lesson_id for e in self.events.values() if e.event_type == "lesson_completed" and e.lesson_id})

    def count_events_since(self, user_id, event_type, since):
        return sum(
            1 for e in self.events.values()
            if e.event_type == event_type and e.created_at >= since
        )

    def sum_duration_since(self, user_id, event_type, since):
        return sum(
            e.duration_seconds for e in self.events.values()
            if e.event_type == event_type and e.created_at >= since
        )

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


def test_practice_milestones_award_first_and_ten():
    repo = FakeRepository()
    service = GamificationService(repo)
    first = service.record_event(1, LearningEventCreate(
        event_key="practice:1", event_type="practice_completed"
    ))
    assert first.accepted is True
    assert first.awarded_xp == 35
    for i in range(2, 11):
        service.record_event(1, LearningEventCreate(
            event_key=f"practice:{i}", event_type="practice_completed"
        ))
    progress = service.get_achievements(1)
    assert "practice_first" in progress.achievements
    assert "practice_10" in progress.achievements


def test_level_20_and_rank_titles():
    lvl, to_next, _, pct = GamificationService.level_progress(7000)
    assert lvl == 20
    assert to_next == 0
    assert pct == 100
    assert GamificationService.rank_title(0) == "Người mới bắt đầu"
    assert GamificationService.rank_title(6) == "Độc giả chăm chỉ"
    assert GamificationService.rank_title(20) == "Huyền thoại LexiEase"


def test_all_rounder_counts_pdf_badges_and_awards_250_xp_once():
    repo = FakeRepository()
    service = GamificationService(repo)
    feature_events = [
        ("f:theme", "theme_changed"),
        ("f:font", "font_changed"),
        ("f:ruler", "ruler_used"),
        ("f:tts", "tts_used"),
        ("f:explain", "explain_used"),
        ("f:summary", "summary_used"),
        ("f:highlight", "highlight_used"),
        ("f:library", "library_visited"),
        ("f:feedback", "feedback_sent"),
    ]
    for event_key, event_type in feature_events:
        service.record_event(1, LearningEventCreate(event_key=event_key, event_type=event_type))

    # 9 badges so far — all_rounder must not unlock yet
    progress_before = service.get_achievements(1)
    assert len(progress_before.achievements) == 9
    assert "all_rounder" not in progress_before.achievements

    # 10th badge comes from PDF upload: pdf_upload_1 (25 XP) + all_rounder (250 XP)
    _, new_achievements, awarded_xp = service.record_pdf_upload(1)
    assert "pdf_upload_1" in new_achievements
    assert "all_rounder" in new_achievements
    assert awarded_xp == 25 + GamificationService.ALL_ROUNDER_XP

    xp_after_unlock = repo.profile.xp
    progress_after = service.get_achievements(1)
    assert "all_rounder" in progress_after.achievements
    assert repo.profile.xp == xp_after_unlock


def test_all_rounder_does_not_unlock_below_ten_badges():
    repo = FakeRepository()
    service = GamificationService(repo)
    for idx, ev_type in enumerate(("theme_changed", "font_changed", "ruler_used", "tts_used", "explain_used")):
        service.record_event(1, LearningEventCreate(event_key=f"f:{idx}", event_type=ev_type))
    progress = service.get_achievements(1)
    assert len(progress.achievements) == 5
    assert "all_rounder" not in progress.achievements
