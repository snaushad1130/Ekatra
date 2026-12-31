import re
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.db import call_procedure
from app.core.errors import AuthError
from app.core.logging import get_logger
from app.modules.identity.models import User

log = get_logger(__name__)

TOPICS = {
    "Buying a property",
    "A group I joined",
    "Listing as a builder",
    "Report a concern",
    "Other",
}
WINDOW = timedelta(minutes=15)
MAX_ATTEMPTS = 5
MAX_SENDS = 5
BATCH = 20
NOTE_LIMIT = 50
TEMPLATE_LIMIT = 50
_BUYER_NOTE_KEY = re.compile(r"^(join|visit|booking|enquiry|complaint):[1-9][0-9]{0,17}$")
_ADMIN_NOTE_KEY = re.compile(r"^(verification|listing|complaint):[1-9][0-9]{0,17}$")


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _note_time(value) -> str:
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.isoformat(sep=" ")
    return str(value)


def _note_rows(rows: list[dict]) -> list[dict]:
    return [
        {
            "id": str(row["source_key"]),
            "title": str(row["title"]),
            "body": str(row["body"] or ""),
            "created_at": _note_time(row["created_at"]),
            "icon": str(row["icon_name"]),
            "page": str(row["page_name"]),
            "page_id": str(row["page_id"] or ""),
            "read": bool(row["is_read"]),
        }
        for row in rows
    ]


def list_notification_templates(db: Session) -> dict:
    rows = db.execute(
        text(
            "SELECT template_key, title, body "
            "FROM notification_templates "
            "ORDER BY sort_order, id "
            "LIMIT :row_limit"
        ),
        {"row_limit": TEMPLATE_LIMIT},
    ).mappings().all()
    return {
        "templates": [
            {
                "id": str(row["template_key"]),
                "title": str(row["title"]),
                "body": str(row["body"]),
            }
            for row in rows
        ]
    }


def list_buyer_notifications(db: Session, user_id: int) -> list[dict]:
    rows = call_procedure(
        db,
        "list_buyer_notifications",
        {"reader_id": user_id, "row_limit": NOTE_LIMIT},
    )
    return _note_rows(rows)


def load_buyer_notifications(db: Session, user: User) -> dict:
    return {"notifications": list_buyer_notifications(db, user.id)}


def list_admin_notifications(db: Session, user_id: int) -> list[dict]:
    rows = call_procedure(
        db,
        "list_admin_notifications",
        {"reader_id": user_id, "row_limit": NOTE_LIMIT},
    )
    return _note_rows(rows)


def load_admin_notifications(db: Session, user: User) -> dict:
    return {"notifications": list_admin_notifications(db, user.id)}


def _mark_notifications(db: Session, user: User, keys: list[str], pattern, loader) -> dict:
    chosen = []
    for key in keys:
        if pattern.fullmatch(key or "") and key not in chosen:
            chosen.append(key)
        if len(chosen) == NOTE_LIMIT:
            break
    allowed = {row["id"] for row in loader(db, user.id)}
    for key in chosen:
        if key not in allowed:
            continue
        db.execute(
            text(
                "INSERT IGNORE INTO notification_reads (user_id, source_key) "
                "VALUES (:user_id, :source_key)"
            ),
            {"user_id": user.id, "source_key": key},
        )
    db.commit()
    return {"notifications": loader(db, user.id)}


def mark_buyer_notifications(db: Session, user: User, keys: list[str]) -> dict:
    return _mark_notifications(db, user, keys, _BUYER_NOTE_KEY, list_buyer_notifications)


def mark_admin_notifications(db: Session, user: User, keys: list[str]) -> dict:
    return _mark_notifications(db, user, keys, _ADMIN_NOTE_KEY, list_admin_notifications)


def submit_contact(db: Session, data, ip: str) -> None:
    settings = get_settings()
    if not settings.contact_to_email:
        raise AuthError(503, "mail_not_configured", "Contact email is not configured yet.")
    topic = data.topic.strip()
    if topic not in TOPICS:
        raise AuthError(422, "invalid_topic", "Choose a topic from the list.")
    body = data.message.strip()
    if len(body) < 10:
        raise AuthError(422, "invalid_message", "Please add a few more details (10+ characters).")
    since = _utcnow() - WINDOW
    count = db.execute(
        text(
            "SELECT COUNT(*) AS total FROM enquiry_attempts "
            "WHERE ip = :ip AND created_at >= :since"
        ),
        {"ip": ip or "unknown", "since": since},
    ).scalar()
    if count is not None and int(count) >= MAX_ATTEMPTS:
        log.warning(
            "contact rate limited",
            extra={"source": "api", "request_id": "-", "route": "/api/v1/contact", "status": 429, "duration_ms": "-", "user_id": "-"},
        )
        raise AuthError(429, "rate_limited", "Too many messages. Try again later.")
    now = _utcnow()
    db.execute(
        text("INSERT INTO enquiry_attempts (ip, created_at) VALUES (:ip, :created_at)"),
        {"ip": ip or "unknown", "created_at": now},
    )
    db.execute(
        text(
            "INSERT INTO contact_messages (sender_name, sender_email, topic, body, created_at) "
            "VALUES (:name, :email, :topic, :body, :created_at)"
        ),
        {
            "name": data.name.strip(),
            "email": str(data.email).strip().lower(),
            "topic": topic,
            "body": body,
            "created_at": now,
        },
    )
    message_id = db.execute(text("SELECT LAST_INSERT_ID()")).scalar()
    db.execute(
        text(
            "INSERT INTO notification_outbox (kind, contact_message_id, status, attempts, created_at) "
            "VALUES ('contact', :message_id, 'pending', 0, :created_at)"
        ),
        {"message_id": message_id, "created_at": now},
    )
    db.commit()


def _send(settings, row: dict) -> None:
    message = EmailMessage()
    message["Subject"] = f"Ekatra contact: {row['topic']}"
    message["From"] = settings.smtp_from
    message["To"] = settings.contact_to_email
    message["Reply-To"] = row["sender_email"]
    message.set_content(
        f"Name: {row['sender_name']}\n"
        f"Email: {row['sender_email']}\n"
        f"Topic: {row['topic']}\n\n"
        f"{row['body']}"
    )
    if settings.smtp_port == 465:
        smtp = smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=20)
    else:
        smtp = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20)
    try:
        smtp.ehlo()
        if settings.smtp_port != 465:
            smtp.starttls()
            smtp.ehlo()
        if settings.smtp_username:
            smtp.login(settings.smtp_username, settings.smtp_password)
        smtp.send_message(message)
    finally:
        smtp.quit()


def _send_reset(settings, to_email: str, link: str) -> None:
    message = EmailMessage()
    message["Subject"] = "Reset your Ekatra password"
    message["From"] = settings.smtp_from
    message["To"] = to_email
    message.set_content(
        "Use this link within 10 minutes to set a new password.\n\n"
        f"{link}\n\n"
        "If you did not ask for a reset, you can ignore this message."
    )
    if settings.smtp_port == 465:
        smtp = smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=20)
    else:
        smtp = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20)
    try:
        smtp.ehlo()
        if settings.smtp_port != 465:
            smtp.starttls()
            smtp.ehlo()
        if settings.smtp_username:
            smtp.login(settings.smtp_username, settings.smtp_password)
        smtp.send_message(message)
    finally:
        smtp.quit()


def deliver_reset_mail(db: Session) -> str:
    settings = get_settings()
    if not (settings.smtp_host and settings.smtp_from and settings.site_url):
        return "not_configured"
    now = _utcnow()
    db.execute(
        text(
            "UPDATE password_reset_mail AS m "
            "INNER JOIN password_reset_tokens AS t ON t.id = m.token_id "
            "SET m.send_token = NULL, m.status = 'cancelled' "
            "WHERE m.status = 'pending' AND (t.used_at IS NOT NULL OR t.expires_at <= :now)"
        ),
        {"now": now},
    )
    db.commit()
    rows = db.execute(
        text(
            "SELECT m.id, m.attempts, m.send_token, u.email "
            "FROM password_reset_mail AS m "
            "INNER JOIN password_reset_tokens AS t ON t.id = m.token_id "
            "INNER JOIN users AS u ON u.id = t.user_id "
            "WHERE m.status = 'pending' AND m.attempts < :max_sends "
            "AND m.send_token IS NOT NULL AND t.used_at IS NULL AND t.expires_at > :now "
            "ORDER BY m.id "
            "LIMIT :batch"
        ),
        {"max_sends": MAX_SENDS, "batch": BATCH, "now": now},
    ).mappings().all()
    sent = 0
    failed = 0
    site = settings.site_url.rstrip("/")
    for row in rows:
        token = str(row["send_token"] or "")
        try:
            _send_reset(settings, str(row["email"]), f"{site}/?reset={token}")
        except Exception:
            failed += 1
            attempts = int(row["attempts"]) + 1
            db.execute(
                text(
                    "UPDATE password_reset_mail "
                    "SET attempts = :attempts, status = :status "
                    "WHERE id = :id"
                ),
                {
                    "attempts": attempts,
                    "status": "failed" if attempts >= MAX_SENDS else "pending",
                    "id": row["id"],
                },
            )
        else:
            sent += 1
            db.execute(
                text(
                    "UPDATE password_reset_mail "
                    "SET status = 'sent', sent_at = :sent_at, send_token = NULL "
                    "WHERE id = :id"
                ),
                {"sent_at": now, "id": row["id"]},
            )
        db.commit()
    return f"sent={sent} failed={failed}"


def deliver_contact_mail(db: Session) -> str:
    settings = get_settings()
    if not (settings.contact_to_email and settings.smtp_host and settings.smtp_from):
        return "not_configured"
    rows = db.execute(
        text(
            "SELECT o.id, o.attempts, m.sender_name, m.sender_email, m.topic, m.body "
            "FROM notification_outbox AS o "
            "INNER JOIN contact_messages AS m ON m.id = o.contact_message_id "
            "WHERE o.kind = 'contact' AND o.status = 'pending' AND o.attempts < :max_sends "
            "ORDER BY o.id "
            "LIMIT :batch"
        ),
        {"max_sends": MAX_SENDS, "batch": BATCH},
    ).mappings().all()
    sent = 0
    failed = 0
    now = _utcnow()
    for row in rows:
        try:
            _send(settings, row)
        except Exception:
            failed += 1
            attempts = int(row["attempts"]) + 1
            db.execute(
                text(
                    "UPDATE notification_outbox "
                    "SET attempts = :attempts, status = :status "
                    "WHERE id = :id"
                ),
                {
                    "attempts": attempts,
                    "status": "failed" if attempts >= MAX_SENDS else "pending",
                    "id": row["id"],
                },
            )
        else:
            sent += 1
            db.execute(
                text(
                    "UPDATE notification_outbox SET status = 'sent', sent_at = :sent_at WHERE id = :id"
                ),
                {"sent_at": now, "id": row["id"]},
            )
        db.commit()
    return f"sent={sent} failed={failed}"
