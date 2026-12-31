from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.audit import record_user_audit
from app.core.errors import AuthError

LIST_LIMIT = 50
PENDING = "Pending approval"


def load_admin_projects(db: Session) -> dict:
    rows = db.execute(
        text(
            "SELECT p.seed_key, p.name, b.name AS builder_name, p.city, p.locality, "
            "p.category, p.kind, p.art_seed, p.available_units, p.total_units, "
            "p.rera, p.status, "
            "(SELECT m.id FROM project_media AS m WHERE m.project_id = p.id "
            "AND m.status = 'Live' AND m.kind IN ('Project images', 'Property images') "
            "ORDER BY m.id DESC LIMIT 1) AS cover_media_id "
            "FROM projects AS p "
            "INNER JOIN builders AS b ON b.id = p.builder_id "
            "WHERE b.verification = 'Approved' "
            "ORDER BY p.id DESC "
            "LIMIT :row_limit"
        ),
        {"row_limit": LIST_LIMIT},
    ).mappings()
    return {
        "projects": [
            {
                "id": str(row["seed_key"]),
                "name": str(row["name"] or ""),
                "builder": str(row["builder_name"] or ""),
                "city": str(row["city"] or ""),
                "locality": str(row["locality"] or ""),
                "category": str(row["category"] or ""),
                "kind": str(row["kind"] or ""),
                "art_seed": int(row["art_seed"] or 0),
                "cover_media_id": str(row["cover_media_id"]) if row.get("cover_media_id") else "",
                "available_units": int(row["available_units"] or 0),
                "total_units": int(row["total_units"] or 0),
                "rera": str(row["rera"] or ""),
                "status": str(row["status"] or ""),
            }
            for row in rows
        ]
    }


def decide_project(db: Session, seed_key: str, status: str, actor=None) -> dict:
    if status not in ("Published", "Rejected"):
        raise AuthError(422, "invalid_status", "That decision is not available.")
    row = db.execute(
        text(
            "SELECT p.id, p.name, p.status, b.verification "
            "FROM projects AS p "
            "INNER JOIN builders AS b ON b.id = p.builder_id "
            "WHERE p.seed_key = :seed_key"
        ),
        {"seed_key": seed_key},
    ).mappings().first()
    if row is None:
        raise AuthError(404, "not_found", "That project was not found.")
    if str(row["verification"] or "") != "Approved":
        raise AuthError(422, "builder_not_approved", "Approve the builder before this project.")
    if str(row["status"] or "") != PENDING:
        raise AuthError(422, "invalid_status", "Only a pending project can be decided.")
    result = db.execute(
        text(
            "UPDATE projects SET status = :status "
            "WHERE id = :project_id AND status = :current"
        ),
        {"status": status, "project_id": int(row["id"]), "current": PENDING},
    )
    if result.rowcount == 0:
        db.rollback()
        raise AuthError(409, "project_changed", "This project changed. Refresh and try again.")
    if status == "Published":
        db.execute(
            text(
                "UPDATE properties SET listing_status = 'Published' "
                "WHERE project_id = :project_id AND listing_status = 'Pending approval'"
            ),
            {"project_id": int(row["id"])},
        )
    record_user_audit(db, actor, "Project → " + status, str(row["name"] or seed_key))
    db.commit()
    return load_admin_projects(db)
