"""Create feedback submissions."""

from alembic import op
import sqlalchemy as sa


revision = "d31d7a2b5c90"
down_revision = "c84f9c12a0de"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "feedback_submissions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("kind", sa.String(16), nullable=False),
        sa.Column("feature", sa.String(16), nullable=False),
        sa.Column("message", sa.String(3000)),
        sa.Column("ease_rating", sa.SmallInteger()),
        sa.Column("steps", sa.String(2000)),
        sa.Column("expected_result", sa.String(2000)),
        sa.Column("benefit", sa.String(2000)),
        sa.Column("reply_email", sa.String(255)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("feedback_submissions")
