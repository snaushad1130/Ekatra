from sqlalchemy import text
from sqlalchemy.orm import Session


def actor_label(role: str | None, company: str | None = None) -> str:
    if role == "admin":
        return "Admin"
    if role == "builder":
        name = (company or "").strip()
        return name[:160] if name else "Builder"
    if role == "buyer":
        return "Buyer"
    return "Guest"


def record_audit(
    db: Session,
    action: str,
    target: str,
    user_id: int | None = None,
    role: str | None = None,
    company: str | None = None,
) -> None:
    label = actor_label(role, company)
    if user_id is not None and not role:
        row = db.execute(
            text("SELECT role, company FROM users WHERE id = :user_id"),
            {"user_id": user_id},
        ).mappings().first()
        if row is not None:
            label = actor_label(str(row["role"] or ""), str(row["company"] or ""))
    db.execute(
        text(
            "INSERT INTO audit_events (actor_user_id, actor_label, action, target, created_at) "
            "VALUES (:actor_user_id, :actor_label, :action, :target, CURRENT_TIMESTAMP)"
        ),
        {
            "actor_user_id": user_id,
            "actor_label": label[:160],
            "action": (action or "")[:80],
            "target": (target or "")[:240],
        },
    )


def record_user_audit(db: Session, user, action: str, target: str) -> None:
    if user is None:
        record_audit(db, action, target)
        return
    record_audit(
        db,
        action,
        target,
        user_id=user.id,
        role=user.role,
        company=user.company,
    )
