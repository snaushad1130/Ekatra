import json
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.db import call_procedure
from app.core.errors import AuthError

GROUP_LIMIT = 3
PAGE_SIZE = 12
MEMBER_CAP = 100
LIVE_STATUSES = {
    "Open",
    "Interest received",
    "Minimum target reached",
    "Offer pending builder confirmation",
    "Offer confirmed",
}
TABS = {"live", "done", "mine"}
SORTS = {"progress", "discount", "closing"}
SIZES = {"", "small", "large"}
DISCOUNTS = {3, 5, 7}
CLOSED_STATUSES = {"Draft", "Completed", "Expired", "Cancelled"}
MANUAL_STATUSES = CLOSED_STATUSES | {
    "Offer pending builder confirmation",
    "Offer confirmed",
    "Booking in progress",
}
JOIN_WINDOW = timedelta(minutes=15)
JOIN_LIMIT = 5


def _int(value) -> int:
    return int(value or 0)


def _text(value) -> str:
    return "" if value is None else str(value)


def _day(value) -> str:
    if isinstance(value, date):
        return value.isoformat()
    return _text(value)


def _tiers(value):
    if isinstance(value, str):
        value = json.loads(value)
    return value or []


def _optional_int(value) -> int | None:
    if value is None or value == "":
        return None
    return int(value)


def _campaign_filters(filters: dict, tab: str, user_id: int) -> dict:
    size = filters.get("size") or ""
    if size not in SIZES:
        size = ""
    discount = _optional_int(filters.get("discount"))
    if discount not in DISCOUNTS:
        discount = None
    return {
        "tab_name": tab,
        "user_id": user_id,
        "city_name": (filters.get("city") or "").strip()[:80],
        "builder_key": (filters.get("builder") or "").strip()[:16],
        "category_name": (filters.get("type") or "").strip()[:80],
        "size_key": size,
        "min_discount": discount,
    }


def _count_campaigns(db: Session, params: dict) -> int:
    counted = call_procedure(db, "count_group_campaigns", params)
    return _int(counted[0]["total"]) if counted else 0


def _unfiltered_live(params: dict) -> bool:
    return (
        params["tab_name"] == "live"
        and params["city_name"] == ""
        and params["builder_key"] == ""
        and params["category_name"] == ""
        and params["size_key"] == ""
        and params["min_discount"] is None
    )


def _member_keys(db: Session, user_id: int) -> list[str]:
    rows = db.execute(
        text(
            "SELECT g.seed_key AS seed_key "
            "FROM group_members AS m "
            "INNER JOIN groups AS g ON g.id = m.group_id "
            "WHERE m.user_id = :user_id "
            "ORDER BY g.sort_order"
        ),
        {"user_id": user_id},
    ).mappings()
    return [_text(row["seed_key"]) for row in rows]


def load_group_campaigns(db: Session, filters: dict, user_id: int | None) -> dict:
    tab = filters.get("tab") or "live"
    if tab not in TABS:
        tab = "live"
    sort_key = filters.get("sort") or "progress"
    if sort_key not in SORTS:
        sort_key = "progress"
    offset = _optional_int(filters.get("offset")) or 0
    if offset < 0:
        offset = 0
    if offset > 10000:
        offset = 10000
    member_id = user_id or 0
    params = _campaign_filters(filters, tab, member_id)
    rows = call_procedure(
        db,
        "list_group_campaigns",
        {**params, "sort_key": sort_key, "row_limit": PAGE_SIZE, "row_offset": offset},
    )
    total = _count_campaigns(db, params)
    if _unfiltered_live(params):
        live_total = total
    else:
        live_total = _count_campaigns(db, _campaign_filters({}, "live", 0))
    joined = _member_keys(db, member_id) if member_id else []
    return {
        "total": total,
        "counts": {"live": live_total, "mine": len(joined)},
        "joined": joined,
        "groups": [_group_row(row) for row in rows],
    }


def _approved_price(regular: int, verified: int, tiers: list) -> int:
    reached = -1
    for index, tier in enumerate(tiers):
        if verified >= _int(tier.get("n")):
            reached = index
    approved = -1
    for index in range(reached + 1):
        if tiers[index].get("approved"):
            approved = index
    if approved >= 0:
        return _int(tiers[approved].get("price")) or regular
    return regular


def load_member_dashboard(db: Session, user_id: int) -> dict:
    params = _campaign_filters({}, "mine", user_id)
    rows = call_procedure(
        db,
        "list_group_campaigns",
        {**params, "sort_key": "progress", "row_limit": MEMBER_CAP, "row_offset": 0},
    )
    total = _count_campaigns(db, params)
    groups = [_group_row(row) for row in rows]
    active = 0
    savings = 0
    for group in groups:
        price = _approved_price(group["regular_price"], group["verified_count"], group["tiers"])
        if group["status"] in LIVE_STATUSES or group["status"] == "Booking in progress":
            savings += group["regular_price"] - price
        if group["status"] in LIVE_STATUSES:
            active += 1
    return {
        "joined": total,
        "active": active,
        "savings": savings,
        "groups": groups[:4],
    }


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _status_after(current: str, interested: int, verified: int, tiers: list) -> str:
    if current in MANUAL_STATUSES:
        return current
    threshold = _int(tiers[0].get("n")) if tiers else 1
    if threshold <= 0:
        threshold = 1
    if verified >= threshold:
        return "Minimum target reached"
    if interested > 0:
        return "Interest received"
    return "Open"


def _join_result(row: dict, already: bool) -> dict:
    return {
        "joined": True,
        "already": already,
        "status": _text(row["status"]),
        "interested_count": _int(row["interested_count"]),
        "verified_count": _int(row["verified_count"]),
    }


def join_group(db: Session, user_id: int, seed_key: str, idempotency_key: str, ip: str) -> dict:
    since = _utcnow() - JOIN_WINDOW
    attempts = db.execute(
        text(
            "SELECT COUNT(*) AS total FROM join_attempts "
            "WHERE user_id = :user_id AND created_at >= :since"
        ),
        {"user_id": user_id, "since": since},
    ).scalar()
    if attempts is not None and int(attempts) >= JOIN_LIMIT:
        raise AuthError(429, "rate_limited", "Too many join attempts. Try again later.")
    db.execute(
        text(
            "INSERT INTO join_attempts (user_id, ip, created_at) "
            "VALUES (:user_id, :ip, :created_at)"
        ),
        {"user_id": user_id, "ip": (ip or "unknown")[:64], "created_at": _utcnow()},
    )
    db.commit()
    row = db.execute(
        text(
            "SELECT id, status, interested_count, verified_count, tiers "
            "FROM groups WHERE seed_key = :seed_key FOR UPDATE"
        ),
        {"seed_key": seed_key},
    ).mappings().first()
    if row is None:
        db.rollback()
        raise AuthError(404, "unknown_group", "That group is not open.")
    group_id = int(row["id"])
    if _text(row["status"]) in CLOSED_STATUSES:
        db.rollback()
        raise AuthError(409, "group_closed", "This group is not open for new members.")
    member = db.execute(
        text(
            "SELECT user_id FROM group_members "
            "WHERE user_id = :user_id AND group_id = :group_id"
        ),
        {"user_id": user_id, "group_id": group_id},
    ).first()
    if member is not None:
        db.commit()
        return _join_result(row, True)
    used = db.execute(
        text(
            "SELECT group_id FROM group_members WHERE idempotency_key = :idempotency_key"
        ),
        {"idempotency_key": idempotency_key},
    ).first()
    if used is not None:
        db.rollback()
        raise AuthError(409, "idempotency_conflict", "That submit was already used.")
    try:
        db.execute(
            text(
                "INSERT INTO group_members (user_id, group_id, idempotency_key) "
                "VALUES (:user_id, :group_id, :idempotency_key)"
            ),
            {
                "user_id": user_id,
                "group_id": group_id,
                "idempotency_key": idempotency_key,
            },
        )
    except IntegrityError:
        db.rollback()
        held = db.execute(
            text(
                "SELECT user_id FROM group_members "
                "WHERE user_id = :user_id AND group_id = :group_id"
            ),
            {"user_id": user_id, "group_id": group_id},
        ).first()
        current = db.execute(
            text(
                "SELECT status, interested_count, verified_count "
                "FROM groups WHERE id = :group_id"
            ),
            {"group_id": group_id},
        ).mappings().first()
        if held is not None:
            return _join_result(current or row, True)
        raise AuthError(409, "idempotency_conflict", "That submit was already used.")
    interested = _int(row["interested_count"]) + 1
    verified = _int(row["verified_count"]) + 1
    status = _status_after(_text(row["status"]), interested, verified, _tiers(row["tiers"]))
    db.execute(
        text(
            "UPDATE groups SET interested_count = :interested, "
            "verified_count = :verified, status = :status WHERE id = :group_id"
        ),
        {
            "interested": interested,
            "verified": verified,
            "status": status,
            "group_id": group_id,
        },
    )
    db.commit()
    return {
        "joined": True,
        "already": False,
        "status": status,
        "interested_count": interested,
        "verified_count": verified,
    }


def load_groups_home(db: Session) -> dict:
    groups = call_procedure(db, "list_home_groups", {"row_limit": GROUP_LIMIT})
    totals = call_procedure(db, "get_home_kpis")
    row = totals[0] if totals else {}
    return {
        "groups": [_group_row(item) for item in groups],
        "kpis": {
            "estimated_savings": _int(row.get("estimated_savings")),
            "interested_buyers": _int(row.get("interested_buyers")),
            "offers_confirmed": _int(row.get("offers_confirmed")),
            "verified_builders": _int(row.get("verified_builders")),
            "live_groups": _int(row.get("live_groups")),
        },
    }


def _group_row(row: dict) -> dict:
    return {
        "seed_key": _text(row["seed_key"]),
        "name": _text(row["name"]),
        "group_type": _text(row["group_type"]),
        "status": _text(row["status"]),
        "regular_price": _int(row["regular_price"]),
        "interested_count": _int(row["interested_count"]),
        "verified_count": _int(row["verified_count"]),
        "closing_on": _day(row["closing_on"]),
        "tiers": _tiers(row["tiers"]),
        "property_seed": _text(row["property_seed"]),
        "property_title": _text(row["property_title"]),
        "category": _text(row["category"]),
        "config": _text(row["config"]),
        "city": _text(row["city"]),
        "locality": _text(row["locality"]),
        "price": _int(row["price"]),
        "area": _int(row["area"]),
        "beds": _int(row["beds"]),
        "baths": _int(row["baths"]),
        "property_status": _text(row["property_status"]),
        "listing_status": _text(row["listing_status"]),
        "art_seed": _int(row["art_seed"]),
        "project_seed": _text(row["project_seed"]),
        "project_name": _text(row["project_name"]),
        "project_kind": _text(row["project_kind"]),
        "project_art_seed": _int(row["project_art_seed"]),
        "construction": _text(row["construction"]),
        "possession": _text(row["possession"]),
        "project_status": _text(row["project_status"]),
        "rera": _text(row["rera"]),
        "builder_seed": _text(row["builder_seed"]),
        "builder_name": _text(row["builder_name"]),
        "since_year": _int(row["since_year"]),
        "projects_delivered": _int(row["projects_delivered"]),
        "verification": _text(row["verification"]),
        "logo_tone": _int(row["logo_tone"]),
    }
