"""Buyer enquiries sent to a builder, and the two save limits."""

import sqlalchemy as sa
from alembic import op

revision = "0016_buyer_enquiries"
down_revision = "0015_builder_group_updates"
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


def _attempt_table(name: str, constraint: str, index: str) -> None:
    op.create_table(
        name,
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("ip", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=constraint),
    )
    op.create_index(index, name, ["user_id", "created_at"])


def upgrade() -> None:
    bind = op.get_bind()
    if not _has_table(bind, "buyer_enquiries"):
        op.create_table(
            "buyer_enquiries",
            sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
            sa.Column("seed_key", sa.String(16), nullable=False),
            sa.Column("user_id", sa.BigInteger(), nullable=False),
            sa.Column("property_id", sa.BigInteger(), nullable=False),
            sa.Column("message", sa.String(500), nullable=False),
            sa.Column("status", sa.String(20), nullable=False, server_default="New"),
            sa.Column("follow_up", sa.String(240), nullable=False, server_default=""),
            sa.Column("idempotency_key", sa.String(80), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_buyer_enquiries_user_id"),
            sa.ForeignKeyConstraint(
                ["property_id"], ["properties.id"], name="fk_buyer_enquiries_property_id"
            ),
            sa.UniqueConstraint("seed_key", name="uq_buyer_enquiries_seed_key"),
            sa.UniqueConstraint("idempotency_key", name="uq_buyer_enquiries_idempotency_key"),
        )
        op.create_index("ix_buyer_enquiries_property_id", "buyer_enquiries", ["property_id"])
    if not _has_table(bind, "enquiry_create_attempts"):
        _attempt_table(
            "enquiry_create_attempts",
            "fk_enquiry_create_attempts_user_id",
            "ix_enquiry_create_attempts_user_id_created_at",
        )
    if not _has_table(bind, "enquiry_save_attempts"):
        _attempt_table(
            "enquiry_save_attempts",
            "fk_enquiry_save_attempts_user_id",
            "ix_enquiry_save_attempts_user_id_created_at",
        )


def downgrade() -> None:
    op.drop_index(
        "ix_enquiry_save_attempts_user_id_created_at",
        table_name="enquiry_save_attempts",
    )
    op.drop_table("enquiry_save_attempts")
    op.drop_index(
        "ix_enquiry_create_attempts_user_id_created_at",
        table_name="enquiry_create_attempts",
    )
    op.drop_table("enquiry_create_attempts")
    op.drop_index("ix_buyer_enquiries_property_id", table_name="buyer_enquiries")
    op.drop_table("buyer_enquiries")
