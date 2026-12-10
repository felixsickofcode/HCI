"""Track retry processing leases without changing the original recording timestamp."""

from alembic import op
import sqlalchemy as sa


revision = "fa53b9e1c742"
down_revision = "f12a6c8d904e"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("learning_item_actions", sa.Column("processing_started_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("learning_item_actions", "processing_started_at")
