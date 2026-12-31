"""Admin list of buyer accounts, and deactivating one."""

from datetime import datetime, timezone

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.audit import record_user_audit
from app.core.errors import AuthError

LIST_LIMIT = 50


def _when(value) -> str:
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.isoformat(sep=" ")
    return str(value)


def load_admin_buyers(db: Session) -> dict:
    rows = db.execute(
        text(
            "SELECT u.id, u.name, u.email, u.phone, u.created_at, u.deactivated_at, p.city, "
            "(SELECT COUNT(*) FROM group_members AS m WHERE m.user_id = u.id) AS groups_joined "
            "FROM users AS u "
            "LEFT JOIN buyer_profiles AS p ON p.user_id = u.id "
            "WHERE u.role = 'buyer' "
            "ORDER BY u.id DESC "
            "LIMIT :row_limit"
        ),
        {"row_limit": LIST_LIMIT},
    ).mappings()
    return {
        "buyers": [
            {
                "id": str(row["id"]),
                "name": str(row["name"] or ""),
                "email": str(row["email"] or ""),
                "phone": str(row["phone"] or ""),
                "city": str(row["city"] or ""),
                "verified": True,
                "groups": int(row["groups_joined"] or 0),
                "joined": _when(row["created_at"]),
                "status": "Deactivated" if row["deactivated_at"] is not None else "Active",
            }
            for row in rows
        ]
    }


def set_buyer_status(db: Session, user_id: int, status: str, actor=None) -> dict:
    if status not in ("Active", "Deactivated"):
        raise AuthError(422, "invalid_status", "That status is not available.")
    row = db.execute(
        text("SELECT id, role, deactivated_at FROM users WHERE id = :user_id"),
        {"user_id": user_id},
    ).mappings().first()
    if row is None or str(row["role"] or "") != "buyer":
        raise AuthError(404, "not_found", "That buyer was not found.")
    turning_off = status == "Deactivated"
    already = (row["deactivated_at"] is not None) == turning_off
    if not already:
        result = db.execute(
            text(
                "UPDATE users SET deactivated_at = :deactivated_at "
                "WHERE id = :user_id AND role = 'buyer' "
                "AND deactivated_at IS " + ("NULL" if turning_off else "NOT NULL")
            ),
            {
                "deactivated_at": datetime.now(timezone.utc).replace(tzinfo=None) if turning_off else None,
                "user_id": user_id,
            },
        )
        if result.rowcount == 0:
            db.rollback()
            raise AuthError(409, "account_changed", "This account changed. Refresh and try again.")
        record_user_audit(db, actor, "Account → " + status, "Buyer account")
        db.commit()
    return load_admin_buyers(db)
