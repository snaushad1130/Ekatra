from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.audit import record_user_audit
from app.core.errors import AuthError

LIST_LIMIT = 50
LISTS = (
    ("pending", "Pending approval"),
    ("published", "Published"),
    ("rejected", "Rejected"),
)
ALLOWED = {
    "Pending approval": ("Published", "Rejected"),
    "Published": ("Rejected",),
    "Rejected": ("Published",),
}


def _rows(db: Session, status: str) -> list[dict]:
    rows = db.execute(
        text(
            "SELECT p.seed_key, p.title, p.category, p.art_seed, p.price, p.area, "
            "p.listing_status, b.name AS builder_name, b.verification, "
            "pr.name AS project_name, pr.rera, "
            "(SELECT m.id FROM project_media AS m WHERE m.project_id = p.project_id "
            "AND m.status = 'Live' AND m.kind IN ('Project images', 'Property images') "
            "ORDER BY m.id DESC LIMIT 1) AS cover_media_id "
            "FROM properties AS p "
            "INNER JOIN builders AS b ON b.id = p.builder_id "
            "INNER JOIN projects AS pr ON pr.id = p.project_id "
            "WHERE p.listing_status = :status AND b.verification = 'Approved' "
            "ORDER BY p.id DESC "
            "LIMIT :row_limit"
        ),
        {"status": status, "row_limit": LIST_LIMIT},
    ).mappings()
    return [
        {
            "id": str(row["seed_key"]),
            "title": str(row["title"] or ""),
            "category": str(row["category"] or ""),
            "art_seed": int(row["art_seed"] or 0),
            "cover_media_id": str(row["cover_media_id"]) if row.get("cover_media_id") else "",
            "price": int(row["price"] or 0),
            "area": int(row["area"] or 0),
            "listing_status": str(row["listing_status"] or ""),
            "builder": str(row["builder_name"] or ""),
            "verification": str(row["verification"] or ""),
            "project": str(row["project_name"] or ""),
            "rera": str(row["rera"] or ""),
        }
        for row in rows
    ]


def load_admin_listings(db: Session) -> dict:
    counted = db.execute(
        text(
            "SELECT p.listing_status, COUNT(*) AS total "
            "FROM properties AS p "
            "INNER JOIN builders AS b ON b.id = p.builder_id "
            "WHERE b.verification = 'Approved' "
            "AND p.listing_status IN ('Pending approval', 'Published', 'Rejected') "
            "GROUP BY p.listing_status"
        )
    ).mappings()
    totals = {str(row["listing_status"]): int(row["total"] or 0) for row in counted}
    payload = {
        key: _rows(db, status)
        for key, status in LISTS
    }
    payload["counts"] = {key: totals.get(status, 0) for key, status in LISTS}
    return payload


def decide_listing(db: Session, seed_key: str, status: str, actor=None) -> dict:
    if status not in ("Published", "Rejected"):
        raise AuthError(422, "invalid_status", "That decision is not available.")
    row = db.execute(
        text(
            "SELECT p.id, p.title, p.listing_status, b.verification "
            "FROM properties AS p "
            "INNER JOIN builders AS b ON b.id = p.builder_id "
            "WHERE p.seed_key = :seed_key"
        ),
        {"seed_key": seed_key},
    ).mappings().first()
    if row is None:
        raise AuthError(404, "not_found", "That listing was not found.")
    if str(row["verification"] or "") != "Approved":
        raise AuthError(422, "builder_not_approved", "Approve the builder before this listing.")
    current = str(row["listing_status"] or "")
    allowed = ALLOWED.get(current)
    if allowed is None or status not in allowed:
        raise AuthError(422, "invalid_status", "That decision is not available for this listing.")
    result = db.execute(
        text(
            "UPDATE properties SET listing_status = :status "
            "WHERE id = :property_id AND listing_status = :current"
        ),
        {"status": status, "property_id": int(row["id"]), "current": current},
    )
    if result.rowcount == 0:
        db.rollback()
        raise AuthError(409, "listing_changed", "This listing changed. Refresh and try again.")
    record_user_audit(db, actor, status + " listing", str(row["title"] or seed_key))
    db.commit()
    return load_admin_listings(db)
