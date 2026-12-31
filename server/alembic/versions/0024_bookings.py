"""Store booking requests, their status history, and offer acceptances."""

import sqlalchemy as sa
from alembic import op

revision = "0024_bookings"
down_revision = "0023_group_flagged"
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
    if not _has_table(bind, "group_acceptances"):
        op.create_table(
            "group_acceptances",
            sa.Column("user_id", sa.BigInteger(), nullable=False),
            sa.Column("group_id", sa.BigInteger(), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            ),
            sa.PrimaryKeyConstraint("user_id", "group_id", name="pk_group_acceptances"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_group_acceptances_user_id"),
            sa.ForeignKeyConstraint(["group_id"], ["groups.id"], name="fk_group_acceptances_group_id"),
        )
        op.create_index("ix_group_acceptances_group_id", "group_acceptances", ["group_id"])
    if not _has_table(bind, "bookings"):
        op.create_table(
            "bookings",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("seed_key", sa.String(16), nullable=False),
            sa.Column("user_id", sa.BigInteger(), nullable=False),
            sa.Column("group_id", sa.BigInteger(), nullable=False),
            sa.Column("property_id", sa.BigInteger(), nullable=False),
            sa.Column("builder_id", sa.BigInteger(), nullable=False),
            sa.Column("unit", sa.String(20), nullable=False),
            sa.Column("price", sa.BigInteger(), nullable=False),
            sa.Column("status", sa.String(40), nullable=False),
            sa.Column("step", sa.SmallInteger(), nullable=False),
            sa.Column("idempotency_key", sa.String(80), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            ),
            sa.PrimaryKeyConstraint("id", name="pk_bookings"),
            sa.UniqueConstraint("seed_key", name="uq_bookings_seed_key"),
            sa.UniqueConstraint("user_id", "group_id", name="uq_bookings_user_group"),
            sa.UniqueConstraint("idempotency_key", name="uq_bookings_idempotency_key"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_bookings_user_id"),
            sa.ForeignKeyConstraint(["group_id"], ["groups.id"], name="fk_bookings_group_id"),
            sa.ForeignKeyConstraint(["property_id"], ["properties.id"], name="fk_bookings_property_id"),
            sa.ForeignKeyConstraint(["builder_id"], ["builders.id"], name="fk_bookings_builder_id"),
        )
        op.create_index("ix_bookings_builder_id", "bookings", ["builder_id"])
        op.create_index("ix_bookings_status", "bookings", ["status"])
    if not _has_table(bind, "booking_events"):
        op.create_table(
            "booking_events",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("booking_id", sa.BigInteger(), nullable=False),
            sa.Column("status", sa.String(40), nullable=False),
            sa.Column("step", sa.SmallInteger(), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            ),
            sa.PrimaryKeyConstraint("id", name="pk_booking_events"),
            sa.ForeignKeyConstraint(
                ["booking_id"], ["bookings.id"], name="fk_booking_events_booking_id"
            ),
        )
        op.create_index("ix_booking_events_booking_id", "booking_events", ["booking_id"])
    if not _has_table(bind, "payments"):
        op.create_table(
            "payments",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("booking_id", sa.BigInteger(), nullable=False),
            sa.Column("amount", sa.BigInteger(), nullable=False),
            sa.Column("kind", sa.String(40), nullable=False),
            sa.Column("status", sa.String(20), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            ),
            sa.PrimaryKeyConstraint("id", name="pk_payments"),
            sa.UniqueConstraint("booking_id", name="uq_payments_booking_id"),
            sa.ForeignKeyConstraint(["booking_id"], ["bookings.id"], name="fk_payments_booking_id"),
        )
    if not _has_table(bind, "booking_attempts"):
        op.create_table(
            "booking_attempts",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("user_id", sa.BigInteger(), nullable=False),
            sa.Column("ip", sa.String(64), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            ),
            sa.PrimaryKeyConstraint("id", name="pk_booking_attempts"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_booking_attempts_user_id"),
        )
        op.create_index(
            "ix_booking_attempts_user_id_created_at",
            "booking_attempts",
            ["user_id", "created_at"],
        )


def downgrade() -> None:
    op.drop_index("ix_booking_attempts_user_id_created_at", table_name="booking_attempts")
    op.drop_table("booking_attempts")
    op.drop_table("payments")
    op.drop_index("ix_booking_events_booking_id", table_name="booking_events")
    op.drop_table("booking_events")
    op.drop_index("ix_bookings_status", table_name="bookings")
    op.drop_index("ix_bookings_builder_id", table_name="bookings")
    op.drop_table("bookings")
    op.drop_index("ix_group_acceptances_group_id", table_name="group_acceptances")
    op.drop_table("group_acceptances")
