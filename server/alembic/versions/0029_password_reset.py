"""Store password reset tokens and queued reset mail."""

import sqlalchemy as sa
from alembic import op

revision = "0029_password_reset"
down_revision = "0028_platform_settings"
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
    if not _has_table(bind, "password_reset_tokens"):
        op.create_table(
            "password_reset_tokens",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("user_id", sa.BigInteger(), nullable=False),
            sa.Column("token_hash", sa.CHAR(64), nullable=False),
            sa.Column("expires_at", sa.DateTime(), nullable=False),
            sa.Column("used_at", sa.DateTime(), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
            sa.PrimaryKeyConstraint("id", name="pk_password_reset_tokens"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_password_reset_tokens_user_id"),
            sa.UniqueConstraint("token_hash", name="uq_password_reset_tokens_hash"),
        )
        op.create_index("ix_password_reset_tokens_user_id", "password_reset_tokens", ["user_id"])
        op.create_index("ix_password_reset_tokens_expires_at", "password_reset_tokens", ["expires_at"])
    if not _has_table(bind, "password_reset_mail"):
        op.create_table(
            "password_reset_mail",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("token_id", sa.BigInteger(), nullable=False),
            sa.Column("send_token", sa.String(128), nullable=True),
            sa.Column("status", sa.String(20), nullable=False),
            sa.Column("attempts", sa.Integer(), nullable=False),
            sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
            sa.Column("sent_at", sa.DateTime(), nullable=True),
            sa.PrimaryKeyConstraint("id", name="pk_password_reset_mail"),
            sa.ForeignKeyConstraint(["token_id"], ["password_reset_tokens.id"], name="fk_password_reset_mail_token_id"),
            sa.UniqueConstraint("token_id", name="uq_password_reset_mail_token_id"),
        )
        op.create_index("ix_password_reset_mail_status", "password_reset_mail", ["status"])
    if not _has_table(bind, "password_reset_attempts"):
        op.create_table(
            "password_reset_attempts",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("email", sa.String(255), nullable=False),
            sa.Column("ip", sa.String(64), nullable=False),
            sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
            sa.PrimaryKeyConstraint("id", name="pk_password_reset_attempts"),
        )
        op.create_index("ix_password_reset_attempts_email", "password_reset_attempts", ["email"])
        op.create_index("ix_password_reset_attempts_created_at", "password_reset_attempts", ["created_at"])


def downgrade() -> None:
    op.drop_table("password_reset_mail")
    op.drop_table("password_reset_tokens")
    op.drop_table("password_reset_attempts")
