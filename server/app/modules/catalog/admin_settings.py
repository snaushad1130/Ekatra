"""Admin load and save of the stored platform settings row."""

from decimal import Decimal, InvalidOperation

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.audit import record_user_audit
from app.core.db import call_procedure
from app.core.errors import AuthError


def _flag(value) -> bool:
    return bool(int(value or 0))


def _fee(value) -> float:
    if value is None or value == "":
        return 0.0
    return float(value)


def _payload(row: dict | None) -> dict:
    if row is None:
        return {"settings": None}
    return {
        "settings": {
            "max_group_days": int(row["max_group_days"] or 0),
            "min_tier_gap": int(row["min_tier_gap"] or 0),
            "require_phone": _flag(row["require_phone"]),
            "auto_expire": _flag(row["auto_expire"]),
            "moderation": _flag(row["moderation"]),
            "platform_fee": _fee(row["platform_fee"]),
            "gst_residential_uc": _fee(row.get("gst_residential_uc")),
            "gst_other_uc": _fee(row.get("gst_other_uc")),
            "gst_ready": _fee(row.get("gst_ready")),
            "stamp_duty_pct": _fee(row.get("stamp_duty_pct")),
            "disclaimer": str(row["disclaimer"] or ""),
            "support_email": str(row.get("support_email") or ""),
            "support_phone": str(row.get("support_phone") or ""),
            "support_hours": str(row.get("support_hours") or ""),
            "support_address": str(row.get("support_address") or ""),
        }
    }


def read_platform_settings(db: Session) -> dict | None:
    rows = call_procedure(db, "get_platform_settings")
    return rows[0] if rows else None


def load_admin_settings(db: Session) -> dict:
    return _payload(read_platform_settings(db))


def save_admin_settings(db: Session, data, actor=None) -> dict:
    disclaimer = (data.disclaimer or "").strip()
    if len(disclaimer) < 1 or len(disclaimer) > 500:
        raise AuthError(422, "invalid_disclaimer", "Enter the group page disclaimer.")
    try:
        fee = Decimal(str(data.platform_fee))
    except (InvalidOperation, ValueError):
        raise AuthError(422, "invalid_fee", "Enter a platform fee from 0 to 100.")
    if fee < 0 or fee > 100:
        raise AuthError(422, "invalid_fee", "Enter a platform fee from 0 to 100.")
    try:
        gst_residential = Decimal(str(data.gst_residential_uc))
        gst_other = Decimal(str(data.gst_other_uc))
        gst_ready = Decimal(str(data.gst_ready))
        stamp_duty = Decimal(str(data.stamp_duty_pct))
    except (InvalidOperation, ValueError):
        raise AuthError(422, "invalid_rate", "Enter GST and stamp-duty rates from 0 to 100.")
    for rate in (gst_residential, gst_other, gst_ready, stamp_duty):
        if rate < 0 or rate > 100:
            raise AuthError(422, "invalid_rate", "Enter GST and stamp-duty rates from 0 to 100.")
    if data.max_group_days < 1 or data.max_group_days > 365:
        raise AuthError(422, "invalid_duration", "Enter a maximum group duration from 1 to 365 days.")
    if data.min_tier_gap < 1 or data.min_tier_gap > 50:
        raise AuthError(422, "invalid_tier_gap", "Enter a minimum buyer gap from 1 to 50.")
    current = read_platform_settings(db)
    if current is None:
        raise AuthError(404, "not_found", "No platform settings stored yet.")
    db.execute(
        text(
            "UPDATE platform_settings SET "
            "max_group_days = :max_group_days, min_tier_gap = :min_tier_gap, "
            "require_phone = :require_phone, auto_expire = :auto_expire, "
            "moderation = :moderation, platform_fee = :platform_fee, "
            "gst_residential_uc = :gst_residential_uc, gst_other_uc = :gst_other_uc, "
            "gst_ready = :gst_ready, stamp_duty_pct = :stamp_duty_pct, "
            "disclaimer = :disclaimer, support_email = :support_email, "
            "support_phone = :support_phone, support_hours = :support_hours, "
            "support_address = :support_address, updated_at = CURRENT_TIMESTAMP "
            "WHERE id = 1"
        ),
        {
            "max_group_days": data.max_group_days,
            "min_tier_gap": data.min_tier_gap,
            "require_phone": 1 if data.require_phone else 0,
            "auto_expire": 1 if data.auto_expire else 0,
            "moderation": 1 if data.moderation else 0,
            "platform_fee": fee,
            "gst_residential_uc": gst_residential,
            "gst_other_uc": gst_other,
            "gst_ready": gst_ready,
            "stamp_duty_pct": stamp_duty,
            "disclaimer": disclaimer,
            "support_email": (data.support_email or "").strip()[:255],
            "support_phone": (data.support_phone or "").strip()[:32],
            "support_hours": (data.support_hours or "").strip()[:120],
            "support_address": (data.support_address or "").strip()[:200],
        },
    )
    record_user_audit(db, actor, "Updated platform settings", "Platform settings")
    db.commit()
    return load_admin_settings(db)
