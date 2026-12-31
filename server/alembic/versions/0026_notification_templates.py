"""Store notification templates with placeholder bodies."""

import sqlalchemy as sa
from alembic import op

revision = "0026_notification_templates"
down_revision = "0025_complaints"
branch_labels = None
depends_on = None

TEMPLATES = (
    ("join", "Someone joined your group", "{member_name} joined {group_name}.", 1),
    ("halfway", "Your group reached 50% of its target", "{group_name} is halfway to the next tier.", 2),
    ("tier", "A new pricing tier has been unlocked", "Tier {tier} ({price}) threshold reached.", 3),
    ("offer", "Builder approved the group offer", "{builder_name} confirmed {price} per unit until {offer_date}.", 4),
    ("visit", "Site visit confirmed", "{visit_date} at {project_name}.", 5),
    ("enquiry", "Builder responded to your enquiry", "{builder_name} replied about {listing_title}.", 6),
    ("expiry", "Group offer expires soon", "Offer for {group_name} ends in {days} days.", 7),
    ("booking", "Booking status changed", "Unit {unit}: {status}.", 8),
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
    if not _has_table(bind, "notification_templates"):
        op.create_table(
            "notification_templates",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("template_key", sa.String(40), nullable=False),
            sa.Column("title", sa.String(160), nullable=False),
            sa.Column("body", sa.String(240), nullable=False),
            sa.Column("sort_order", sa.Integer(), nullable=False),
            sa.PrimaryKeyConstraint("id", name="pk_notification_templates"),
            sa.UniqueConstraint("template_key", name="uq_notification_templates_key"),
        )
    stored = bind.execute(sa.text("SELECT COUNT(*) FROM notification_templates")).scalar()
    if stored:
        return
    for key, title, body, sort_order in TEMPLATES:
        bind.execute(
            sa.text(
                "INSERT INTO notification_templates (template_key, title, body, sort_order) "
                "VALUES (:template_key, :title, :body, :sort_order)"
            ),
            {
                "template_key": key,
                "title": title,
                "body": body,
                "sort_order": sort_order,
            },
        )


def downgrade() -> None:
    op.drop_table("notification_templates")
