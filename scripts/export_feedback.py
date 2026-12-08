"""Export feedback to a new UTF-8 CSV: python -m scripts.export_feedback PATH."""

import argparse
import csv
import os
from pathlib import Path

from app.db.session import SessionLocal
from app.repositories.feedback_repository import FeedbackRepository


COLUMNS = (
    "id", "created_at", "user_id", "kind", "feature", "message", "ease_rating",
    "steps", "expected_result", "benefit", "reply_email",
)
FORMULA_PREFIXES = ("=", "+", "-", "@", "＝", "＋", "－", "＠")


def csv_cell(value: object) -> object:
    if isinstance(value, str) and (
        value.startswith(("\t", "\r", "\n")) or value.lstrip().startswith(FORMULA_PREFIXES)
    ):
        return "'" + value
    return value


def export_feedback(output: Path) -> None:
    with SessionLocal() as db:
        submissions = FeedbackRepository(db).iter_for_export()
        descriptor = os.open(output, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        try:
            try:
                with os.fdopen(
                    descriptor, "w", encoding="utf-8-sig", newline="", closefd=False,
                ) as csv_file:
                    writer = csv.writer(csv_file)
                    writer.writerow(COLUMNS)
                    for submission in submissions:
                        writer.writerow([csv_cell(getattr(submission, name)) for name in COLUMNS])
            finally:
                os.close(descriptor)
        except BaseException:
            output.unlink(missing_ok=True)
            raise


def main() -> None:
    parser = argparse.ArgumentParser(description="Xuất góp ý thành tệp CSV mới.")
    parser.add_argument("output", type=Path, help="Đường dẫn tệp CSV cần tạo")
    output = parser.parse_args().output
    try:
        export_feedback(output)
    except FileExistsError:
        parser.error(f"Tệp đã tồn tại: {output}")


if __name__ == "__main__":
    main()
