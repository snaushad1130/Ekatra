"""Guest home tables and the stored city and category lists."""

from alembic import op
import sqlalchemy as sa

revision = "0002_guest_home"
down_revision = "0001_identity"
branch_labels = None
depends_on = None

CITIES = [
    "Hyderabad",
    "Bengaluru",
    "Chennai",
    "Pune",
    "Mumbai",
    "Vijayawada",
    "Visakhapatnam",
]
CATEGORIES = [
    {"name": "Apartment", "icon": "building", "kind": "apartment", "group_name": "Residential"},
    {"name": "Flat", "icon": "building", "kind": "flat", "group_name": "Residential"},
    {"name": "Villa", "icon": "home", "kind": "villa", "group_name": "Residential"},
    {"name": "Independent house", "icon": "home", "kind": "house", "group_name": "Residential"},
    {"name": "Residential plot", "icon": "area", "kind": "plot", "group_name": "Land"},
    {"name": "Agricultural land", "icon": "layers", "kind": "agri", "group_name": "Land"},
    {"name": "Farm land", "icon": "layers", "kind": "farm", "group_name": "Land"},
    {"name": "Farmhouse", "icon": "home", "kind": "farmhouse", "group_name": "Land"},
    {"name": "Commercial plot", "icon": "area", "kind": "commercial-plot", "group_name": "Commercial"},
    {"name": "Office space", "icon": "briefcase", "kind": "office", "group_name": "Commercial"},
    {"name": "Retail shop", "icon": "tag", "kind": "retail", "group_name": "Commercial"},
    {"name": "Commercial building", "icon": "building", "kind": "building", "group_name": "Commercial"},
    {"name": "Industrial property", "icon": "layers", "kind": "warehouse", "group_name": "Industrial"},
    {"name": "Warehouse", "icon": "layers", "kind": "warehouse", "group_name": "Industrial"},
]


def upgrade() -> None:
    op.create_table(
        "cities",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.UniqueConstraint("name", name="uq_cities_name"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_table(
        "categories",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("icon", sa.String(40), nullable=False),
        sa.Column("kind", sa.String(40), nullable=False),
        sa.Column("group_name", sa.String(40), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.UniqueConstraint("name", name="uq_categories_name"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_table(
        "builders",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("seed_key", sa.String(16), nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("since_year", sa.Integer(), nullable=False),
        sa.Column("projects_delivered", sa.Integer(), nullable=False),
        sa.Column("verification", sa.String(40), nullable=False),
        sa.Column("logo_tone", sa.Integer(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.UniqueConstraint("seed_key", name="uq_builders_seed_key"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index("ix_builders_verification", "builders", ["verification"])
    op.create_table(
        "projects",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("seed_key", sa.String(16), nullable=False),
        sa.Column("builder_id", sa.BigInteger(), sa.ForeignKey("builders.id", name="fk_projects_builder_id"), nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("city", sa.String(80), nullable=False),
        sa.Column("locality", sa.String(80), nullable=False),
        sa.Column("kind", sa.String(40), nullable=False),
        sa.Column("art_seed", sa.Integer(), nullable=False),
        sa.Column("construction", sa.String(40), nullable=False),
        sa.Column("possession", sa.String(7), nullable=False),
        sa.Column("status", sa.String(40), nullable=False),
        sa.Column("rera", sa.String(80), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.UniqueConstraint("seed_key", name="uq_projects_seed_key"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index("ix_projects_city", "projects", ["city"])
    op.create_index("ix_projects_status", "projects", ["status"])
    op.create_index("ix_projects_builder_id", "projects", ["builder_id"])
    op.create_table(
        "properties",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("seed_key", sa.String(16), nullable=False),
        sa.Column("project_id", sa.BigInteger(), sa.ForeignKey("projects.id", name="fk_properties_project_id"), nullable=False),
        sa.Column("builder_id", sa.BigInteger(), sa.ForeignKey("builders.id", name="fk_properties_builder_id"), nullable=False),
        sa.Column("group_id", sa.BigInteger(), nullable=True),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("category", sa.String(80), nullable=False),
        sa.Column("config", sa.String(40), nullable=False),
        sa.Column("city", sa.String(80), nullable=False),
        sa.Column("locality", sa.String(80), nullable=False),
        sa.Column("price", sa.BigInteger(), nullable=False),
        sa.Column("area", sa.Integer(), nullable=False),
        sa.Column("beds", sa.Integer(), nullable=False),
        sa.Column("baths", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(40), nullable=False),
        sa.Column("listing_status", sa.String(40), nullable=False),
        sa.Column("art_seed", sa.Integer(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.UniqueConstraint("seed_key", name="uq_properties_seed_key"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index("ix_properties_city", "properties", ["city"])
    op.create_index("ix_properties_category", "properties", ["category"])
    op.create_index("ix_properties_status", "properties", ["status"])
    op.create_index("ix_properties_listing_status", "properties", ["listing_status"])
    op.create_index("ix_properties_builder_id", "properties", ["builder_id"])
    op.create_table(
        "groups",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("seed_key", sa.String(16), nullable=False),
        sa.Column("property_id", sa.BigInteger(), sa.ForeignKey("properties.id", name="fk_groups_property_id"), nullable=False),
        sa.Column("project_id", sa.BigInteger(), sa.ForeignKey("projects.id", name="fk_groups_project_id"), nullable=False),
        sa.Column("builder_id", sa.BigInteger(), sa.ForeignKey("builders.id", name="fk_groups_builder_id"), nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("group_type", sa.String(40), nullable=False),
        sa.Column("status", sa.String(60), nullable=False),
        sa.Column("regular_price", sa.BigInteger(), nullable=False),
        sa.Column("max_saving", sa.BigInteger(), nullable=False),
        sa.Column("interested_count", sa.Integer(), nullable=False),
        sa.Column("verified_count", sa.Integer(), nullable=False),
        sa.Column("closing_on", sa.Date(), nullable=False),
        sa.Column("tiers", sa.JSON(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.UniqueConstraint("seed_key", name="uq_groups_seed_key"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index("ix_groups_status", "groups", ["status"])
    op.create_index("ix_groups_builder_id", "groups", ["builder_id"])
    op.create_index("ix_groups_type_status", "groups", ["group_type", "status"])
    op.create_foreign_key("fk_properties_group_id", "properties", "groups", ["group_id"], ["id"])
    op.create_table(
        "testimonials",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("author_name", sa.String(120), nullable=False),
        sa.Column("role", sa.String(80), nullable=False),
        sa.Column("body", sa.String(500), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )

    bind = op.get_bind()
    for index, name in enumerate(CITIES, start=1):
        bind.execute(
            sa.text("INSERT INTO cities (name, sort_order) VALUES (:name, :sort_order)"),
            {"name": name, "sort_order": index},
        )
    for index, row in enumerate(CATEGORIES, start=1):
        bind.execute(
            sa.text(
                "INSERT INTO categories (name, icon, kind, group_name, sort_order) "
                "VALUES (:name, :icon, :kind, :group_name, :sort_order)"
            ),
            {**row, "sort_order": index},
        )


def downgrade() -> None:
    op.drop_constraint("fk_properties_group_id", "properties", type_="foreignkey")
    op.drop_table("testimonials")
    op.drop_index("ix_groups_type_status", table_name="groups")
    op.drop_index("ix_groups_builder_id", table_name="groups")
    op.drop_index("ix_groups_status", table_name="groups")
    op.drop_table("groups")
    op.drop_index("ix_properties_builder_id", table_name="properties")
    op.drop_index("ix_properties_listing_status", table_name="properties")
    op.drop_index("ix_properties_status", table_name="properties")
    op.drop_index("ix_properties_category", table_name="properties")
    op.drop_index("ix_properties_city", table_name="properties")
    op.drop_table("properties")
    op.drop_index("ix_projects_builder_id", table_name="projects")
    op.drop_index("ix_projects_status", table_name="projects")
    op.drop_index("ix_projects_city", table_name="projects")
    op.drop_table("projects")
    op.drop_index("ix_builders_verification", table_name="builders")
    op.drop_table("builders")
    op.drop_table("categories")
    op.drop_table("cities")
