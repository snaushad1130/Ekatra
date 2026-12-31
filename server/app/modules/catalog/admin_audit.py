from datetime import datetime

from sqlalchemy.orm import Session

from app.core.db import call_procedure

LIST_LIMIT = 50


def _when(value) -> str:
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d %H:%M")
    text = "" if value is None else str(value)
    return text[:16]


def load_admin_audit(db: Session, query: str = "") -> dict:
    rows = call_procedure(
        db,
        "list_admin_audit",
        {"search_text": (query or "").strip()[:160], "row_limit": LIST_LIMIT},
    )
    return {
        "events": [
            {
                "id": str(row["id"]),
                "t": _when(row["created_at"]),
                "actor": str(row["actor_label"] or ""),
                "action": str(row["action"] or ""),
                "target": str(row["target"] or ""),
            }
            for row in rows
        ]
    }
