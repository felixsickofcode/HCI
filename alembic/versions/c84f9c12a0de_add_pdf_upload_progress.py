from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "c84f9c12a0de"
down_revision: Union[str, Sequence[str], None] = "b730c1a8147e"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "learning_profiles",
        sa.Column("pdf_upload_count", sa.Integer(), nullable=False, server_default="0"),
    )


def downgrade() -> None:
    op.drop_column("learning_profiles", "pdf_upload_count")
