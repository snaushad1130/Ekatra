"""Offer details a builder saves, and a save-attempt limit."""

import sqlalchemy as sa
from alembic import op

revision = "0014_builder_offers"
down_revision = "0013_builder_pricing"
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
    texts = [
        ("description", sa.String(240), ""),
        ("conditions", sa.String(240), ""),
        ("eligible", sa.String(80), ""),
    ]
    for name, kind, default in texts:
        if not _has_column(bind, "groups", name):
            op.add_column("groups", sa.Column(name, kind, nullable=False, server_default=default))
    if not _has_column(bind, "groups", "max_buyers"):
        op.add_column(
            "groups",
            sa.Column("max_buyers", sa.Integer(), nullable=False, server_default="0"),
        )
    if not _has_column(bind, "groups", "starts_on"):
        op.add_column("groups", sa.Column("starts_on", sa.Date(), nullable=True))
    if not _has_column(bind, "groups", "expires_on"):
        op.add_column("groups", sa.Column("expires_on", sa.Date(), nullable=True))
    if not _has_column(bind, "groups", "idempotency_key"):
        op.add_column("groups", sa.Column("idempotency_key", sa.String(80), nullable=True))
        op.create_unique_constraint("uq_groups_idempotency_key", "groups", ["idempotency_key"])
    if _has_table(bind, "offer_save_attempts"):
        return
    op.create_table(
        "offer_save_attempts",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("ip", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_offer_save_attempts_user_id"),
    )
    op.create_index(
        "ix_offer_save_attempts_user_id_created_at",
        "offer_save_attempts",
        ["user_id", "created_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_offer_save_attempts_user_id_created_at", table_name="offer_save_attempts")
    op.drop_table("offer_save_attempts")
    op.drop_constraint("uq_groups_idempotency_key", "groups", type_="unique")
    for name in (
        "idempotency_key",
        "expires_on",
        "starts_on",
        "max_buyers",
        "eligible",
        "conditions",
        "description",
    ):
        op.drop_column("groups", name)
