"""Store builder project media files."""

import sqlalchemy as sa
from alembic import op

revision = "0031_project_media"
down_revision = "0030_buyer_groups"
branch_labels = None
depends_on = None


def _has_table(bind, table: str) -> bool:
    found = bind.execute(
        sa.text(
            "SELECT COUNT(*) FROM information_schema.TABLES "
            "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table"
        ),
        {"table": table},
    ).scalar()
    return bool(found)


def upgrade() -> None:
    bind = op.get_bind()
    if _has_table(bind, "project_media"):
        return
    op.create_table(
        "project_media",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("project_id", sa.BigInteger(), nullable=False),
        sa.Column("builder_id", sa.BigInteger(), nullable=False),
        sa.Column("kind", sa.String(40), nullable=False),
        sa.Column("file_name", sa.String(160), nullable=False),
        sa.Column("stored_path", sa.String(240), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_project_media"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], name="fk_project_media_project_id"),
        sa.ForeignKeyConstraint(["builder_id"], ["builders.id"], name="fk_project_media_builder_id"),
    )
    op.create_index("ix_project_media_project_id_status", "project_media", ["project_id", "status"])
    op.create_index("ix_project_media_builder_id", "project_media", ["builder_id"])


def downgrade() -> None:
    op.drop_index("ix_project_media_builder_id", table_name="project_media")
    op.drop_index("ix_project_media_project_id_status", table_name="project_media")
    op.drop_table("project_media")
