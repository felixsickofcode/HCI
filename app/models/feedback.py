from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, SmallInteger, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.user import utcnow


class FeedbackSubmission(Base):
    __tablename__ = "feedback_submissions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    kind: Mapped[str] = mapped_column(String(16))
    feature: Mapped[str] = mapped_column(String(16))
    message: Mapped[str | None] = mapped_column(String(3000))
    ease_rating: Mapped[int | None] = mapped_column(SmallInteger)
    steps: Mapped[str | None] = mapped_column(String(2000))
    expected_result: Mapped[str | None] = mapped_column(String(2000))
    benefit: Mapped[str | None] = mapped_column(String(2000))
    reply_email: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
