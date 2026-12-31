"""Drop token payments and give group members a notification id."""

import sqlalchemy as sa
from alembic import op

revision = "0034_remove_payments"
down_revision = "0033_remove_sample_rows"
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
    if _has_table(bind, "payments"):
        op.drop_table("payments")
    if _has_table(bind, "group_members") and not _has_column(bind, "group_members", "id"):
        bind.execute(
            sa.text(
                "ALTER TABLE group_members "
                "ADD COLUMN id BIGINT NOT NULL AUTO_INCREMENT UNIQUE FIRST"
            )
        )
    if _has_table(bind, "bookings"):
        bind.execute(
            sa.text(
                "UPDATE bookings SET status = 'Agreement pending', step = 1 "
                "WHERE status IN ('Token pending', 'Agreement pending') "
                "OR (step IN (2, 3) AND status <> 'Confirmed')"
            )
        )
        bind.execute(
            sa.text(
                "UPDATE bookings SET status = 'Confirmed', step = 2 "
                "WHERE status = 'Confirmed' OR step = 4"
            )
        )
    if _has_table(bind, "booking_events"):
        bind.execute(
            sa.text(
                "UPDATE booking_events SET status = 'Agreement pending', step = 1 "
                "WHERE status IN ('Token pending', 'Agreement pending') "
                "OR (step IN (2, 3) AND status <> 'Confirmed')"
            )
        )
        bind.execute(
            sa.text(
                "UPDATE booking_events SET status = 'Confirmed', step = 2 "
                "WHERE status = 'Confirmed' OR step = 4"
            )
        )


def downgrade() -> None:
    bind = op.get_bind()
    if _has_table(bind, "bookings"):
        bind.execute(
            sa.text(
                "UPDATE bookings SET status = 'Agreement pending', step = 3 "
                "WHERE status = 'Agreement pending' OR step = 1"
            )
        )
        bind.execute(
            sa.text(
                "UPDATE bookings SET status = 'Confirmed', step = 4 "
                "WHERE status = 'Confirmed' OR step = 2"
            )
        )
    if _has_table(bind, "booking_events"):
        bind.execute(
            sa.text(
                "UPDATE booking_events SET status = 'Agreement pending', step = 3 "
                "WHERE status = 'Agreement pending' OR step = 1"
            )
        )
        bind.execute(
            sa.text(
                "UPDATE booking_events SET status = 'Confirmed', step = 4 "
                "WHERE status = 'Confirmed' OR step = 2"
            )
        )
    if _has_table(bind, "group_members") and _has_column(bind, "group_members", "id"):
        op.drop_column("group_members", "id")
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
