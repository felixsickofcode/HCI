"""Create independent, item-level learning results and idempotent actions."""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "f12a6c8d904e"
down_revision = "b8f31c50d7ea"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "learning_sessions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("lesson_id", sa.String(64), nullable=False),
        sa.Column("chapter_id", sa.String(64), nullable=False),
        sa.Column("content_version", sa.String(80), nullable=False),
        sa.Column("catalog_snapshot", postgresql.JSONB(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("action_sequence", sa.Integer(), nullable=False),
        sa.Column("current_step", sa.Integer(), nullable=False),
        sa.Column("current_item_id", sa.String(180)),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True)),
    )
    for column in ("user_id", "lesson_id", "chapter_id"):
        op.create_index(f"ix_learning_sessions_{column}", "learning_sessions", [column])
    op.create_table(
        "learning_item_results",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("session_id", sa.String(36), sa.ForeignKey("learning_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("item_id", sa.String(180), nullable=False),
        sa.Column("step", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(32), nullable=False),
        sa.Column("target", sa.String(180), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("attempt_count", sa.Integer(), nullable=False),
        sa.Column("listen_count", sa.Integer(), nullable=False),
        sa.Column("automatic_listen_count", sa.Integer(), nullable=False),
        sa.Column("skip_count", sa.Integer(), nullable=False),
        sa.Column("technical_error_count", sa.Integer(), nullable=False),
        sa.Column("review_requested", sa.Boolean(), nullable=False),
        sa.Column("first_result", postgresql.JSONB()),
        sa.Column("latest_result", postgresql.JSONB()),
        sa.Column("latest_valid_result", postgresql.JSONB()),
        sa.Column("latest_result_sequence", sa.Integer(), nullable=False),
        sa.Column("latest_valid_sequence", sa.Integer(), nullable=False),
        sa.Column("last_error", postgresql.JSONB()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("session_id", "item_id", name="uq_learning_item_session_item"),
    )
    op.create_index("ix_learning_item_results_session_id", "learning_item_results", ["session_id"])
    op.create_table(
        "learning_item_actions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("session_id", sa.String(36), sa.ForeignKey("learning_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("item_id", sa.String(180), nullable=False),
        sa.Column("action_type", sa.String(32), nullable=False),
        sa.Column("sequence", sa.Integer(), nullable=False),
        sa.Column("payload", postgresql.JSONB(), nullable=False),
        sa.Column("result", postgresql.JSONB()),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True)),
        sa.UniqueConstraint("session_id", "sequence", name="uq_learning_action_session_sequence"),
    )
    op.create_index("ix_learning_item_actions_session_id", "learning_item_actions", ["session_id"])


def downgrade() -> None:
    op.drop_table("learning_item_actions")
    op.drop_table("learning_item_results")
    op.drop_table("learning_sessions")
