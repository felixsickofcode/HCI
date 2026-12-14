"""Allow Google accounts without a password."""

from alembic import op
import sqlalchemy as sa


revision = "b8f31c50d7ea"
down_revision = "d31d7a2b5c90"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("users", "hashed_password", existing_type=sa.String(255), nullable=True)


def downgrade() -> None:
    op.execute("UPDATE users SET hashed_password = '' WHERE hashed_password IS NULL")
    op.alter_column("users", "hashed_password", existing_type=sa.String(255), nullable=False)
