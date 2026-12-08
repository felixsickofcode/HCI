import csv
import os
import stat
import subprocess
import sys
from datetime import datetime

import pytest
from sqlalchemy import text


URL = "/api/v1/feedback"


def _get_submission(submission_id):
    from app.db.session import SessionLocal

    with SessionLocal() as db:
        return db.execute(
            text("SELECT * FROM feedback_submissions WHERE id = :id"),
            {"id": submission_id},
        ).mappings().one()


def test_guest_experience_is_committed_before_success(client):
    response = client.post(URL, json={
        "kind": "experience",
        "feature": "reading",
        "easeRating": 5,
    })

    assert response.status_code == 201, response.text
    body = response.json()
    assert set(body) == {"id", "createdAt"}
    saved = _get_submission(body["id"])
    assert saved["created_at"] == datetime.fromisoformat(body["createdAt"])
    assert saved["user_id"] is None
    assert saved["reply_email"] is None
    assert saved["message"] is None
    assert (saved["kind"], saved["feature"], saved["ease_rating"]) == ("experience", "reading", 5)


def test_authenticated_bug_keeps_user_and_only_explicit_reply_email(client, create_user):
    user_id, headers = create_user()
    response = client.post(URL, headers=headers, json={
        "kind": "bug",
        "feature": "upload",
        "message": "  Không thể mở tệp.  ",
        "steps": "  Chọn tệp rồi bấm Mở.  ",
        "expectedResult": "  Tệp được mở.  ",
        "replyEmail": "  tester@example.com  ",
    })

    assert response.status_code == 201, response.text
    saved = _get_submission(response.json()["id"])
    assert saved["user_id"] == user_id
    assert saved["reply_email"] == "tester@example.com"
    assert saved["message"] == "Không thể mở tệp."
    assert saved["steps"] == "Chọn tệp rồi bấm Mở."
    assert saved["expected_result"] == "Tệp được mở."


def test_suggestion_trims_benefit_and_treats_blank_email_as_absent(client):
    response = client.post(URL, json={
        "kind": "suggestion",
        "feature": "phonics",
        "message": "  Thêm bài luyện âm.  ",
        "benefit": "  Luyện thêm mỗi ngày.  ",
        "replyEmail": " \t\r\n ",
    })

    assert response.status_code == 201, response.text
    saved = _get_submission(response.json()["id"])
    assert saved["benefit"] == "Luyện thêm mỗi ngày."
    assert saved["reply_email"] is None


def test_deleted_account_leaves_feedback_without_user_id(client, create_user):
    user_id, headers = create_user()
    response = client.post(URL, headers=headers, json={
        "kind": "bug",
        "feature": "account",
        "message": "Có lỗi ở hồ sơ.",
    })

    assert response.status_code == 201, response.text
    assert client.delete(f"/api/v1/users/{user_id}", headers=headers).status_code == 204
    saved = _get_submission(response.json()["id"])
    assert saved["user_id"] is None
    assert saved["reply_email"] is None


@pytest.mark.parametrize(("kind", "override"), [
    ("unknown", {}),
    ("experience", {"feature": "unknown"}),
    ("experience", {"easeRating": None}),
    ("experience", {"easeRating": 0}),
    ("experience", {"easeRating": 6}),
    ("experience", {"easeRating": True}),
    ("experience", {"easeRating": "5"}),
    ("experience", {"message": "a" * 3001}),
    ("experience", {"steps": "Thông tin của loại khác."}),
    ("bug", {"message": None}),
    ("bug", {"message": "  \n\t  "}),
    ("bug", {"steps": "a" * 2001}),
    ("bug", {"expectedResult": "a" * 2001}),
    ("bug", {"benefit": "Thông tin của loại khác."}),
    ("bug", {"replyEmail": "nguoigui"}),
    ("bug", {"replyEmail": "a" * 320 + "@example.com"}),
    ("suggestion", {"message": None}),
    ("suggestion", {"message": "  \t  "}),
    ("suggestion", {"message": "Có ký tự không hợp lệ\x00."}),
    ("suggestion", {"benefit": "a" * 2001}),
    ("suggestion", {"easeRating": 5}),
    ("suggestion", {"documentText": "Nội dung văn bản đang đọc."}),
])
def test_invalid_and_cross_kind_values_are_rejected(client, kind, override):
    from app.db.session import SessionLocal

    payload = {"kind": kind, "feature": "reading", "message": "Góp ý."}
    if kind == "experience":
        payload["easeRating"] = 4
    response = client.post(URL, json={**payload, **override})

    assert response.status_code == 422, response.text
    with SessionLocal() as db:
        assert db.scalar(text("SELECT count(*) FROM feedback_submissions")) == 0


def test_feedback_is_post_only(client):
    assert client.get(URL).status_code == 405


def test_feedback_declares_reply_email_maximum_of_254_characters(client):
    schema = client.app.openapi()["components"]["schemas"]["BugFeedbackWrite"]
    email_schema = schema["properties"]["replyEmail"]["anyOf"]
    assert {"type": "string", "maxLength": 254, "format": "email"} in email_schema


def test_csv_export_preserves_unicode_and_neutralizes_formula_cells(client, tmp_path):
    for message in ('Góp ý "đọc", dễ hiểu.\nDòng thứ hai.', "=1+1"):
        response = client.post(URL, json={
            "kind": "suggestion",
            "feature": "reading",
            "message": message,
        })
        assert response.status_code == 201, response.text

    output = tmp_path / "gop-y.csv"
    args = [sys.executable, "-m", "scripts.export_feedback", str(output)]
    result = subprocess.run(args, capture_output=True, check=False)

    assert result.returncode == 0, result.stderr
    utf8_csv = output.read_bytes()
    assert utf8_csv.startswith(b"\xef\xbb\xbf")
    with output.open(encoding="utf-8-sig", newline="") as csv_file:
        rows = list(csv.DictReader(csv_file))
    assert [row["message"] for row in rows] == [
        'Góp ý "đọc", dễ hiểu.\nDòng thứ hai.',
        "'=1+1",
    ]
    assert rows[1]["kind"] == "suggestion"
    assert rows[1]["feature"] == "reading"
    assert rows[1]["reply_email"] == ""

    duplicate = subprocess.run(args, capture_output=True, check=False)
    assert duplicate.returncode != 0
    assert output.read_bytes() == utf8_csv


def test_csv_export_creates_a_private_file(client, tmp_path, monkeypatch):
    from scripts.export_feedback import export_feedback

    output = tmp_path / "private.csv"
    open_flags_and_modes = []
    real_open = os.open

    def observe_open(path, flags, mode=0o777, *, dir_fd=None):
        if os.fspath(path) == str(output):
            open_flags_and_modes.append((flags, mode))
        return real_open(path, flags, mode, dir_fd=dir_fd)

    monkeypatch.setattr(os, "open", observe_open)
    export_feedback(output)

    assert len(open_flags_and_modes) == 1
    flags, mode = open_flags_and_modes[0]
    required_flags = os.O_CREAT | os.O_EXCL | os.O_WRONLY
    assert flags & required_flags == required_flags
    assert mode == 0o600
    if os.name == "posix":
        assert stat.S_IMODE(output.stat().st_mode) & 0o077 == 0


def test_csv_export_cleans_up_when_the_stream_cannot_open(client, tmp_path, monkeypatch):
    from scripts.export_feedback import export_feedback

    output = tmp_path / "incomplete.csv"
    used_descriptors = []

    def fail_to_open_stream(descriptor, *args, **kwargs):
        used_descriptors.append(descriptor)
        raise OSError("Stream unavailable")

    monkeypatch.setattr(os, "fdopen", fail_to_open_stream)
    with pytest.raises(OSError, match="Stream unavailable"):
        export_feedback(output)

    assert not output.exists()
    with pytest.raises(OSError):
        os.fstat(used_descriptors[0])
