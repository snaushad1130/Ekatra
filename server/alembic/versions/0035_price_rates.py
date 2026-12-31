"""Store GST and stamp-duty rates used on the property price breakdown."""

import sqlalchemy as sa
from alembic import op

revision = "0035_price_rates"
down_revision = "0034_remove_payments"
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
    if not _has_table(bind, "platform_settings"):
        return
    columns = (
        ("gst_residential_uc", "5.00"),
        ("gst_other_uc", "12.00"),
        ("gst_ready", "0.00"),
        ("stamp_duty_pct", "7.00"),
    )
    for name, default in columns:
        if not _has_column(bind, "platform_settings", name):
            op.add_column(
                "platform_settings",
                sa.Column(
                    name,
                    sa.Numeric(5, 2),
                    nullable=False,
                    server_default=default,
                ),
            )


def downgrade() -> None:
    bind = op.get_bind()
    if not _has_table(bind, "platform_settings"):
        return
    for name in ("stamp_duty_pct", "gst_ready", "gst_other_uc", "gst_residential_uc"):
        if _has_column(bind, "platform_settings", name):
            op.drop_column("platform_settings", name)
