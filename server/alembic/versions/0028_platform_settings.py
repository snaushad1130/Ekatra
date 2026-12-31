"""Store the platform settings row."""

import sqlalchemy as sa
from alembic import op

revision = "0028_platform_settings"
down_revision = "0027_audit_events"
branch_labels = None
depends_on = None

DISCLAIMER = (
    "Ekatra does not guarantee legal title, construction quality, financing or purchase completion."
)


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
    if not _has_table(bind, "platform_settings"):
        op.create_table(
            "platform_settings",
            sa.Column("id", sa.BigInteger(), autoincrement=False, nullable=False),
            sa.Column("max_group_days", sa.Integer(), nullable=False),
            sa.Column("min_tier_gap", sa.Integer(), nullable=False),
            sa.Column("require_phone", sa.Boolean(), nullable=False),
            sa.Column("auto_expire", sa.Boolean(), nullable=False),
            sa.Column("moderation", sa.Boolean(), nullable=False),
            sa.Column("platform_fee", sa.Numeric(5, 2), nullable=False),
            sa.Column("disclaimer", sa.String(500), nullable=False),
            sa.Column(
                "updated_at",
                sa.DateTime(),
                server_default=sa.text("CURRENT_TIMESTAMP"),
                nullable=False,
            ),
            sa.PrimaryKeyConstraint("id", name="pk_platform_settings"),
        )
    stored = bind.execute(sa.text("SELECT COUNT(*) FROM platform_settings")).scalar()
    if stored:
        return
    bind.execute(
        sa.text(
            "INSERT INTO platform_settings ("
            "id, max_group_days, min_tier_gap, require_phone, auto_expire, moderation, "
            "platform_fee, disclaimer, updated_at"
            ") VALUES ("
            "1, 90, 2, 1, 1, 1, 0.50, :disclaimer, CURRENT_TIMESTAMP"
            ")"
        ),
        {"disclaimer": DISCLAIMER},
    )


def downgrade() -> None:
    op.drop_table("platform_settings")
