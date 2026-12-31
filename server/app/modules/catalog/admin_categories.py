"""Admin list of property categories, and showing or hiding one."""

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import record_user_audit
from app.core.errors import AuthError

LIST_LIMIT = 50
GROUPS = {
    "Residential": ("building", "apartment"),
    "Land": ("area", "plot"),
    "Commercial": ("briefcase", "building"),
    "Industrial": ("layers", "warehouse"),
}


def load_admin_categories(db: Session) -> dict:
    rows = db.execute(
        text(
            "SELECT c.id, c.name, c.icon, c.group_name, c.enabled, "
            "(SELECT COUNT(p.id) FROM properties AS p "
            "WHERE p.category = c.name AND p.listing_status = 'Published') AS listings "
            "FROM categories AS c "
            "ORDER BY c.sort_order, c.id "
            "LIMIT :row_limit"
        ),
        {"row_limit": LIST_LIMIT},
    ).mappings()
    return {
        "categories": [
            {
                "id": str(row["id"]),
                "name": str(row["name"] or ""),
                "icon": str(row["icon"] or "layers"),
                "group": str(row["group_name"] or ""),
                "listings": int(row["listings"] or 0),
                "enabled": bool(row["enabled"]),
            }
            for row in rows
        ]
    }


def add_category(db: Session, name: str, group: str, actor=None) -> dict:
    cleaned = (name or "").strip()
    if len(cleaned) < 2 or len(cleaned) > 80:
        raise AuthError(422, "invalid_category", "Enter a category name.")
    if group not in GROUPS:
        raise AuthError(422, "invalid_group", "Choose a group from the list.")
    icon, kind = GROUPS[group]
    sort_order = db.execute(text("SELECT COALESCE(MAX(sort_order), 0) + 1 FROM categories")).scalar()
    try:
        db.execute(
            text(
                "INSERT INTO categories (name, icon, kind, group_name, enabled, sort_order) "
                "VALUES (:name, :icon, :kind, :group_name, 1, :sort_order)"
            ),
            {
                "name": cleaned,
                "icon": icon,
                "kind": kind,
                "group_name": group,
                "sort_order": int(sort_order or 1),
            },
        )
        record_user_audit(db, actor, "Added category", cleaned)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AuthError(409, "category_taken", "That category already exists.")
    return load_admin_categories(db)


def set_category_enabled(db: Session, category_id: int, enabled: bool, actor=None) -> dict:
    row = db.execute(
        text("SELECT name FROM categories WHERE id = :category_id"),
        {"category_id": category_id},
    ).mappings().first()
    result = db.execute(
        text("UPDATE categories SET enabled = :enabled WHERE id = :category_id"),
        {"enabled": 1 if enabled else 0, "category_id": category_id},
    )
    if result.rowcount == 0:
        db.rollback()
        raise AuthError(404, "not_found", "That category was not found.")
    record_user_audit(
        db,
        actor,
        "Enabled category" if enabled else "Hid category",
        str((row or {}).get("name") or category_id),
    )
    db.commit()
    return load_admin_categories(db)
