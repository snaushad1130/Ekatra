"""Load and save one builder company's verification profile."""

import re
from datetime import datetime, timedelta, timezone

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.audit import record_user_audit
from app.core.errors import AuthError
from app.modules.catalog.builder_portal import ensure_builder
from app.modules.catalog.logos import (
    DOC_KINDS,
    document_file,
    logo_file,
    require_document,
    require_logo,
    save_document,
    save_logo,
)
from app.modules.catalog.schemas import BuilderProfileIn
from app.modules.identity.models import User

PROFILE_LIMIT = 10
UPLOAD_LIMIT = 10
CREATE_WINDOW = timedelta(minutes=15)
OPEN_STATUS = ("Pending", "Not submitted", "Rejected", "Additional information required")
LOCKED = ("Submitted", "Under review", "Approved")
_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def shown_status(value: str) -> str:
    if value in ("", "Pending"):
        return "Not submitted"
    return value


def _charge(db: Session, table: str, user_id: int, ip: str, limit: int, message: str) -> None:
    since = _utcnow() - CREATE_WINDOW
    attempts = db.execute(
        text(
            f"SELECT COUNT(*) AS total FROM {table} "
            "WHERE user_id = :user_id AND created_at >= :since"
        ),
        {"user_id": user_id, "since": since},
    ).scalar()
    if attempts is not None and int(attempts) >= limit:
        raise AuthError(429, "rate_limited", message)
    db.execute(
        text(
            f"INSERT INTO {table} (user_id, ip, created_at) "
            "VALUES (:user_id, :ip, :created_at)"
        ),
        {"user_id": user_id, "ip": (ip or "unknown")[:64], "created_at": _utcnow()},
    )
    db.commit()


def _builder_status(db: Session, builder_id: int) -> str:
    status = db.execute(
        text("SELECT verification FROM builders WHERE id = :builder_id"),
        {"builder_id": builder_id},
    ).scalar()
    return str(status or "")


def profile_payload(db: Session, builder_id: int) -> dict:
    row = db.execute(
        text(
            "SELECT name, contact_name, business_email, business_phone, address, website, "
            "cin, rera_no, gstin, verification, logo_path, profile_saved, rejection_reason "
            "FROM builders WHERE id = :builder_id"
        ),
        {"builder_id": builder_id},
    ).mappings().one()
    documents = db.execute(
        text(
            "SELECT kind, file_name, status FROM builder_documents "
            "WHERE builder_id = :builder_id ORDER BY id"
        ),
        {"builder_id": builder_id},
    ).mappings()
    shown = shown_status(str(row["verification"] or ""))
    return {
        "name": str(row["name"] or ""),
        "contact": str(row["contact_name"] or ""),
        "email": str(row["business_email"] or ""),
        "phone": str(row["business_phone"] or ""),
        "address": str(row["address"] or ""),
        "website": str(row["website"] or ""),
        "cin": str(row["cin"] or ""),
        "rera": str(row["rera_no"] or ""),
        "gst": str(row["gstin"] or ""),
        "saved": bool(row["profile_saved"]),
        "verification": shown,
        "rejection_reason": str(row["rejection_reason"] or "") if shown == "Rejected" else "",
        "logo": bool(row["logo_path"]),
        "documents": [
            {"kind": str(item["kind"]), "name": str(item["file_name"]), "status": str(item["status"])}
            for item in documents
        ],
    }


def load_builder_profile(db: Session, user: User) -> dict:
    return profile_payload(db, ensure_builder(db, user))


def _phone(value: str) -> str:
    trimmed = (value or "").strip()
    digits = re.sub(r"\D", "", trimmed)
    if len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if len(digits) != 10 or len(trimmed) > 32:
        raise AuthError(422, "invalid_phone", "Enter a 10-digit mobile number.")
    return trimmed


def _email(value: str) -> str:
    trimmed = (value or "").strip()
    if not _EMAIL.fullmatch(trimmed) or len(trimmed) > 255:
        raise AuthError(422, "invalid_profile", "Enter a valid email address.")
    return trimmed


def _text_field(value: str, limit: int, message: str, required: bool) -> str:
    trimmed = (value or "").strip()
    if required and not trimmed:
        raise AuthError(422, "invalid_profile", message)
    if len(trimmed) > limit:
        raise AuthError(422, "invalid_profile", message)
    return trimmed


def save_builder_profile(db: Session, user: User, data: BuilderProfileIn, ip: str) -> dict:
    name = _text_field(data.name, 160, "Enter the company name.", True)
    contact = _text_field(data.contact, 120, "Enter the contact person.", True)
    email = _email(data.email)
    phone = _phone(data.phone)
    address = _text_field(data.address, 200, "Enter the registered address.", True)
    website = _text_field(data.website, 160, "Enter a shorter website.", False)
    cin = _text_field(data.cin, 40, "Enter a shorter registration number.", False)
    rera = _text_field(data.rera, 80, "Enter a shorter RERA number.", False)
    gst = _text_field(data.gst, 20, "Enter a shorter GSTIN.", False)
    _charge(
        db,
        "builder_profile_attempts",
        user.id,
        ip,
        PROFILE_LIMIT,
        "Too many profile saves. Try again later.",
    )
    builder_id = ensure_builder(db, user)
    db.execute(
        text(
            "UPDATE builders SET name = :name, contact_name = :contact, "
            "business_email = :email, business_phone = :phone, address = :address, "
            "website = :website, cin = :cin, rera_no = :rera, gstin = :gst, "
            "profile_saved = 1 WHERE id = :builder_id"
        ),
        {
            "name": name,
            "contact": contact,
            "email": email,
            "phone": phone,
            "address": address,
            "website": website,
            "cin": cin,
            "rera": rera,
            "gst": gst,
            "builder_id": builder_id,
        },
    )
    db.commit()
    return profile_payload(db, builder_id)


def _require_open(status: str) -> None:
    if status in LOCKED:
        raise AuthError(422, "invalid_status", "This verification can no longer be changed.")


def store_builder_logo(db: Session, user: User, payload: bytes, ip: str) -> dict:
    builder_id = ensure_builder(db, user)
    _require_open(_builder_status(db, builder_id))
    require_logo(payload)
    _charge(
        db,
        "builder_upload_attempts",
        user.id,
        ip,
        UPLOAD_LIMIT,
        "Too many uploads. Try again later.",
    )
    save_logo(builder_id, payload)
    db.execute(
        text("UPDATE builders SET logo_path = NULL WHERE id = :builder_id"),
        {"builder_id": builder_id},
    )
    db.commit()
    return profile_payload(db, builder_id)


def store_builder_document(
    db: Session,
    user: User,
    kind: str,
    payload: bytes,
    original_name: str | None,
    ip: str,
) -> dict:
    if kind not in DOC_KINDS:
        raise AuthError(422, "invalid_document", "That document is not part of this form.")
    builder_id = ensure_builder(db, user)
    _require_open(_builder_status(db, builder_id))
    require_document(kind, payload)
    _charge(
        db,
        "builder_upload_attempts",
        user.id,
        ip,
        UPLOAD_LIMIT,
        "Too many uploads. Try again later.",
    )
    relative, file_name = save_document(builder_id, kind, payload, original_name)
    db.execute(
        text(
            "INSERT INTO builder_documents (builder_id, kind, file_name, file_path, status) "
            "VALUES (:builder_id, :kind, :file_name, :file_path, 'Pending') "
            "ON DUPLICATE KEY UPDATE file_name = VALUES(file_name), "
            "file_path = VALUES(file_path), status = 'Pending'"
        ),
        {
            "builder_id": builder_id,
            "kind": kind,
            "file_name": file_name,
            "file_path": relative,
        },
    )
    db.commit()
    return profile_payload(db, builder_id)


def submit_builder_verification(db: Session, user: User, ip: str) -> dict:
    builder_id = ensure_builder(db, user)
    status = _builder_status(db, builder_id)
    if status in ("Under review", "Approved"):
        raise AuthError(422, "invalid_status", "This verification can no longer be changed.")
    if status == "Submitted":
        return profile_payload(db, builder_id)
    if status not in OPEN_STATUS:
        raise AuthError(422, "invalid_status", "This verification can no longer be changed.")
    row = db.execute(
        text("SELECT cin FROM builders WHERE id = :builder_id"),
        {"builder_id": builder_id},
    ).one()
    if not str(row[0] or "").strip():
        raise AuthError(422, "invalid_profile", "Enter your business registration number.")
    stored = db.execute(
        text("SELECT kind FROM builder_documents WHERE builder_id = :builder_id"),
        {"builder_id": builder_id},
    ).scalars()
    if set(stored) != set(DOC_KINDS):
        raise AuthError(422, "invalid_document", "Upload all required documents before submitting.")
    _charge(
        db,
        "builder_profile_attempts",
        user.id,
        ip,
        PROFILE_LIMIT,
        "Too many profile saves. Try again later.",
    )
    result = db.execute(
        text(
            "UPDATE builders SET verification = 'Submitted', rejection_reason = '', "
            "rejected_at = NULL "
            "WHERE id = :builder_id AND verification = :status"
        ),
        {"builder_id": builder_id, "status": status},
    )
    if result.rowcount == 0:
        db.rollback()
        raise AuthError(409, "profile_changed", "This verification changed. Refresh and try again.")
    db.execute(
        text(
            "UPDATE builder_documents SET status = 'Submitted' WHERE builder_id = :builder_id"
        ),
        {"builder_id": builder_id},
    )
    record_user_audit(db, user, "Submitted verification", user.company or "Builder")
    db.commit()
    return profile_payload(db, builder_id)


def builder_logo_file(db: Session, user: User):
    builder_id = ensure_builder(db, user)
    relative = db.execute(
        text("SELECT logo_path FROM builders WHERE id = :builder_id"),
        {"builder_id": builder_id},
    ).scalar()
    return logo_file(relative)


def builder_document_file(db: Session, user: User, kind: str):
    if kind not in DOC_KINDS:
        raise AuthError(404, "not_found", "That document was not found.")
    builder_id = ensure_builder(db, user)
    relative = db.execute(
        text(
            "SELECT file_path FROM builder_documents "
            "WHERE builder_id = :builder_id AND kind = :kind"
        ),
        {"builder_id": builder_id, "kind": kind},
    ).scalar()
    return document_file(relative)
