from datetime import datetime, timezone

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.audit import record_user_audit
from app.core.errors import AuthError

LIST_LIMIT = 50


def _shown_verification(value: str) -> str:
    if value in ("", "Pending"):
        return "Not submitted"
    return value


def load_admin_builders(db: Session) -> dict:
    rows = db.execute(
        text(
            "SELECT b.seed_key, b.name, b.contact_name, b.address, b.verification, "
            "b.logo_tone, b.since_year, b.projects_delivered, b.cin, b.rera_no, b.gstin, "
            "(SELECT COUNT(*) FROM projects AS p WHERE p.builder_id = b.id) AS projects, "
            "(SELECT COUNT(*) FROM groups AS g WHERE g.builder_id = b.id AND g.status IN ("
            "'Open', 'Interest received', 'Minimum target reached', "
            "'Offer pending builder confirmation', 'Offer confirmed')) AS live_groups "
            "FROM builders AS b "
            "ORDER BY b.id DESC "
            "LIMIT :row_limit"
        ),
        {"row_limit": LIST_LIMIT},
    ).mappings()
    return {
        "builders": [
            {
                "id": str(row["seed_key"]),
                "name": str(row["name"] or ""),
                "contact": str(row["contact_name"] or ""),
                "address": str(row["address"] or ""),
                "verification": _shown_verification(str(row["verification"] or "")),
                "logo_tone": int(row["logo_tone"] or 1),
                "since_year": int(row["since_year"] or 0),
                "projects_delivered": int(row["projects_delivered"] or 0),
                "cin": str(row["cin"] or ""),
                "rera": str(row["rera_no"] or ""),
                "gstin": str(row["gstin"] or ""),
                "projects": int(row["projects"] or 0),
                "live_groups": int(row["live_groups"] or 0),
            }
            for row in rows
        ]
    }


def reject_approved_builder(db: Session, seed_key: str, reason: str, actor=None) -> dict:
    cleaned = (reason or "").strip()
    if len(cleaned) < 3 or len(cleaned) > 240:
        raise AuthError(422, "invalid_reason", "Enter a rejection reason.")
    row = db.execute(
        text("SELECT id, name, verification FROM builders WHERE seed_key = :seed_key"),
        {"seed_key": seed_key},
    ).mappings().first()
    if row is None:
        raise AuthError(404, "not_found", "That company was not found.")
    if str(row["verification"] or "") != "Approved":
        raise AuthError(422, "invalid_status", "Only an approved company can be rejected here.")
    result = db.execute(
        text(
            "UPDATE builders SET verification = 'Rejected', rejection_reason = :reason, "
            "rejected_at = :rejected_at "
            "WHERE id = :builder_id AND verification = 'Approved'"
        ),
        {
            "reason": cleaned,
            "rejected_at": datetime.now(timezone.utc).replace(tzinfo=None),
            "builder_id": int(row["id"]),
        },
    )
    if result.rowcount == 0:
        db.rollback()
        raise AuthError(409, "verification_changed", "This verification changed. Refresh and try again.")
    record_user_audit(db, actor, "Rejected builder", str(row["name"] or seed_key))
    db.commit()
    return load_admin_builders(db)
