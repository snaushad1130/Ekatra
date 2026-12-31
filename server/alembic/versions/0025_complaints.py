"""Store complaints and rate-limit complaint submissions."""

import sqlalchemy as sa
from alembic import op

revision = "0025_complaints"
down_revision = "0024_bookings"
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
    if not _has_table(bind, "complaints"):
        op.create_table(
            "complaints",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("seed_key", sa.String(16), nullable=False),
            sa.Column("user_id", sa.BigInteger(), nullable=True),
            sa.Column("raised_by", sa.String(120), nullable=False),
            sa.Column("against_text", sa.String(160), nullable=False),
            sa.Column("subject", sa.String(160), nullable=False),
            sa.Column("details", sa.String(2000), nullable=False),
            sa.Column("priority", sa.String(20), nullable=False),
            sa.Column("status", sa.String(40), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            ),
            sa.PrimaryKeyConstraint("id", name="pk_complaints"),
            sa.UniqueConstraint("seed_key", name="uq_complaints_seed_key"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_complaints_user_id"),
        )
        op.create_index("ix_complaints_user_id", "complaints", ["user_id"])
        op.create_index("ix_complaints_status", "complaints", ["status"])
    if not _has_table(bind, "complaint_attempts"):
        op.create_table(
            "complaint_attempts",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("user_id", sa.BigInteger(), nullable=True),
            sa.Column("ip", sa.String(64), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            ),
            sa.PrimaryKeyConstraint("id", name="pk_complaint_attempts"),
        )
        op.create_index(
            "ix_complaint_attempts_ip_created_at",
            "complaint_attempts",
            ["ip", "created_at"],
        )
        op.create_index(
            "ix_complaint_attempts_user_id_created_at",
            "complaint_attempts",
            ["user_id", "created_at"],
        )


def downgrade() -> None:
    op.drop_index("ix_complaint_attempts_user_id_created_at", table_name="complaint_attempts")
    op.drop_index("ix_complaint_attempts_ip_created_at", table_name="complaint_attempts")
    op.drop_table("complaint_attempts")
    op.drop_index("ix_complaints_status", table_name="complaints")
    op.drop_index("ix_complaints_user_id", table_name="complaints")
    op.drop_table("complaints")
