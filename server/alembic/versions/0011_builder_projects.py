"""Project details a builder submits, and a create-attempt limit."""

import sqlalchemy as sa
from alembic import op

revision = "0011_builder_projects"
down_revision = "0010_builder_owner"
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
    columns = [
        ("description", sa.String(240), ""),
        ("address", sa.String(200), ""),
        ("category", sa.String(80), ""),
        ("total_units", sa.Integer(), "0"),
        ("available_units", sa.Integer(), "0"),
    ]
    for name, kind, default in columns:
        if not _has_column(bind, "projects", name):
            op.add_column(
                "projects",
                sa.Column(name, kind, nullable=False, server_default=default),
            )
    if not _has_column(bind, "projects", "idempotency_key"):
        op.add_column("projects", sa.Column("idempotency_key", sa.String(80), nullable=True))
        op.create_unique_constraint("uq_projects_idempotency_key", "projects", ["idempotency_key"])
    if _has_table(bind, "project_create_attempts"):
        return
    op.create_table(
        "project_create_attempts",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("ip", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_project_create_attempts_user_id"),
    )
    op.create_index(
        "ix_project_create_attempts_user_id_created_at",
        "project_create_attempts",
        ["user_id", "created_at"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_project_create_attempts_user_id_created_at",
        table_name="project_create_attempts",
    )
    op.drop_table("project_create_attempts")
    op.drop_constraint("uq_projects_idempotency_key", "projects", type_="unique")
    for name in (
        "idempotency_key",
        "available_units",
        "total_units",
        "category",
        "address",
        "description",
    ):
        op.drop_column("projects", name)
