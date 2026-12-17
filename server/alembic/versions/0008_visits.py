"""Buyer site visits."""

import sqlalchemy as sa
from alembic import op

revision = "0008_visits"
down_revision = "0007_compare"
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
    if not _has_table(bind, "site_visits"):
        op.create_table(
            "site_visits",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("user_id", sa.BigInteger(), nullable=False),
            sa.Column("property_id", sa.BigInteger(), nullable=False),
            sa.Column("visit_on", sa.Date(), nullable=False),
            sa.Column("slot", sa.String(length=16), nullable=False),
            sa.Column("status", sa.String(length=20), nullable=False),
            sa.Column("note", sa.String(length=160), nullable=False, server_default=""),
            sa.Column("idempotency_key", sa.String(length=80), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            ),
            sa.Column(
                "updated_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"),
            ),
            sa.PrimaryKeyConstraint("id", name="pk_site_visits"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_site_visits_user_id"),
            sa.ForeignKeyConstraint(
                ["property_id"],
                ["properties.id"],
                name="fk_site_visits_property_id",
            ),
            sa.UniqueConstraint("idempotency_key", name="uq_site_visits_idempotency_key"),
        )
        op.create_index(
            "ix_site_visits_user_id_visit_on",
            "site_visits",
            ["user_id", "visit_on"],
        )
    if not _has_table(bind, "visit_attempts"):
        op.create_table(
            "visit_attempts",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("user_id", sa.BigInteger(), nullable=False),
            sa.Column("ip", sa.String(length=64), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            ),
            sa.PrimaryKeyConstraint("id", name="pk_visit_attempts"),
            sa.ForeignKeyConstraint(
                ["user_id"],
                ["users.id"],
                name="fk_visit_attempts_user_id",
            ),
        )
        op.create_index(
            "ix_visit_attempts_user_id_created_at",
            "visit_attempts",
            ["user_id", "created_at"],
        )


def downgrade() -> None:
    op.drop_index("ix_visit_attempts_user_id_created_at", table_name="visit_attempts")
    op.drop_table("visit_attempts")
    op.drop_index("ix_site_visits_user_id_visit_on", table_name="site_visits")
    op.drop_table("site_visits")
