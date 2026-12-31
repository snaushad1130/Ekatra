"""Units left on a listing, and a create-attempt limit."""

import sqlalchemy as sa
from alembic import op

revision = "0012_builder_listings"
down_revision = "0011_builder_projects"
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
    if not _has_column(bind, "properties", "inventory"):
        op.add_column(
            "properties",
            sa.Column("inventory", sa.Integer(), nullable=False, server_default="0"),
        )
    if not _has_column(bind, "properties", "idempotency_key"):
        op.add_column("properties", sa.Column("idempotency_key", sa.String(80), nullable=True))
        op.create_unique_constraint(
            "uq_properties_idempotency_key", "properties", ["idempotency_key"]
        )
    if _has_table(bind, "property_create_attempts"):
        return
    op.create_table(
        "property_create_attempts",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("ip", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name="fk_property_create_attempts_user_id"
        ),
    )
    op.create_index(
        "ix_property_create_attempts_user_id_created_at",
        "property_create_attempts",
        ["user_id", "created_at"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_property_create_attempts_user_id_created_at",
        table_name="property_create_attempts",
    )
    op.drop_table("property_create_attempts")
    op.drop_constraint("uq_properties_idempotency_key", "properties", type_="unique")
    op.drop_column("properties", "idempotency_key")
    op.drop_column("properties", "inventory")
