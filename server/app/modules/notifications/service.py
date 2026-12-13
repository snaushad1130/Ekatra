import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AuthError
from app.core.logging import get_logger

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


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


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
