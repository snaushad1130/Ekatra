"""Explore filter columns and saved properties."""

import json

from alembic import op
import sqlalchemy as sa

revision = "0003_explore"
down_revision = "0002_guest_home"
branch_labels = None
depends_on = None

PROJECTS = [
    ("pj1", ["Swimming pool", "Clubhouse", "Gym", "EV charging", "Children's play area", "24x7 security", "Jogging track"]),
    ("pj2", ["Gated community", "Clubhouse", "Swimming pool", "Landscaped gardens", "Power backup", "24x7 security"]),
    ("pj3", ["Swimming pool", "Gym", "Co-working lounge", "Indoor games", "Power backup", "Visitor parking"]),
    ("pj4", ["Gated community", "Rainwater harvesting", "24x7 security", "Landscaped gardens"]),
    ("pj5", ["Power backup", "EV charging", "Visitor parking", "24x7 security", "Co-working lounge"]),
    ("pj6", ["Swimming pool", "Clubhouse", "Gym", "Jogging track", "Children's play area"]),
    ("pj7", ["Swimming pool", "Clubhouse", "Gym", "24x7 security"]),
    ("pj8", ["Gated community", "Jogging track", "Landscaped gardens", "24x7 security"]),
    ("pj9", ["Swimming pool", "Gym", "Clubhouse", "EV charging", "Co-working lounge"]),
    ("pj10", ["Visitor parking", "Power backup", "24x7 security"]),
    ("pj11", ["Power backup", "24x7 security", "Visitor parking"]),
]

PROPERTIES = [
    ("p1", 0, "2028-06"),
    ("p2", 0, "2028-06"),
    ("p3", 0, "2026-12"),
    ("p4", 0, "2026-12"),
    ("p5", 2700, "2027-09"),
    ("p6", 21780, "2027-03"),
    ("p7", 0, "2027-12"),
    ("p8", 0, "2027-06"),
    ("p9", 0, "2027-03"),
    ("p10", 1800, "2026-12"),
    ("p11", 0, "2028-12"),
    ("p12", 0, "2028-03"),
    ("p13", 0, "2027-06"),
    ("p14", 0, "2026-12"),
]


def _has_column(bind, table: str, column: str) -> bool:
    found = bind.execute(
        sa.text(
            "SELECT COUNT(*) FROM information_schema.COLUMNS "
            "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table AND COLUMN_NAME = :column"
        ),
        {"table": table, "column": column},
    ).scalar()
    return bool(found)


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
    if not _has_column(bind, "properties", "plot_area"):
        op.add_column(
            "properties",
            sa.Column("plot_area", sa.Integer(), nullable=False, server_default="0"),
        )
    if not _has_column(bind, "properties", "possession"):
        op.add_column(
            "properties",
            sa.Column("possession", sa.String(7), nullable=False, server_default=""),
        )
    if not _has_column(bind, "projects", "amenities"):
        op.add_column("projects", sa.Column("amenities", sa.JSON(), nullable=True))
    for seed_key, plot_area, possession in PROPERTIES:
        bind.execute(
            sa.text(
                "UPDATE properties SET plot_area = :plot_area, possession = :possession "
                "WHERE seed_key = :seed_key"
            ),
            {"seed_key": seed_key, "plot_area": plot_area, "possession": possession},
        )
    for seed_key, amenities in PROJECTS:
        bind.execute(
            sa.text("UPDATE projects SET amenities = :amenities WHERE seed_key = :seed_key"),
            {"seed_key": seed_key, "amenities": json.dumps(amenities)},
        )
    op.alter_column("projects", "amenities", existing_type=sa.JSON(), nullable=False)
    op.alter_column("properties", "plot_area", existing_type=sa.Integer(), server_default=None)
    op.alter_column("properties", "possession", existing_type=sa.String(7), server_default=None)
    if _has_table(bind, "saved_properties"):
        return
    op.create_table(
        "saved_properties",
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("property_id", sa.BigInteger(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.PrimaryKeyConstraint("user_id", "property_id", name="pk_saved_properties"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_saved_properties_user_id"),
        sa.ForeignKeyConstraint(
            ["property_id"], ["properties.id"], name="fk_saved_properties_property_id"
        ),
    )


def downgrade() -> None:
    op.drop_table("saved_properties")
    op.drop_column("projects", "amenities")
    op.drop_column("properties", "possession")
    op.drop_column("properties", "plot_area")
