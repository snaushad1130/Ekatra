import re
import secrets
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import record_audit
from app.core.db import call_procedure
from app.core.errors import AuthError

VISIT_LIMIT = 50
ATTEMPT_LIMIT = 5
ATTEMPT_WINDOW = timedelta(minutes=15)
DATE_SPAN = 10
SLOTS = (
    "10:30 AM",
    "11:30 AM",
    "12:00 PM",
    "03:00 PM",
    "04:00 PM",
    "05:00 PM",
)
UPCOMING = ("Requested", "Confirmed", "Rescheduled")


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _text(value) -> str:
    return "" if value is None else str(value)


def _day(value) -> str:
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    return _text(value)[:10]


def _require_day(value: str) -> date:
    try:
        parsed = date.fromisoformat(value)
    except ValueError:
        raise AuthError(422, "invalid_date", "Choose a date from the next 10 days.") from None
    if parsed.weekday() == 6:
        raise AuthError(422, "sunday_unavailable", "Sundays are unavailable for this project.")
    today = date.today()
    last = today + timedelta(days=DATE_SPAN - 1)
    if parsed < today or parsed > last:
        raise AuthError(422, "invalid_date", "Choose a date from the next 10 days.")
    return parsed


def _require_slot(slot: str) -> str:
    if slot not in SLOTS:
        raise AuthError(422, "invalid_slot", "Choose one of the available times.")
    return slot


def list_visits(db: Session, user_id: int) -> list[dict]:
    rows = call_procedure(db, "list_buyer_visits", {"user_id": user_id, "row_limit": VISIT_LIMIT})
    return [
        {
            "id": str(row["id"]),
            "property_id": _text(row["seed_key"]),
            "property_title": _text(row["title"]),
            "project_name": _text(row["project_name"]),
            "locality": _text(row["locality"]),
            "city": _text(row["city"]),
            "builder_name": _text(row["builder_name"]),
            "date": _day(row["visit_on"]),
            "slot": _text(row["slot"]),
            "status": _text(row["status"]),
            "note": _text(row["note"]),
        }
        for row in rows
    ]


def _charge_attempt(db: Session, user_id: int, ip: str) -> None:
    since = _utcnow() - ATTEMPT_WINDOW
    attempts = db.execute(
        text(
            "SELECT COUNT(*) AS total FROM visit_attempts "
            "WHERE user_id = :user_id AND created_at >= :since"
        ),
        {"user_id": user_id, "since": since},
    ).scalar()
    if attempts is not None and int(attempts) >= ATTEMPT_LIMIT:
        raise AuthError(429, "rate_limited", "Too many visit requests. Try again later.")
    db.execute(
        text(
            "INSERT INTO visit_attempts (user_id, ip, created_at) "
            "VALUES (:user_id, :ip, :created_at)"
        ),
        {"user_id": user_id, "ip": (ip or "unknown")[:64], "created_at": _utcnow()},
    )
    db.commit()


def _lock_buyer(db: Session, user_id: int) -> None:
    db.execute(
        text("SELECT id FROM users WHERE id = :user_id FOR UPDATE"),
        {"user_id": user_id},
    )


def _published_property(db: Session, seed_key: str) -> int:
    property_id = db.execute(
        text(
            "SELECT id FROM properties "
            "WHERE seed_key = :seed_key AND listing_status = 'Published'"
        ),
        {"seed_key": seed_key},
    ).scalar()
    if property_id is None:
        raise AuthError(404, "unknown_property", "That property is not listed.")
    return int(property_id)


def _taken(db: Session, user_id: int, property_id: int, visit_on: date, slot: str, visit_id: int) -> None:
    held = db.execute(
        text(
            "SELECT id FROM site_visits "
            "WHERE user_id = :user_id AND property_id = :property_id "
            "AND visit_on = :visit_on AND slot = :slot "
            "AND status IN ('Requested', 'Confirmed', 'Rescheduled') "
            "AND id <> :visit_id"
        ),
        {
            "user_id": user_id,
            "property_id": property_id,
            "visit_on": visit_on,
            "slot": slot,
            "visit_id": visit_id,
        },
    ).first()
    if held is not None:
        raise AuthError(409, "visit_taken", "You already have a visit at that time.")


def _own_visit(db: Session, user_id: int, visit_id: int) -> dict:
    row = db.execute(
        text(
            "SELECT id, property_id, status FROM site_visits "
            "WHERE id = :visit_id AND user_id = :user_id"
        ),
        {"visit_id": visit_id, "user_id": user_id},
    ).mappings().first()
    if row is None:
        raise AuthError(404, "unknown_visit", "That visit could not be found.")
    return dict(row)


def request_visit(
    db: Session,
    user_id: int,
    seed_key: str,
    day: str,
    slot: str,
    idempotency_key: str,
    ip: str,
) -> list[dict]:
    _charge_attempt(db, user_id, ip)
    visit_on = _require_day(day)
    chosen = _require_slot(slot)
    _lock_buyer(db, user_id)
    try:
        used = db.execute(
            text(
                "SELECT user_id FROM site_visits WHERE idempotency_key = :idempotency_key"
            ),
            {"idempotency_key": idempotency_key},
        ).first()
        if used is not None:
            if int(used[0]) == user_id:
                db.commit()
                return list_visits(db, user_id)
            db.rollback()
            raise AuthError(409, "idempotency_conflict", "That submit was already used.")
        property_id = _published_property(db, seed_key)
        _taken(db, user_id, property_id, visit_on, chosen, 0)
        db.execute(
            text(
                "INSERT INTO site_visits ("
                "user_id, property_id, visit_on, slot, status, note, idempotency_key"
                ") VALUES ("
                ":user_id, :property_id, :visit_on, :slot, 'Requested', '', :idempotency_key"
                ")"
            ),
            {
                "user_id": user_id,
                "property_id": property_id,
                "visit_on": visit_on,
                "slot": chosen,
                "idempotency_key": idempotency_key,
            },
        )
        title = db.execute(
            text("SELECT title FROM properties WHERE id = :property_id"),
            {"property_id": property_id},
        ).scalar()
        record_audit(db, "Site visit requested", str(title or seed_key), user_id=user_id)
        db.commit()
    except AuthError:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        owner = db.execute(
            text(
                "SELECT user_id FROM site_visits WHERE idempotency_key = :idempotency_key"
            ),
            {"idempotency_key": idempotency_key},
        ).first()
        if owner is not None and int(owner[0]) == user_id:
            return list_visits(db, user_id)
        raise AuthError(409, "idempotency_conflict", "That submit was already used.") from None
    return list_visits(db, user_id)


def reschedule_visit(
    db: Session,
    user_id: int,
    visit_id: int,
    day: str,
    slot: str,
) -> list[dict]:
    visit_on = _require_day(day)
    chosen = _require_slot(slot)
    _lock_buyer(db, user_id)
    try:
        row = _own_visit(db, user_id, visit_id)
        if _text(row["status"]) not in UPCOMING:
            raise AuthError(409, "visit_closed", "That visit can no longer be changed.")
        _taken(db, user_id, int(row["property_id"]), visit_on, chosen, visit_id)
        db.execute(
            text(
                "UPDATE site_visits "
                "SET visit_on = :visit_on, slot = :slot, status = 'Rescheduled', "
                "updated_at = :updated_at "
                "WHERE id = :visit_id AND user_id = :user_id"
            ),
            {
                "visit_on": visit_on,
                "slot": chosen,
                "updated_at": _utcnow(),
                "visit_id": visit_id,
                "user_id": user_id,
            },
        )
        record_audit(db, "Site visit changed", str(visit_id), user_id=user_id)
        db.commit()
    except AuthError:
        db.rollback()
        raise
    return list_visits(db, user_id)


def cancel_visit(db: Session, user_id: int, visit_id: int) -> list[dict]:
    _lock_buyer(db, user_id)
    try:
        row = _own_visit(db, user_id, visit_id)
        status = _text(row["status"])
        if status == "Cancelled":
            db.commit()
            return list_visits(db, user_id)
        if status not in UPCOMING:
            raise AuthError(409, "visit_closed", "That visit can no longer be changed.")
        db.execute(
            text(
                "UPDATE site_visits "
                "SET status = 'Cancelled', updated_at = :updated_at "
                "WHERE id = :visit_id AND user_id = :user_id"
            ),
            {"updated_at": _utcnow(), "visit_id": visit_id, "user_id": user_id},
        )
        record_audit(db, "Site visit cancelled", str(visit_id), user_id=user_id)
        db.commit()
    except AuthError:
        db.rollback()
        raise
    return list_visits(db, user_id)


ENQUIRY_LIMIT = 5


def _charge_enquiry(db: Session, user_id: int, ip: str) -> None:
    since = _utcnow() - ATTEMPT_WINDOW
    attempts = db.execute(
        text(
            "SELECT COUNT(*) AS total FROM enquiry_create_attempts "
            "WHERE user_id = :user_id AND created_at >= :since"
        ),
        {"user_id": user_id, "since": since},
    ).scalar()
    if attempts is not None and int(attempts) >= ENQUIRY_LIMIT:
        raise AuthError(429, "rate_limited", "Too many enquiries were sent. Try again later.")
    db.execute(
        text(
            "INSERT INTO enquiry_create_attempts (user_id, ip, created_at) "
            "VALUES (:user_id, :ip, :created_at)"
        ),
        {"user_id": user_id, "ip": (ip or "unknown")[:64], "created_at": _utcnow()},
    )
    db.commit()


def _listing_for_enquiry(db: Session, seed_key: str) -> int:
    row = db.execute(
        text("SELECT id, listing_status FROM properties WHERE seed_key = :seed_key"),
        {"seed_key": seed_key},
    ).mappings().first()
    if row is None:
        raise AuthError(404, "unknown_property", "That property is not listed.")
    if str(row["listing_status"]) != "Published":
        raise AuthError(422, "listing_pending", "This listing is still pending approval.")
    return int(row["id"])


def create_enquiry(
    db: Session, user_id: int, seed_key: str, message: str, idempotency_key: str, ip: str
) -> dict:
    text_value = (message or "").strip()
    if len(text_value) < 8 or len(text_value) > 500:
        raise AuthError(422, "invalid_message", "Please write a short message (8+ characters).")
    if not re.fullmatch(r"[A-Za-z0-9_-]{8,80}", idempotency_key or ""):
        raise AuthError(422, "invalid_key", "That submit could not be saved.")
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,16}", seed_key or ""):
        raise AuthError(404, "unknown_property", "That property is not listed.")
    property_id = _listing_for_enquiry(db, seed_key)
    _charge_enquiry(db, user_id, ip)
    held = db.execute(
        text("SELECT user_id, seed_key FROM buyer_enquiries WHERE idempotency_key = :idempotency_key"),
        {"idempotency_key": idempotency_key},
    ).first()
    if held is not None:
        if int(held[0]) != user_id:
            raise AuthError(409, "idempotency_conflict", "That submit was already used.")
        return {"id": str(held[1])}
    enquiry_key = "q" + secrets.token_hex(4)
    try:
        db.execute(
            text(
                "INSERT INTO buyer_enquiries ("
                "seed_key, user_id, property_id, message, status, follow_up, idempotency_key"
                ") VALUES ("
                ":seed_key, :user_id, :property_id, :message, 'New', '', :idempotency_key"
                ")"
            ),
            {
                "seed_key": enquiry_key,
                "user_id": user_id,
                "property_id": property_id,
                "message": text_value,
                "idempotency_key": idempotency_key,
            },
        )
        title = db.execute(
            text("SELECT title FROM properties WHERE id = :property_id"),
            {"property_id": property_id},
        ).scalar()
        record_audit(db, "Enquiry sent", str(title or seed_key), user_id=user_id)
        db.commit()
    except IntegrityError:
        db.rollback()
        owner = db.execute(
            text(
                "SELECT user_id, seed_key FROM buyer_enquiries "
                "WHERE idempotency_key = :idempotency_key"
            ),
            {"idempotency_key": idempotency_key},
        ).first()
        if owner is None or int(owner[0]) != user_id:
            raise AuthError(409, "idempotency_conflict", "That submit was already used.")
        enquiry_key = str(owner[1])
    return {"id": enquiry_key}
