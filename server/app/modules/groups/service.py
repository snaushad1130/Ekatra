import hashlib
import json
import re
import secrets
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import record_audit, record_user_audit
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
CREATE_WINDOW = timedelta(minutes=15)
CREATE_LIMIT = 5
GROUP_TYPES = {"Public", "Private"}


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


def _pricing_dict(value):
    if isinstance(value, str):
        value = json.loads(value) if value else None
    if not isinstance(value, dict):
        return None
    return value


def _units(value):
    stored = _pricing_dict(value)
    if stored is None:
        return []
    names = []
    for item in stored.get("units") or []:
        if isinstance(item, dict) and item.get("u"):
            names.append(str(item.get("u")))
    return names


def _public_pricing(value):
    stored = _pricing_dict(value)
    if stored is None:
        return None
    return {
        "parking": _int(stored.get("parking")),
        "club": _int(stored.get("club")),
        "reg": float(stored.get("reg") or 0),
        "maint": float(stored.get("maint") or 0),
        "other": _int(stored.get("other")),
    }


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


def approved_unit_price(regular: int, verified: int, tiers: list) -> int | None:
    reached = -1
    for index, tier in enumerate(tiers or []):
        if verified >= _int(tier.get("n")):
            reached = index
    approved = -1
    for index in range(reached + 1):
        if tiers[index].get("approved"):
            approved = index
    if approved < 0:
        return None
    return _int(tiers[approved].get("price")) or regular


def _approved_price(regular: int, verified: int, tiers: list) -> int:
    price = approved_unit_price(regular, verified, tiers)
    return regular if price is None else price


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


def _platform_flags(db: Session) -> dict:
    row = db.execute(
        text(
            "SELECT require_phone, auto_expire, disclaimer "
            "FROM platform_settings WHERE id = 1"
        )
    ).mappings().first()
    if row is None:
        return {"require_phone": False, "auto_expire": False, "disclaimer": ""}
    return {
        "require_phone": bool(int(row["require_phone"] or 0)),
        "auto_expire": bool(int(row["auto_expire"] or 0)),
        "disclaimer": _text(row["disclaimer"]),
    }


def _as_date(value):
    if isinstance(value, date):
        return value
    text_value = _text(value)
    if not text_value:
        return None
    try:
        return date.fromisoformat(text_value[:10])
    except ValueError:
        return None


def expire_closed_groups(db: Session) -> int:
    flags = _platform_flags(db)
    if not flags["auto_expire"]:
        return 0
    result = db.execute(
        text(
            "UPDATE groups SET status = 'Expired' "
            "WHERE closing_on < :today AND status IN ("
            "'Open', 'Interest received', 'Minimum target reached', "
            "'Offer pending builder confirmation', 'Offer confirmed'"
            ")"
        ),
        {"today": date.today()},
    )
    db.commit()
    return int(result.rowcount or 0)


def join_group(
    db: Session,
    user_id: int,
    seed_key: str,
    idempotency_key: str,
    ip: str,
    invite_token: str = "",
) -> dict:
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
            "SELECT id, name, status, interested_count, verified_count, tiers, closing_on, "
            "group_type, creator_user_id "
            "FROM groups WHERE seed_key = :seed_key FOR UPDATE"
        ),
        {"seed_key": seed_key},
    ).mappings().first()
    if row is None:
        db.rollback()
        raise AuthError(404, "unknown_group", "That group is not open.")
    group_id = int(row["id"])
    flags = _platform_flags(db)
    closing = _as_date(row["closing_on"])
    if _text(row["status"]) in CLOSED_STATUSES or (
        flags["auto_expire"] and closing is not None and closing < date.today()
    ):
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
    if _text(row["group_type"]) != "Public":
        if not _invite_allows(db, group_id, user_id, _int(row["creator_user_id"]), invite_token):
            db.rollback()
            raise AuthError(403, "invite_required", "This group needs an invitation.")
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
    verified = _int(row["verified_count"])
    phone = ""
    if flags["require_phone"]:
        stored_phone = db.execute(
            text("SELECT phone FROM users WHERE id = :user_id"),
            {"user_id": user_id},
        ).scalar()
        phone = _text(stored_phone).strip()
    if not flags["require_phone"] or phone:
        verified += 1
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
    record_audit(db, "Joined group", str(row["name"] or seed_key), user_id=user_id)
    _mark_invite_joined(db, group_id, user_id, invite_token)
    db.commit()
    return {
        "joined": True,
        "already": False,
        "status": status,
        "interested_count": interested,
        "verified_count": verified,
    }


def _max_group_days(db: Session) -> int:
    row = db.execute(
        text("SELECT max_group_days FROM platform_settings WHERE id = 1")
    ).mappings().first()
    if row is None:
        return 0
    return _int(row["max_group_days"])


def _parse_closing(value: str) -> date:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value or ""):
        raise AuthError(422, "invalid_date", "Choose a valid closing date.")
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise AuthError(422, "invalid_date", "Choose a valid closing date.")


def _copied_tiers(value) -> list:
    tiers = _tiers(value)
    stored = []
    for item in tiers:
        if not isinstance(item, dict):
            continue
        stored.append(
            {
                "n": _int(item.get("n")),
                "price": _int(item.get("price")),
                "benefit": _text(item.get("benefit"))[:80],
                "approved": bool(item.get("approved")),
            }
        )
    return stored


def _target_tiers(regular: int, target: int) -> list:
    prices = [
        max(1, round(regular * 0.98)),
        max(1, round(regular * 0.96)),
        max(1, round(regular * 0.94)),
    ]
    counts = [3]
    middle = max(5, round(target / 2))
    if middle > counts[-1] and middle < target:
        counts.append(middle)
    if target > counts[-1]:
        counts.append(target)
    stored = []
    previous_price = regular
    for index, count in enumerate(counts):
        price = prices[min(index, len(prices) - 1)]
        if price >= previous_price:
            price = max(1, previous_price - 1)
        stored.append({"n": count, "price": price, "benefit": "", "approved": False})
        previous_price = price
    return stored


def _live_public_offer(db: Session, property_id: int):
    return db.execute(
        text(
            "SELECT g.id, g.tiers, g.regular_price, g.max_saving, g.conditions, g.max_buyers "
            "FROM properties AS p "
            "INNER JOIN groups AS g ON g.id = p.group_id "
            "WHERE p.id = :property_id "
            "AND g.group_type = 'Public' "
            "AND g.status IN ("
            "'Open', 'Interest received', 'Minimum target reached', "
            "'Offer pending builder confirmation', 'Offer confirmed'"
            ")"
        ),
        {"property_id": property_id},
    ).mappings().first()


def _created_group(db: Session, seed_key: str, user_id: int) -> dict:
    return load_group_detail(db, seed_key, user_id)


def create_buyer_group(db: Session, user_id: int, data, ip: str) -> dict:
    since = _utcnow() - CREATE_WINDOW
    attempts = db.execute(
        text(
            "SELECT COUNT(*) AS total FROM group_create_attempts "
            "WHERE user_id = :user_id AND created_at >= :since"
        ),
        {"user_id": user_id, "since": since},
    ).scalar()
    if attempts is not None and int(attempts) >= CREATE_LIMIT:
        raise AuthError(429, "rate_limited", "Too many groups were created. Try again later.")
    db.execute(
        text(
            "INSERT INTO group_create_attempts (user_id, ip, created_at) "
            "VALUES (:user_id, :ip, :created_at)"
        ),
        {"user_id": user_id, "ip": (ip or "unknown")[:64], "created_at": _utcnow()},
    )
    db.commit()
    held = db.execute(
        text(
            "SELECT seed_key, creator_user_id FROM groups "
            "WHERE idempotency_key = :idempotency_key"
        ),
        {"idempotency_key": data.idempotency_key},
    ).mappings().first()
    if held is not None:
        if _int(held["creator_user_id"]) != user_id:
            raise AuthError(409, "idempotency_conflict", "That submit was already used.")
        return _created_group(db, _text(held["seed_key"]), user_id)
    listing = db.execute(
        text(
            "SELECT id, project_id, builder_id, price, listing_status "
            "FROM properties WHERE seed_key = :seed_key"
        ),
        {"seed_key": data.property_id},
    ).mappings().first()
    if listing is None or _text(listing["listing_status"]) != "Published":
        raise AuthError(422, "unknown_property", "Choose a published listing.")
    closing = _parse_closing(data.closing)
    today = date.today()
    if closing <= today:
        raise AuthError(422, "invalid_date", "Closing date must be in the future.")
    max_days = _max_group_days(db)
    if max_days and (closing - today).days > max_days:
        raise AuthError(
            422,
            "invalid_date",
            f"The closing date must be within {max_days} days.",
        )
    group_type = data.group_type if data.group_type in GROUP_TYPES else "Public"
    regular = _int(listing["price"])
    offer = _live_public_offer(db, int(listing["id"]))
    if offer is not None:
        tiers = _copied_tiers(offer["tiers"])
        max_saving = _int(offer["max_saving"])
        conditions = _text(offer["conditions"])[:240]
        max_buyers = _int(offer["max_buyers"]) or data.target
        if not tiers:
            tiers = _target_tiers(regular, data.target)
            max_saving = regular - tiers[-1]["price"]
            conditions = ""
            max_buyers = data.target
    else:
        tiers = _target_tiers(regular, data.target)
        max_saving = regular - tiers[-1]["price"]
        conditions = ""
        max_buyers = data.target
    flags = _platform_flags(db)
    verified = 0
    phone = ""
    if flags["require_phone"]:
        stored_phone = db.execute(
            text("SELECT phone FROM users WHERE id = :user_id"),
            {"user_id": user_id},
        ).scalar()
        phone = _text(stored_phone).strip()
    if not flags["require_phone"] or phone:
        verified = 1
    status = _status_after("Open", 1, verified, tiers)
    seed_key = "g" + secrets.token_hex(4)
    try:
        db.execute(
            text(
                "INSERT INTO groups ("
                "seed_key, property_id, project_id, builder_id, name, group_type, status, "
                "regular_price, max_saving, interested_count, verified_count, closing_on, tiers, "
                "sort_order, description, conditions, eligible, max_buyers, starts_on, expires_on, "
                "idempotency_key, creator_user_id"
                ") VALUES ("
                ":seed_key, :property_id, :project_id, :builder_id, :name, :group_type, :status, "
                ":regular_price, :max_saving, 1, :verified_count, :closing_on, :tiers, "
                "0, :description, :conditions, '', :max_buyers, :starts_on, :expires_on, "
                ":idempotency_key, :creator_user_id"
                ")"
            ),
            {
                "seed_key": seed_key,
                "property_id": int(listing["id"]),
                "project_id": int(listing["project_id"]),
                "builder_id": int(listing["builder_id"]),
                "name": data.name,
                "group_type": group_type,
                "status": status,
                "regular_price": regular,
                "max_saving": max_saving,
                "verified_count": verified,
                "closing_on": closing,
                "tiers": json.dumps(tiers),
                "description": data.description,
                "conditions": conditions,
                "max_buyers": max_buyers,
                "starts_on": today,
                "expires_on": closing,
                "idempotency_key": data.idempotency_key,
                "creator_user_id": user_id,
            },
        )
    except IntegrityError:
        db.rollback()
        held = db.execute(
            text(
                "SELECT seed_key, creator_user_id FROM groups "
                "WHERE idempotency_key = :idempotency_key"
            ),
            {"idempotency_key": data.idempotency_key},
        ).mappings().first()
        if held is not None and _int(held["creator_user_id"]) == user_id:
            return _created_group(db, _text(held["seed_key"]), user_id)
        raise AuthError(409, "idempotency_conflict", "That submit was already used.")
    group_id = db.execute(
        text("SELECT id FROM groups WHERE seed_key = :seed_key"),
        {"seed_key": seed_key},
    ).scalar()
    db.execute(
        text(
            "INSERT INTO group_members (user_id, group_id, idempotency_key) "
            "VALUES (:user_id, :group_id, :idempotency_key)"
        ),
        {
            "user_id": user_id,
            "group_id": int(group_id),
            "idempotency_key": data.idempotency_key,
        },
    )
    record_audit(db, "Created group", data.name, user_id=user_id)
    db.commit()
    return _created_group(db, seed_key, user_id)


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


ADMIN_LIMIT = 50
ADMIN_STATUSES = LIVE_STATUSES | {
    "Draft",
    "Booking in progress",
    "Completed",
    "Expired",
    "Cancelled",
}
_GROUP_COLUMNS = (
    "SELECT g.seed_key, g.name, g.group_type, g.status, g.regular_price, "
    "g.interested_count, g.verified_count, g.closing_on, g.tiers, g.flagged, "
    "p.seed_key AS property_seed, p.title AS property_title, p.category, p.config, "
    "p.city, p.locality, p.price, p.area, p.beds, p.baths, p.status AS property_status, "
    "p.listing_status, p.art_seed, p.inventory, p.pricing, "
    "pr.seed_key AS project_seed, pr.name AS project_name, pr.kind AS project_kind, "
    "pr.art_seed AS project_art_seed, pr.construction, pr.possession, "
    "pr.status AS project_status, pr.rera, pr.address AS project_address, "
    "pr.total_units, pr.available_units, "
    "b.seed_key AS builder_seed, b.name AS builder_name, b.since_year, "
    "b.projects_delivered, b.verification, b.logo_tone "
    "FROM groups AS g "
    "INNER JOIN properties AS p ON p.id = g.property_id "
    "INNER JOIN projects AS pr ON pr.id = g.project_id "
    "INNER JOIN builders AS b ON b.id = g.builder_id "
)


def load_admin_groups(db: Session, name: str, status: str, monitor: bool) -> dict:
    cleaned = (name or "").strip()[:160]
    chosen = (status or "").strip()
    if chosen and chosen not in ADMIN_STATUSES:
        raise AuthError(422, "invalid_status", "That status is not available.")
    rows = db.execute(
        text(
            _GROUP_COLUMNS
            + "WHERE (:name = '' OR g.name LIKE CONCAT('%', :name, '%')) "
            "AND (:status = '' OR g.status = :status) "
            "AND (:monitor = 0 OR g.flagged = 1 OR g.status IN ("
            "'Open', 'Interest received', 'Minimum target reached', "
            "'Offer pending builder confirmation', 'Offer confirmed')) "
            "ORDER BY g.id DESC "
            "LIMIT :row_limit"
        ),
        {
            "name": cleaned,
            "status": chosen,
            "monitor": 1 if monitor else 0,
            "row_limit": ADMIN_LIMIT,
        },
    ).mappings()
    return {"groups": [_admin_group_row(row) for row in rows]}


def decide_admin_group(
    db: Session,
    seed_key: str,
    action: str,
    name: str,
    status: str,
    monitor: bool,
    actor=None,
) -> dict:
    if not seed_key.isalnum() or len(seed_key) > 16:
        raise AuthError(404, "not_found", "That campaign was not found.")
    row = db.execute(
        text("SELECT id, name, status, property_id FROM groups WHERE seed_key = :seed_key"),
        {"seed_key": seed_key},
    ).mappings().first()
    if row is None:
        raise AuthError(404, "not_found", "That campaign was not found.")
    current = str(row["status"] or "")
    group_id = int(row["id"])
    if action == "flag":
        statement = "UPDATE groups SET flagged = 1 WHERE id = :group_id"
        params = {"group_id": group_id}
    elif action == "unflag":
        statement = "UPDATE groups SET flagged = 0 WHERE id = :group_id"
        params = {"group_id": group_id}
    elif action == "open":
        if current != "Draft":
            raise AuthError(422, "invalid_status", "Only a draft campaign can be opened.")
        statement = (
            "UPDATE groups SET status = 'Open' "
            "WHERE id = :group_id AND status = 'Draft'"
        )
        params = {"group_id": group_id}
    elif action == "cancel":
        if current not in LIVE_STATUSES:
            raise AuthError(422, "invalid_status", "Only a live campaign can be cancelled.")
        statement = (
            "UPDATE groups SET status = 'Cancelled' "
            "WHERE id = :group_id AND status = :current"
        )
        params = {"group_id": group_id, "current": current}
    else:
        raise AuthError(422, "invalid_status", "That decision is not available.")
    result = db.execute(text(statement), params)
    if result.rowcount == 0:
        db.rollback()
        raise AuthError(409, "campaign_changed", "This campaign changed. Refresh and try again.")
    if action == "open":
        db.execute(
            text(
                "UPDATE properties SET group_id = :group_id "
                "WHERE id = :property_id AND listing_status = 'Published'"
            ),
            {"group_id": group_id, "property_id": int(row["property_id"])},
        )
    labels = {
        "flag": "Flagged group",
        "unflag": "Unflagged group",
        "open": "Approved group campaign",
        "cancel": "Cancelled group",
    }
    record_user_audit(db, actor, labels.get(action, "Updated group"), str(row["name"] or seed_key))
    db.commit()
    return load_admin_groups(db, name, status, monitor)


def _admin_group_row(row: dict) -> dict:
    payload = _group_row(row)
    payload["flagged"] = bool(row["flagged"])
    return payload


def _updates(value) -> list[dict]:
    if isinstance(value, str):
        value = json.loads(value or "[]")
    rows = value or []
    feed = []
    for index, item in enumerate(rows):
        if not isinstance(item, dict):
            continue
        feed.append(
            {
                "id": _text(item.get("id")) or str(index + 1),
                "type": _text(item.get("type")) or "progress",
                "who": _text(item.get("who")),
                "text": _text(item.get("text")),
                "when": _text(item.get("when")),
            }
        )
    return feed


def load_group_detail(
    db: Session, seed_key: str, user_id: int | None, invite_token: str = ""
) -> dict:
    if not seed_key.isalnum() or len(seed_key) > 16:
        raise AuthError(404, "not_found", "That group was not found.")
    row = db.execute(
        text(
            "SELECT g.id AS group_id, g.seed_key, g.name, g.group_type, g.status, g.regular_price, "
            "g.interested_count, g.verified_count, g.closing_on, g.tiers, g.flagged, "
            "g.description, g.conditions, g.updates, g.max_buyers, g.expires_on, "
            "g.creator_user_id, "
            "p.seed_key AS property_seed, p.title AS property_title, p.category, p.config, "
            "p.city, p.locality, p.price, p.area, p.beds, p.baths, p.status AS property_status, "
            "p.listing_status, p.art_seed, p.inventory, p.pricing, "
            "pr.seed_key AS project_seed, pr.name AS project_name, pr.kind AS project_kind, "
            "pr.art_seed AS project_art_seed, pr.construction, pr.possession, "
            "pr.status AS project_status, pr.rera, pr.address AS project_address, "
            "pr.total_units, pr.available_units, "
            "b.seed_key AS builder_seed, b.name AS builder_name, b.since_year, "
            "b.projects_delivered, b.verification, b.logo_tone "
            "FROM groups AS g "
            "INNER JOIN properties AS p ON p.id = g.property_id "
            "INNER JOIN projects AS pr ON pr.id = g.project_id "
            "INNER JOIN builders AS b ON b.id = g.builder_id "
            "WHERE g.seed_key = :seed_key"
        ),
        {"seed_key": seed_key},
    ).mappings().first()
    if row is None:
        raise AuthError(404, "not_found", "That group was not found.")
    group_id = int(row["group_id"])
    if _text(row["group_type"]) != "Public":
        member = None
        if user_id:
            member = db.execute(
                text(
                    "SELECT user_id FROM group_members "
                    "WHERE group_id = :group_id AND user_id = :user_id"
                ),
                {"group_id": group_id, "user_id": user_id},
            ).first()
        creator_id = _int(row["creator_user_id"])
        invited = _invite_allows(db, group_id, user_id, creator_id, invite_token)
        if member is None and (not user_id or user_id != creator_id) and not invited:
            raise AuthError(404, "not_found", "That group was not found.")
    accepted = db.execute(
        text("SELECT COUNT(*) AS total FROM group_acceptances WHERE group_id = :group_id"),
        {"group_id": group_id},
    ).scalar()
    booking_rows = db.execute(
        text(
            "SELECT status, COUNT(*) AS total FROM bookings "
            "WHERE group_id = :group_id GROUP BY status"
        ),
        {"group_id": group_id},
    ).mappings()
    booking_count = 0
    confirmed_count = 0
    for booking in booking_rows:
        total = _int(booking["total"])
        booking_count += total
        if _text(booking["status"]) == "Confirmed":
            confirmed_count += total
    payload = _group_row(row)
    payload["flagged"] = bool(row["flagged"])
    payload["description"] = _text(row["description"])
    payload["conditions"] = _text(row["conditions"])
    payload["updates"] = _updates(row["updates"])
    payload["max_buyers"] = _int(row["max_buyers"])
    payload["expires_on"] = _day(row["expires_on"]) if row["expires_on"] else ""
    payload["accepted_count"] = _int(accepted)
    payload["booking_count"] = booking_count
    payload["confirmed_count"] = confirmed_count
    payload["members"] = []
    payload["creator_key"] = (
        f"api-{_int(row['creator_user_id'])}" if row.get("creator_user_id") else ""
    )
    payload["disclaimer"] = _platform_flags(db)["disclaimer"]
    return payload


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
        "inventory": _int(row["inventory"]) if row.get("inventory") is not None else 0,
        "units": _units(row.get("pricing")),
        "pricing": _public_pricing(row.get("pricing")),
        "cover_media_id": _text(row["cover_media_id"]) if row.get("cover_media_id") else "",
        "project_seed": _text(row["project_seed"]),
        "project_name": _text(row["project_name"]),
        "project_kind": _text(row["project_kind"]),
        "project_art_seed": _int(row["project_art_seed"]),
        "construction": _text(row["construction"]),
        "possession": _text(row["possession"]),
        "project_status": _text(row["project_status"]),
        "rera": _text(row["rera"]),
        "project_address": _text(row["project_address"]) if row.get("project_address") else "",
        "total_units": _int(row["total_units"]) if row.get("total_units") is not None else 0,
        "available_units": _int(row["available_units"]) if row.get("available_units") is not None else 0,
        "builder_seed": _text(row["builder_seed"]),
        "builder_name": _text(row["builder_name"]),
        "since_year": _int(row["since_year"]),
        "projects_delivered": _int(row["projects_delivered"]),
        "verification": _text(row["verification"]),
        "logo_tone": _int(row["logo_tone"]),
    }


PAGE_MEMBERS = 50
INVITE_CHANNELS = {"WhatsApp", "Email", "Link"}


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _short_name(name: str) -> str:
    parts = [part for part in (name or "").split() if part]
    if not parts:
        return "Member"
    if len(parts) == 1:
        return parts[0]
    return parts[0] + " " + parts[1][0] + "."


def _invite_allows(
    db: Session,
    group_id: int,
    user_id: int | None,
    creator_id: int,
    invite_token: str,
) -> bool:
    if user_id and creator_id and user_id == creator_id:
        return True
    token = (invite_token or "").strip()
    if token:
        found = db.execute(
            text(
                "SELECT id FROM group_invites "
                "WHERE group_id = :group_id AND token_hash = :token_hash "
                "AND status IN ('Stored', 'Joined')"
            ),
            {"group_id": group_id, "token_hash": _token_hash(token)},
        ).first()
        if found is not None:
            return True
    if not user_id:
        return False
    user = db.execute(
        text("SELECT email, phone FROM users WHERE id = :user_id"),
        {"user_id": user_id},
    ).mappings().first()
    if user is None:
        return False
    email = _text(user["email"]).strip().lower()
    phone = re.sub(r"\D", "", _text(user["phone"]))
    rows = db.execute(
        text(
            "SELECT channel, recipient FROM group_invites "
            "WHERE group_id = :group_id AND status IN ('Stored', 'Joined') "
            "LIMIT 50"
        ),
        {"group_id": group_id},
    ).mappings()
    for row in rows:
        recipient = _text(row["recipient"]).strip()
        if _text(row["channel"]) == "Email" and recipient.lower() == email and email:
            return True
        digits = re.sub(r"\D", "", recipient)
        if _text(row["channel"]) == "WhatsApp" and digits and phone and digits[-10:] == phone[-10:]:
            return True
    return False


def _mark_invite_joined(db: Session, group_id: int, user_id: int, invite_token: str) -> None:
    token = (invite_token or "").strip()
    if token:
        db.execute(
            text(
                "UPDATE group_invites SET status = 'Joined' "
                "WHERE group_id = :group_id AND token_hash = :token_hash"
            ),
            {"group_id": group_id, "token_hash": _token_hash(token)},
        )
        return
    user = db.execute(
        text("SELECT email, phone FROM users WHERE id = :user_id"),
        {"user_id": user_id},
    ).mappings().first()
    if user is None:
        return
    email = _text(user["email"]).strip().lower()
    phone = re.sub(r"\D", "", _text(user["phone"]))
    rows = db.execute(
        text(
            "SELECT id, channel, recipient FROM group_invites "
            "WHERE group_id = :group_id AND status = 'Stored' LIMIT 50"
        ),
        {"group_id": group_id},
    ).mappings()
    for row in rows:
        recipient = _text(row["recipient"]).strip()
        matched = (
            _text(row["channel"]) == "Email" and recipient.lower() == email and email
        ) or (
            _text(row["channel"]) == "WhatsApp"
            and re.sub(r"\D", "", recipient)[-10:] == phone[-10:]
            and phone
        )
        if matched:
            db.execute(
                text("UPDATE group_invites SET status = 'Joined' WHERE id = :invite_id"),
                {"invite_id": int(row["id"])},
            )


def _group_access(db: Session, seed_key: str, user_id: int | None, invite_token: str = ""):
    if not seed_key.isalnum() or len(seed_key) > 16:
        raise AuthError(404, "not_found", "That group was not found.")
    row = db.execute(
        text(
            "SELECT id, seed_key, group_type, creator_user_id FROM groups "
            "WHERE seed_key = :seed_key"
        ),
        {"seed_key": seed_key},
    ).mappings().first()
    if row is None:
        raise AuthError(404, "not_found", "That group was not found.")
    group_id = int(row["id"])
    if _text(row["group_type"]) != "Public":
        member = None
        if user_id:
            member = db.execute(
                text(
                    "SELECT user_id FROM group_members "
                    "WHERE group_id = :group_id AND user_id = :user_id"
                ),
                {"group_id": group_id, "user_id": user_id},
            ).first()
        creator_id = _int(row["creator_user_id"])
        invited = _invite_allows(db, group_id, user_id, creator_id, invite_token)
        if member is None and (not user_id or user_id != creator_id) and not invited:
            raise AuthError(404, "not_found", "That group was not found.")
    return row


def list_members(
    db: Session,
    seed_key: str,
    user_id: int | None,
    offset: int,
    invite_token: str = "",
) -> dict:
    group = _group_access(db, seed_key, user_id, invite_token)
    start = offset if offset > 0 else 0
    if start > 10000:
        start = 10000
    group_id = int(group["id"])
    total = db.execute(
        text("SELECT COUNT(*) FROM group_members WHERE group_id = :group_id"),
        {"group_id": group_id},
    ).scalar()
    rows = call_procedure(
        db,
        "list_group_members",
        {"group_id": group_id, "row_limit": PAGE_MEMBERS, "row_offset": start},
    )
    flags = _platform_flags(db)
    members = []
    for row in rows:
        booking = _text(row["booking_status"])
        if booking == "Confirmed":
            status = "Confirmed booking"
        elif booking:
            status = "Booking requested"
        elif int(row["accepted"] or 0):
            status = "Accepted offer"
        elif (not flags["require_phone"]) or _text(row["phone"]).strip():
            status = "Verified"
        else:
            status = "Pending verification"
        members.append(
            {
                "display_name": _short_name(_text(row["name"])),
                "status": status,
                "joined_on": _day(row["created_at"]) if row.get("created_at") else "",
                "is_you": bool(user_id and int(row["user_id"]) == user_id),
                "is_organiser": bool(
                    group.get("creator_user_id")
                    and int(row["user_id"]) == int(group["creator_user_id"])
                ),
            }
        )
    return {"total": int(total or 0), "members": members}


def _can_invite(db: Session, group_id: int, user_id: int, creator_id: int) -> bool:
    if creator_id and user_id == creator_id:
        return True
    member = db.execute(
        text(
            "SELECT user_id FROM group_members "
            "WHERE group_id = :group_id AND user_id = :user_id"
        ),
        {"group_id": group_id, "user_id": user_id},
    ).first()
    return member is not None


def list_invites(db: Session, seed_key: str, user_id: int, offset: int) -> dict:
    group = _group_access(db, seed_key, user_id)
    group_id = int(group["id"])
    if not _can_invite(db, group_id, user_id, _int(group["creator_user_id"])):
        raise AuthError(403, "invite_unavailable", "Only members can see invitations.")
    start = offset if offset > 0 else 0
    if start > 10000:
        start = 10000
    total = db.execute(
        text("SELECT COUNT(*) FROM group_invites WHERE group_id = :group_id"),
        {"group_id": group_id},
    ).scalar()
    rows = call_procedure(
        db,
        "list_group_invites",
        {"group_id": group_id, "row_limit": PAGE_MEMBERS, "row_offset": start},
    )
    return {
        "total": int(total or 0),
        "invites": [
            {
                "id": str(row["id"]),
                "channel": _text(row["channel"]),
                "recipient": _text(row["recipient"]),
                "status": _text(row["status"]),
                "created_on": _day(row["created_at"]) if row.get("created_at") else "",
            }
            for row in rows
        ],
    }


def store_invite(db: Session, seed_key: str, user_id: int, channel: str, recipient: str) -> dict:
    group = _group_access(db, seed_key, user_id)
    group_id = int(group["id"])
    if not _can_invite(db, group_id, user_id, _int(group["creator_user_id"])):
        raise AuthError(403, "invite_unavailable", "Only members can invite buyers.")
    chosen = channel if channel in INVITE_CHANNELS else ""
    if not chosen:
        raise AuthError(422, "invalid_channel", "Choose WhatsApp, Email, or Copy link.")
    cleaned = (recipient or "").strip()
    if chosen == "Email" and ("@" not in cleaned or len(cleaned) > 255):
        raise AuthError(422, "invalid_recipient", "Enter a valid email address.")
    if chosen == "WhatsApp" and len(re.sub(r"\D", "", cleaned)) < 10:
        raise AuthError(422, "invalid_recipient", "Enter a valid mobile number.")
    if chosen == "Link":
        cleaned = ""
    token = secrets.token_urlsafe(18)
    db.execute(
        text(
            "INSERT INTO group_invites "
            "(group_id, inviter_user_id, channel, recipient, token_hash, status) "
            "VALUES (:group_id, :inviter_user_id, :channel, :recipient, :token_hash, 'Stored')"
        ),
        {
            "group_id": group_id,
            "inviter_user_id": user_id,
            "channel": chosen,
            "recipient": cleaned[:255],
            "token_hash": _token_hash(token),
        },
    )
    db.commit()
    payload = list_invites(db, seed_key, user_id, 0)
    payload["token"] = token
    payload["group_id"] = seed_key
    return payload

