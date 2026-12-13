"""Contact messages and the notification outbox."""

import sqlalchemy as sa
from alembic import op

revision = "0005_contact"
down_revision = "0004_groups"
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
    if not _has_table(bind, "contact_messages"):
        op.create_table(
            "contact_messages",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("sender_name", sa.String(120), nullable=False),
            sa.Column("sender_email", sa.String(255), nullable=False),
            sa.Column("topic", sa.String(80), nullable=False),
            sa.Column("body", sa.String(2000), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            ),
            sa.PrimaryKeyConstraint("id", name="pk_contact_messages"),
        )
    if not _has_table(bind, "notification_outbox"):
        op.create_table(
            "notification_outbox",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("kind", sa.String(40), nullable=False),
            sa.Column("contact_message_id", sa.BigInteger(), nullable=False),
            sa.Column("status", sa.String(20), nullable=False),
            sa.Column("attempts", sa.Integer(), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            ),
            sa.Column("sent_at", sa.DateTime(), nullable=True),
            sa.PrimaryKeyConstraint("id", name="pk_notification_outbox"),
            sa.ForeignKeyConstraint(
                ["contact_message_id"],
                ["contact_messages.id"],
                name="fk_notification_outbox_contact_message_id",
            ),
        )
        op.create_index("ix_notification_outbox_status", "notification_outbox", ["status"])
    if not _has_table(bind, "enquiry_attempts"):
        op.create_table(
            "enquiry_attempts",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("ip", sa.String(64), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            ),
            sa.PrimaryKeyConstraint("id", name="pk_enquiry_attempts"),
        )
        op.create_index("ix_enquiry_attempts_ip", "enquiry_attempts", ["ip"])
        op.create_index("ix_enquiry_attempts_created_at", "enquiry_attempts", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_enquiry_attempts_created_at", table_name="enquiry_attempts")
    op.drop_index("ix_enquiry_attempts_ip", table_name="enquiry_attempts")
    op.drop_table("enquiry_attempts")
    op.drop_index("ix_notification_outbox_status", table_name="notification_outbox")
    op.drop_table("notification_outbox")
    op.drop_table("contact_messages")
