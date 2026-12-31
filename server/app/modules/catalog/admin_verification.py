from datetime import datetime, timezone

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.audit import record_user_audit
from app.core.errors import AuthError
from app.modules.catalog.logos import DOC_KINDS, document_file

LIST_LIMIT = 50
QUEUE = (
    "Submitted",
    "Under review",
    "Additional information required",
    "Pending",
    "Not submitted",
)
DECIDED = ("Approved", "Rejected")
REVIEWABLE = QUEUE + DECIDED
DOC_ORDER = ("incorporation", "rera", "gst", "signatory")


def _companies(db: Session, statuses: tuple[str, ...]) -> list[dict]:
    queue = statuses == QUEUE
    rows = db.execute(
        text(
            "SELECT id, seed_key, name, contact_name, address, cin, rera_no, gstin, "
            "website, business_email, business_phone, verification, logo_tone "
            "FROM builders WHERE verification IN ("
            + (
                "'Submitted', 'Under review', 'Additional information required', "
                "'Pending', 'Not submitted'"
                if queue
                else "'Approved', 'Rejected'"
            )
            + ") ORDER BY id DESC LIMIT :row_limit"
        ),
        {"row_limit": LIST_LIMIT},
    ).mappings()
    companies = [dict(row) for row in rows]
    if not companies:
        return []
    documents = db.execute(
        text(
            "SELECT d.builder_id, d.kind, d.file_name, d.status "
            "FROM builder_documents AS d "
            "INNER JOIN builders AS b ON b.id = d.builder_id "
            "WHERE b.verification IN ("
            + (
                "'Submitted', 'Under review', 'Additional information required', "
                "'Pending', 'Not submitted'"
                if queue
                else "'Approved', 'Rejected'"
            )
            + ")"
        )
    ).mappings()
    by_builder: dict[int, dict[str, dict]] = {}
    for item in documents:
        by_builder.setdefault(int(item["builder_id"]), {})[str(item["kind"])] = item
    payload = []
    for row in companies:
        stored = by_builder.get(int(row["id"]), {})
        payload.append(
            {
                "id": str(row["seed_key"]),
                "name": str(row["name"] or ""),
                "contact": str(row["contact_name"] or ""),
                "address": str(row["address"] or ""),
                "cin": str(row["cin"] or ""),
                "gstin": str(row["gstin"] or ""),
                "rera": str(row["rera_no"] or ""),
                "website": str(row["website"] or ""),
                "email": str(row["business_email"] or ""),
                "phone": str(row["business_phone"] or ""),
                "verification": _shown_verification(str(row["verification"] or "")),
                "logo_tone": int(row["logo_tone"] or 1),
                "documents": [
                    {
                        "kind": kind,
                        "file_name": str(stored[kind]["file_name"]) if kind in stored else "",
                        "status": str(stored[kind]["status"]) if kind in stored else "Not uploaded",
                    }
                    for kind in DOC_ORDER
                ],
            }
        )
    return payload


def _shown_verification(value: str) -> str:
    if value in ("", "Pending"):
        return "Not submitted"
    return value


def load_admin_verifications(db: Session) -> dict:
    return {"queue": _companies(db, QUEUE), "decided": _companies(db, DECIDED)}


def decide_verification(db: Session, seed_key: str, status: str, reason: str = "", actor=None) -> dict:
    cleaned = (reason or "").strip()
    if status not in ("Under review", "Additional information required", "Rejected", "Approved"):
        raise AuthError(422, "invalid_status", "That decision is not available.")
    if status == "Rejected" and (len(cleaned) < 3 or len(cleaned) > 240):
        raise AuthError(422, "invalid_reason", "Enter a rejection reason.")
    row = db.execute(
        text("SELECT id, name, verification FROM builders WHERE seed_key = :seed_key"),
        {"seed_key": seed_key},
    ).mappings().first()
    if row is None:
        raise AuthError(404, "not_found", "That company was not found.")
    current = str(row["verification"] or "")
    if status == "Under review":
        if current not in ("Submitted", "Under review", "Pending", "Not submitted"):
            raise AuthError(
                422,
                "invalid_status",
                "Only a company waiting for review can be marked under review.",
            )
        if current == "Under review":
            return load_admin_verifications(db)
    elif current not in REVIEWABLE:
        raise AuthError(422, "invalid_status", "This company has not been submitted.")
    if status == "Rejected":
        result = db.execute(
            text(
                "UPDATE builders SET verification = 'Rejected', rejection_reason = :reason, "
                "rejected_at = :rejected_at "
                "WHERE id = :builder_id AND verification = :current"
            ),
            {
                "reason": cleaned,
                "rejected_at": datetime.now(timezone.utc).replace(tzinfo=None),
                "builder_id": int(row["id"]),
                "current": current,
            },
        )
    else:
        result = db.execute(
            text(
                "UPDATE builders SET verification = :status, rejection_reason = '', "
                "rejected_at = NULL "
                "WHERE id = :builder_id AND verification = :current"
            ),
            {"status": status, "builder_id": int(row["id"]), "current": current},
        )
    if result.rowcount == 0:
        db.rollback()
        raise AuthError(409, "verification_changed", "This verification changed. Refresh and try again.")
    record_user_audit(db, actor, "Builder verification → " + status, str(row["name"] or seed_key))
    db.commit()
    return load_admin_verifications(db)


def admin_document_file(db: Session, seed_key: str, kind: str):
    if kind not in DOC_KINDS:
        raise AuthError(404, "not_found", "That document was not found.")
    relative = db.execute(
        text(
            "SELECT d.file_path FROM builder_documents AS d "
            "INNER JOIN builders AS b ON b.id = d.builder_id "
            "WHERE b.seed_key = :seed_key AND d.kind = :kind"
        ),
        {"seed_key": seed_key, "kind": kind},
    ).scalar()
    return document_file(relative)
