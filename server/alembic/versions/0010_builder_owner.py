"""Link a builder account to its company row."""

import sqlalchemy as sa
from alembic import op

revision = "0010_builder_owner"
down_revision = "0009_profile_photo"
branch_labels = None
depends_on = None


def _has_column(bind, table: str, column: str) -> bool:
    found = bind.execute(
        sa.text(
            "SELECT COUNT(*) FROM information_schema.COLUMNS "
            "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table AND COLUMN_NAME = :column"
        ),
        {"table": table, "column": column},
    ).scalar()
    return bool(found)


def upgrade() -> None:
    bind = op.get_bind()
    if _has_column(bind, "builders", "user_id"):
        return
    op.add_column("builders", sa.Column("user_id", sa.BigInteger(), nullable=True))
    op.create_unique_constraint("uq_builders_user_id", "builders", ["user_id"])
    op.create_foreign_key("fk_builders_user_id", "builders", "users", ["user_id"], ["id"])


def downgrade() -> None:
    op.drop_constraint("fk_builders_user_id", "builders", type_="foreignkey")
    op.drop_constraint("uq_builders_user_id", "builders", type_="unique")
    op.drop_column("builders", "user_id")
