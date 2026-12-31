import secrets
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import record_user_audit
from app.core.errors import AuthError
from app.modules.identity.models import User

LIST_LIMIT = 50
ATTEMPT_LIMIT = 10
ATTEMPT_WINDOW = timedelta(minutes=15)
OPEN_STATUS = "Open ticket"
STATUSES = (OPEN_STATUS, "Investigating", "Escalated", "Resolved")
PRIORITIES = ("High", "Medium", "Low")

_COLUMNS = (
    "SELECT c.seed_key, c.raised_by, c.against_text, c.subject, c.details, "
    "c.priority, c.status, c.created_at "
    "FROM complaints AS c "
)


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


def _payload(row) -> dict:
    return {
        "id": _text(row["seed_key"]),
        "by": _text(row["raised_by"]),
        "against": _text(row["against_text"]),
        "subject": _text(row["subject"]),
        "details": _text(row["details"]),
        "priority": _text(row["priority"]),
        "status": _text(row["status"]),
        "date": _day(row["created_at"]),
    }


def _charge(db: Session, user_id: int | None, ip: str) -> None:
    since = _utcnow() - ATTEMPT_WINDOW
    address = (ip or "unknown")[:64]
    by_ip = db.execute(
        text(
            "SELECT COUNT(*) AS total FROM complaint_attempts "
            "WHERE ip = :ip AND created_at >= :since"
        ),
        {"ip": address, "since": since},
    ).scalar()
    by_user = 0
    if user_id is not None:
        by_user = db.execute(
            text(
                "SELECT COUNT(*) AS total FROM complaint_attempts "
                "WHERE user_id = :user_id AND created_at >= :since"
            ),
            {"user_id": user_id, "since": since},
        ).scalar() or 0
    if (by_ip is not None and int(by_ip) >= ATTEMPT_LIMIT) or int(by_user) >= ATTEMPT_LIMIT:
        raise AuthError(429, "rate_limited", "Too many complaints. Try again later.")
    db.execute(
        text(
            "INSERT INTO complaint_attempts (user_id, ip, created_at) "
            "VALUES (:user_id, :ip, :created_at)"
        ),
        {"user_id": user_id, "ip": address, "created_at": _utcnow()},
    )


def raise_complaint(db: Session, user: User | None, data, ip: str) -> dict:
    raised_by = user.name.strip() if user is not None else data.name.strip()
    if not raised_by:
        raise AuthError(422, "invalid_name", "Please enter your name.")
    if data.priority not in PRIORITIES:
        raise AuthError(422, "invalid_priority", "Choose a priority from the list.")
    against = data.against.strip()
    subject = data.subject.strip()
    details = data.details.strip()
    if len(against) < 1 or len(subject) < 1 or len(details) < 10:
        raise AuthError(422, "invalid_complaint", "Please complete the complaint.")
    _charge(db, None if user is None else user.id, ip)
    seed_key = "c" + secrets.token_hex(4)
    try:
        db.execute(
            text(
                "INSERT INTO complaints ("
                "seed_key, user_id, raised_by, against_text, subject, details, "
                "priority, status, created_at"
                ") VALUES ("
                ":seed_key, :user_id, :raised_by, :against_text, :subject, :details, "
                ":priority, :status, :created_at"
                ")"
            ),
            {
                "seed_key": seed_key,
                "user_id": None if user is None else user.id,
                "raised_by": raised_by[:120],
                "against_text": against[:160],
                "subject": subject[:160],
                "details": details[:2000],
                "priority": data.priority,
                "status": OPEN_STATUS,
                "created_at": _utcnow(),
            },
        )
        record_user_audit(db, user, "Complaint raised", seed_key + " · " + subject)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AuthError(409, "complaint_exists", "Could not store that complaint. Try again.")
    stored = db.execute(
        text(_COLUMNS + "WHERE c.seed_key = :seed_key"),
        {"seed_key": seed_key},
    ).mappings().first()
    return {"complaint": _payload(stored)}


def load_own_complaints(db: Session, user: User) -> dict:
    rows = db.execute(
        text(_COLUMNS + "WHERE c.user_id = :user_id ORDER BY c.id DESC LIMIT :row_limit"),
        {"user_id": user.id, "row_limit": LIST_LIMIT},
    ).mappings()
    return {"complaints": [_payload(row) for row in rows]}


def load_admin_complaints(db: Session) -> dict:
    rows = db.execute(
        text(_COLUMNS + "ORDER BY c.id DESC LIMIT :row_limit"),
        {"row_limit": LIST_LIMIT},
    ).mappings()
    return {"complaints": [_payload(row) for row in rows]}


def set_complaint_status(db: Session, seed_key: str, status: str, actor=None) -> dict:
    if status not in STATUSES or status == OPEN_STATUS:
        raise AuthError(422, "invalid_status", "Choose a status from the list.")
    if not seed_key.isalnum() or len(seed_key) > 16:
        raise AuthError(404, "not_found", "That complaint was not found.")
    found = db.execute(
        text("SELECT id FROM complaints WHERE seed_key = :seed_key"),
        {"seed_key": seed_key},
    ).scalar()
    if found is None:
        raise AuthError(404, "not_found", "That complaint was not found.")
    db.execute(
        text("UPDATE complaints SET status = :status WHERE seed_key = :seed_key"),
        {"status": status, "seed_key": seed_key},
    )
    record_user_audit(db, actor, "Complaint → " + status, seed_key)
    db.commit()
    return load_admin_complaints(db)
