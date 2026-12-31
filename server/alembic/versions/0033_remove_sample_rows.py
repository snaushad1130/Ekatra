"""Remove leftover sample builders, listings, groups, and testimonials."""

import sqlalchemy as sa
from alembic import op

revision = "0033_remove_sample_rows"
down_revision = "0032_live_catalog"
branch_labels = None
depends_on = None

SAMPLE_BUILDERS = ("bd1", "bd2", "bd3", "bd4", "bd5", "bd6")
SAMPLE_PROJECTS = tuple(f"pj{i}" for i in range(1, 12))
SAMPLE_PROPERTIES = tuple(f"p{i}" for i in range(1, 15))
SAMPLE_GROUPS = tuple(f"g{i}" for i in range(1, 17))


def _ids(bind, table: str, keys: tuple[str, ...]) -> list[int]:
    if table not in {"builders", "projects", "properties", "groups"}:
        raise RuntimeError("unknown table")
    if not keys:
        return []
    placeholders = ", ".join(f":k{i}" for i in range(len(keys)))
    params = {f"k{i}": key for i, key in enumerate(keys)}
    rows = bind.execute(
        sa.text(f"SELECT id FROM {table} WHERE seed_key IN ({placeholders})"),
        params,
    )
    return [int(row[0]) for row in rows]


def _delete_in(bind, table: str, column: str, ids: list[int]) -> None:
    allowed = {
        ("saved_properties", "property_id"),
        ("compared_properties", "property_id"),
        ("recently_viewed", "property_id"),
        ("site_visits", "property_id"),
        ("buyer_enquiries", "property_id"),
        ("bookings", "property_id"),
        ("bookings", "group_id"),
        ("bookings", "builder_id"),
        ("group_members", "group_id"),
        ("group_acceptances", "group_id"),
        ("group_invites", "group_id"),
        ("project_media", "project_id"),
        ("project_media", "builder_id"),
        ("builder_documents", "builder_id"),
        ("groups", "id"),
        ("properties", "id"),
        ("projects", "id"),
        ("builders", "id"),
    }
    if (table, column) not in allowed or not ids:
        return
    placeholders = ", ".join(f":i{i}" for i in range(len(ids)))
    params = {f"i{i}": value for i, value in enumerate(ids)}
    bind.execute(sa.text(f"DELETE FROM {table} WHERE {column} IN ({placeholders})"), params)


def upgrade() -> None:
    bind = op.get_bind()
    builder_ids = _ids(bind, "builders", SAMPLE_BUILDERS)
    project_ids = _ids(bind, "projects", SAMPLE_PROJECTS)
    property_ids = _ids(bind, "properties", SAMPLE_PROPERTIES)
    group_ids = _ids(bind, "groups", SAMPLE_GROUPS)
    if property_ids:
        placeholders = ", ".join(f":i{i}" for i in range(len(property_ids)))
        params = {f"i{i}": value for i, value in enumerate(property_ids)}
        bind.execute(
            sa.text(f"UPDATE properties SET group_id = NULL WHERE id IN ({placeholders})"),
            params,
        )
    _delete_in(bind, "saved_properties", "property_id", property_ids)
    _delete_in(bind, "compared_properties", "property_id", property_ids)
    _delete_in(bind, "recently_viewed", "property_id", property_ids)
    _delete_in(bind, "site_visits", "property_id", property_ids)
    _delete_in(bind, "buyer_enquiries", "property_id", property_ids)
    _delete_in(bind, "bookings", "property_id", property_ids)
    _delete_in(bind, "bookings", "group_id", group_ids)
    _delete_in(bind, "group_members", "group_id", group_ids)
    _delete_in(bind, "group_acceptances", "group_id", group_ids)
    _delete_in(bind, "group_invites", "group_id", group_ids)
    _delete_in(bind, "groups", "id", group_ids)
    _delete_in(bind, "properties", "id", property_ids)
    _delete_in(bind, "project_media", "project_id", project_ids)
    _delete_in(bind, "projects", "id", project_ids)
    _delete_in(bind, "builder_documents", "builder_id", builder_ids)
    _delete_in(bind, "project_media", "builder_id", builder_ids)
    _delete_in(bind, "builders", "id", builder_ids)
    bind.execute(
        sa.text(
            "DELETE FROM testimonials WHERE role = :role OR author_name LIKE :sample"
        ),
        {"role": "Placeholder testimonial", "sample": "Sample %"},
    )


def downgrade() -> None:
    return
