"""Buyer property comparison list."""

import sqlalchemy as sa
from alembic import op

revision = "0007_compare"
down_revision = "0006_join"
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
    if _has_table(bind, "compared_properties"):
        return
    op.create_table(
        "compared_properties",
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("property_id", sa.BigInteger(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.PrimaryKeyConstraint("user_id", "property_id", name="pk_compared_properties"),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name="fk_compared_properties_user_id",
        ),
        sa.ForeignKeyConstraint(
            ["property_id"],
            ["properties.id"],
            name="fk_compared_properties_property_id",
        ),
    )


def downgrade() -> None:
    op.drop_table("compared_properties")
