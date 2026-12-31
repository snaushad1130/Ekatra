import json
import re
import secrets
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import record_user_audit
from app.core.db import call_procedure
from app.core.errors import AuthError
from app.modules.catalog.admin_settings import read_platform_settings
from app.modules.identity.models import User

LIVE_LIMIT = 12
CAMPAIGN_LIMIT = 50
PROJECT_LIMIT = 12
WEEK_LIMIT = 12
SPANS = {"30d": 30, "90d": 90, "12m": 365}


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _int(value) -> int:
    return int(value or 0)


def _tiers(value):
    if isinstance(value, str):
        value = json.loads(value)
    return value or []


def ensure_builder(db: Session, user: User) -> int:
    found = db.execute(
        text("SELECT id FROM builders WHERE user_id = :user_id"),
        {"user_id": user.id},
    ).first()
    if found is not None:
        return int(found[0])
    name = (user.company or user.name or "Builder").strip()[:160] or "Builder"
    try:
        db.execute(
            text(
                "INSERT INTO builders ("
                "seed_key, name, since_year, projects_delivered, verification, "
                "logo_tone, sort_order, user_id"
                ") VALUES ("
                ":seed_key, :name, :since_year, 0, 'Pending', 1, 1000, :user_id"
                ")"
            ),
            {
                "seed_key": f"u{user.id}"[:16],
                "name": name,
                "since_year": _utcnow().year,
                "user_id": user.id,
            },
        )
        db.commit()
    except IntegrityError:
        db.rollback()
    row = db.execute(
        text("SELECT id FROM builders WHERE user_id = :user_id"),
        {"user_id": user.id},
    ).one()
    return int(row[0])


def _totals(db: Session, builder_id: int) -> dict:
    row = db.execute(
        text(
            "SELECT "
            "(SELECT COUNT(*) FROM projects WHERE builder_id = :builder_id) AS projects, "
            "(SELECT COUNT(*) FROM properties WHERE builder_id = :builder_id) AS properties, "
            "(SELECT COUNT(*) FROM properties WHERE builder_id = :builder_id "
            "AND listing_status = 'Published') AS published, "
            "(SELECT COUNT(*) FROM properties WHERE builder_id = :builder_id "
            "AND listing_status = 'Pending approval') "
            "+ (SELECT COUNT(*) FROM projects WHERE builder_id = :builder_id "
            "AND status = 'Pending approval') AS pending, "
            "(SELECT COALESCE(SUM(interested_count), 0) FROM groups "
            "WHERE builder_id = :builder_id) AS interested, "
            "(SELECT COALESCE(SUM(verified_count), 0) FROM groups "
            "WHERE builder_id = :builder_id) AS verified, "
            "(SELECT COUNT(*) FROM groups WHERE builder_id = :builder_id AND status IN ("
            "'Open', 'Interest received', 'Minimum target reached', "
            "'Offer pending builder confirmation', 'Offer confirmed'"
            ")) AS live_groups, "
            "(SELECT COUNT(*) FROM groups WHERE builder_id = :builder_id AND status IN ("
            "'Offer confirmed', 'Booking in progress', 'Completed'"
            ")) AS milestones, "
            "(SELECT COUNT(*) FROM site_visits AS v "
            "INNER JOIN properties AS p ON p.id = v.property_id "
            "WHERE p.builder_id = :builder_id) AS visits, "
            "(SELECT COUNT(*) FROM buyer_enquiries AS e "
            "INNER JOIN properties AS p ON p.id = e.property_id "
            "WHERE p.builder_id = :builder_id) AS enquiries"
        ),
        {"builder_id": builder_id},
    ).mappings().one()
    return {key: _int(row[key]) for key in row}


def _groups(db: Session, builder_id: int, live_only: int, limit: int) -> list[dict]:
    rows = call_procedure(
        db,
        "list_builder_groups",
        {"owner_id": builder_id, "live_only": live_only, "row_limit": limit},
    )
    return [
        {
            "id": str(row["seed_key"]),
            "name": str(row["name"]),
            "status": str(row["status"]),
            "interested": _int(row["interested_count"]),
            "verified": _int(row["verified_count"]),
            "tiers": _tiers(row["tiers"]),
            "project": str(row["project_name"]),
        }
        for row in rows
    ]


def _project_bars(db: Session, builder_id: int) -> list[dict]:
    rows = db.execute(
        text(
            "SELECT p.name AS name, COALESCE(SUM(g.interested_count), 0) AS interested "
            "FROM projects AS p "
            "LEFT JOIN groups AS g ON g.project_id = p.id "
            "WHERE p.builder_id = :builder_id "
            "GROUP BY p.id, p.name, p.sort_order "
            "ORDER BY p.sort_order "
            "LIMIT :row_limit"
        ),
        {"builder_id": builder_id, "row_limit": PROJECT_LIMIT},
    ).mappings()
    return [{"name": str(row["name"]), "interested": _int(row["interested"])} for row in rows]


def _shown_verification(value: str | None) -> str:
    shown = str(value or "")
    if shown in ("", "Pending"):
        return "Not submitted"
    return shown


def _builder_verification(db: Session, builder_id: int) -> str:
    status = db.execute(
        text("SELECT verification FROM builders WHERE id = :builder_id"),
        {"builder_id": builder_id},
    ).scalar()
    return _shown_verification(status)


def load_builder_dashboard(db: Session, user: User) -> dict:
    builder_id = ensure_builder(db, user)
    totals = _totals(db, builder_id)
    return {
        **totals,
        "verification": _builder_verification(db, builder_id),
        "groups": _groups(db, builder_id, 1, LIVE_LIMIT),
        "project_bars": _project_bars(db, builder_id),
    }


def _visit_weeks(db: Session, builder_id: int, span: str) -> list[dict]:
    since = _utcnow() - timedelta(days=SPANS.get(span, 90))
    rows = db.execute(
        text(
            "SELECT MIN(DATE(v.created_at)) AS week_start, COUNT(*) AS total "
            "FROM site_visits AS v "
            "INNER JOIN properties AS p ON p.id = v.property_id "
            "WHERE p.builder_id = :builder_id AND v.created_at >= :since "
            "GROUP BY YEARWEEK(v.created_at, 3) "
            "ORDER BY YEARWEEK(v.created_at, 3) DESC "
            "LIMIT :row_limit"
        ),
        {"builder_id": builder_id, "since": since, "row_limit": WEEK_LIMIT},
    ).mappings()
    weeks = []
    for row in rows:
        start = row["week_start"]
        label = start.strftime("%d %b").lstrip("0") if hasattr(start, "strftime") else str(start)
        weeks.append({"label": label, "visits": _int(row["total"])})
    weeks.reverse()
    return weeks


def load_builder_analytics(db: Session, user: User, span: str) -> dict:
    builder_id = ensure_builder(db, user)
    totals = _totals(db, builder_id)
    return {
        "interested": totals["interested"],
        "verified": totals["verified"],
        "active": totals["live_groups"],
        "weeks": _visit_weeks(db, builder_id, span),
        "campaigns": [
            {
                "id": group["id"],
                "name": group["name"],
                "interested": group["interested"],
                "verified": group["verified"],
            }
            for group in _groups(db, builder_id, 0, CAMPAIGN_LIMIT)
        ],
    }


PROJECT_LIST_LIMIT = 50
CREATE_LIMIT = 5
CREATE_WINDOW = timedelta(minutes=15)
CONSTRUCTION = {"Pre-launch", "Under construction", "Ready to move"}


def _amenities(value):
    if isinstance(value, str):
        value = json.loads(value) if value else []
    return value or []


def _project_row(row: dict) -> dict:
    return {
        "id": str(row["seed_key"]),
        "name": str(row["name"]),
        "category": str(row["category"] or ""),
        "kind": str(row["kind"] or "apartment"),
        "city": str(row["city"]),
        "locality": str(row["locality"]),
        "construction": str(row["construction"]),
        "possession": str(row["possession"]),
        "status": str(row["status"]),
        "rera": str(row["rera"] or ""),
        "description": str(row["description"] or ""),
        "address": str(row["address"] or ""),
        "total_units": _int(row["total_units"]),
        "available_units": _int(row["available_units"]),
        "art_seed": _int(row["art_seed"]),
        "cover_media_id": str(row["cover_media_id"]) if row.get("cover_media_id") else "",
        "amenities": _amenities(row["amenities"]),
        "listings": _int(row["listing_count"]),
        "groups": _int(row["group_count"]),
    }


def list_projects(db: Session, builder_id: int) -> list[dict]:
    rows = call_procedure(
        db,
        "list_builder_projects",
        {"owner_id": builder_id, "row_limit": PROJECT_LIST_LIMIT},
    )
    return [_project_row(row) for row in rows]


def load_builder_projects(db: Session, user: User) -> dict:
    builder_id = ensure_builder(db, user)
    return {
        "projects": list_projects(db, builder_id),
        "verification": _builder_verification(db, builder_id),
    }


def _charge_create(db: Session, user_id: int, ip: str) -> None:
    since = _utcnow() - CREATE_WINDOW
    attempts = db.execute(
        text(
            "SELECT COUNT(*) AS total FROM project_create_attempts "
            "WHERE user_id = :user_id AND created_at >= :since"
        ),
        {"user_id": user_id, "since": since},
    ).scalar()
    if attempts is not None and int(attempts) >= CREATE_LIMIT:
        raise AuthError(429, "rate_limited", "Too many projects were submitted. Try again later.")
    db.execute(
        text(
            "INSERT INTO project_create_attempts (user_id, ip, created_at) "
            "VALUES (:user_id, :ip, :created_at)"
        ),
        {"user_id": user_id, "ip": (ip or "unknown")[:64], "created_at": _utcnow()},
    )
    db.commit()


def _known_city(db: Session, city: str) -> bool:
    found = db.execute(
        text("SELECT name FROM cities WHERE name = :city LIMIT 1"),
        {"city": city},
    ).first()
    return found is not None


def _known_category(db: Session, name: str) -> dict:
    row = db.execute(
        text(
            "SELECT name, kind FROM categories "
            "WHERE name = :name AND enabled = 1 LIMIT 1"
        ),
        {"name": (name or "").strip()},
    ).mappings().first()
    if row is None:
        raise AuthError(422, "unknown_category", "Choose a category from the list.")
    return {"name": str(row["name"]), "kind": str(row["kind"] or "apartment")}


def _stored_amenities(db: Session) -> set[str]:
    rows = call_procedure(db, "list_catalog_amenities", {"row_limit": 50})
    return {str(row["amenity"]) for row in rows if row.get("amenity")}


def _require_project(db: Session, data) -> dict:
    name = data.name.strip()
    if len(name) < 3 or len(name) > 160:
        raise AuthError(422, "invalid_name", "Enter a project name.")
    category = _known_category(db, data.category)
    city = data.city.strip()
    locality = data.locality.strip()
    if not _known_city(db, city):
        raise AuthError(422, "unknown_place", "Choose a city from the list.")
    if len(locality) < 2 or len(locality) > 80:
        raise AuthError(422, "unknown_place", "Enter a locality.")
    if data.construction not in CONSTRUCTION:
        raise AuthError(422, "unknown_construction", "Choose a construction status from the list.")
    address = data.address.strip()
    if not address or len(address) > 200:
        raise AuthError(422, "invalid_address", "Enter the project address.")
    if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", data.possession):
        raise AuthError(422, "invalid_possession", "Choose a possession month.")
    if data.total_units < 1 or data.total_units > 10000:
        raise AuthError(422, "invalid_units", "Enter a total between 1 and 10000.")
    amenities = list(dict.fromkeys(data.amenities))
    allowed = _stored_amenities(db)
    if allowed and any(item not in allowed for item in amenities):
        raise AuthError(422, "unknown_amenity", "Choose amenities from the list.")
    if not allowed and any(len(item.strip()) < 2 or len(item.strip()) > 40 for item in amenities):
        raise AuthError(422, "unknown_amenity", "Choose amenities from the list.")
    return {
        "name": name,
        "category": category["name"],
        "kind": category["kind"],
        "city": city,
        "locality": locality,
        "construction": data.construction,
        "address": address,
        "description": data.description.strip()[:240],
        "rera": data.rera.strip()[:80],
        "possession": data.possession,
        "total_units": data.total_units,
        "amenities": amenities,
    }


def create_builder_project(db: Session, user: User, data, ip: str) -> dict:
    builder_id = ensure_builder(db, user)
    verification = _builder_verification(db, builder_id)
    if verification != "Approved":
        held = db.execute(
            text(
                "SELECT builder_id FROM projects WHERE idempotency_key = :idempotency_key"
            ),
            {"idempotency_key": data.idempotency_key},
        ).first()
        if held is not None and int(held[0]) == builder_id:
            return {
                "projects": list_projects(db, builder_id),
                "id": _created_id(db, data.idempotency_key),
            }
        waiting = verification in ("Submitted", "Under review")
        raise AuthError(
            422,
            "builder_not_approved",
            "Your profile is pending for approval, we need to wait until Admin accepts your profile."
            if waiting
            else "Submit your verification documents before creating a project.",
        )
    _charge_create(db, user.id, ip)
    fields = _require_project(db, data)
    builder_id = ensure_builder(db, user)
    held = db.execute(
        text(
            "SELECT builder_id FROM projects WHERE idempotency_key = :idempotency_key"
        ),
        {"idempotency_key": data.idempotency_key},
    ).first()
    if held is not None:
        if int(held[0]) != builder_id:
            raise AuthError(409, "idempotency_conflict", "That submit was already used.")
        projects = list_projects(db, builder_id)
        return {"projects": projects, "id": _created_id(db, data.idempotency_key)}
    seed_key = "n" + secrets.token_hex(4)
    try:
        db.execute(
            text(
                "INSERT INTO projects ("
                "seed_key, builder_id, name, city, locality, kind, art_seed, construction, "
                "possession, status, rera, amenities, sort_order, description, address, "
                "category, total_units, available_units, idempotency_key"
                ") VALUES ("
                ":seed_key, :builder_id, :name, :city, :locality, :kind, :art_seed, "
                ":construction, :possession, 'Pending approval', :rera, :amenities, 0, "
                ":description, :address, :category, :total_units, :total_units, :idempotency_key"
                ")"
            ),
            {
                **fields,
                "seed_key": seed_key,
                "builder_id": builder_id,
                "art_seed": secrets.randbelow(13),
                "amenities": json.dumps(fields["amenities"]),
                "idempotency_key": data.idempotency_key,
            },
        )
        record_user_audit(db, user, "Created project", fields["name"])
        db.commit()
    except IntegrityError:
        db.rollback()
        owner = db.execute(
            text("SELECT builder_id FROM projects WHERE idempotency_key = :idempotency_key"),
            {"idempotency_key": data.idempotency_key},
        ).first()
        if owner is None or int(owner[0]) != builder_id:
            raise AuthError(409, "idempotency_conflict", "That submit was already used.")
    return {"projects": list_projects(db, builder_id), "id": _created_id(db, data.idempotency_key)}


def _created_id(db: Session, idempotency_key: str) -> str:
    row = db.execute(
        text("SELECT seed_key FROM projects WHERE idempotency_key = :idempotency_key"),
        {"idempotency_key": idempotency_key},
    ).one()
    return str(row[0])


LISTING_LIMIT = 50
LAND = {"Residential plot", "Agricultural land", "Farm land", "Commercial plot"}


def _listing_row(row: dict) -> dict:
    return {
        "id": str(row["seed_key"]),
        "title": str(row["title"]),
        "category": str(row["category"]),
        "config": str(row["config"]),
        "price": _int(row["price"]),
        "area": _int(row["area"]),
        "inventory": _int(row["inventory"]),
        "listing_status": str(row["listing_status"]),
        "art_seed": _int(row["art_seed"]),
        "cover_media_id": str(row["cover_media_id"]) if row.get("cover_media_id") else "",
        "project_id": str(row["project_seed"]),
        "project_name": str(row["project_name"]),
        "kind": str(row["kind"] or "apartment"),
        "pricing": _pricing(row.get("pricing")),
    }


def list_properties(db: Session, builder_id: int) -> list[dict]:
    rows = call_procedure(
        db,
        "list_builder_properties",
        {"owner_id": builder_id, "row_limit": LISTING_LIMIT},
    )
    return [_listing_row(row) for row in rows]


def load_builder_properties(db: Session, user: User) -> dict:
    return {"properties": list_properties(db, ensure_builder(db, user))}


def _charge_listing(db: Session, user_id: int, ip: str) -> None:
    since = _utcnow() - CREATE_WINDOW
    attempts = db.execute(
        text(
            "SELECT COUNT(*) AS total FROM property_create_attempts "
            "WHERE user_id = :user_id AND created_at >= :since"
        ),
        {"user_id": user_id, "since": since},
    ).scalar()
    if attempts is not None and int(attempts) >= CREATE_LIMIT:
        raise AuthError(429, "rate_limited", "Too many listings were submitted. Try again later.")
    db.execute(
        text(
            "INSERT INTO property_create_attempts (user_id, ip, created_at) "
            "VALUES (:user_id, :ip, :created_at)"
        ),
        {"user_id": user_id, "ip": (ip or "unknown")[:64], "created_at": _utcnow()},
    )
    db.commit()


def _listing_id(db: Session, idempotency_key: str) -> str:
    row = db.execute(
        text("SELECT seed_key FROM properties WHERE idempotency_key = :idempotency_key"),
        {"idempotency_key": idempotency_key},
    ).one()
    return str(row[0])


def create_builder_property(db: Session, user: User, data, ip: str) -> dict:
    _charge_listing(db, user.id, ip)
    title = data.title.strip()
    if len(title) < 3 or len(title) > 160:
        raise AuthError(422, "invalid_title", "Enter a listing title.")
    _known_category(db, data.category)
    config = data.config.strip()
    if not config or len(config) > 40:
        raise AuthError(422, "invalid_config", "Enter the listing config.")
    if data.price < 1 or data.area < 1:
        raise AuthError(422, "invalid_price", "Enter the standard price and the area.")
    builder_id = ensure_builder(db, user)
    project = db.execute(
        text(
            "SELECT id, city, locality, possession, construction FROM projects "
            "WHERE seed_key = :seed_key AND builder_id = :builder_id"
        ),
        {"seed_key": data.project_id, "builder_id": builder_id},
    ).mappings().first()
    if project is None:
        raise AuthError(422, "unknown_project", "Choose one of your projects.")
    held = db.execute(
        text("SELECT builder_id FROM properties WHERE idempotency_key = :idempotency_key"),
        {"idempotency_key": data.idempotency_key},
    ).first()
    if held is not None:
        if int(held[0]) != builder_id:
            raise AuthError(409, "idempotency_conflict", "That submit was already used.")
        return {
            "properties": list_properties(db, builder_id),
            "id": _listing_id(db, data.idempotency_key),
        }
    place_status = (
        "Ready to move" if str(project["construction"]) == "Ready to move" else "Under construction"
    )
    plot_area = data.area if data.category in LAND else 0
    stored = read_platform_settings(db)
    listing_status = "Pending approval"
    if stored is not None and not bool(int(stored["moderation"] or 0)):
        listing_status = "Published"
    seed_key = "l" + secrets.token_hex(4)
    try:
        db.execute(
            text(
                "INSERT INTO properties ("
                "seed_key, project_id, builder_id, title, category, config, city, locality, "
                "price, area, plot_area, beds, baths, status, possession, listing_status, "
                "art_seed, sort_order, inventory, idempotency_key"
                ") VALUES ("
                ":seed_key, :project_id, :builder_id, :title, :category, :config, :city, "
                ":locality, :price, :area, :plot_area, 0, 0, :status, :possession, "
                ":listing_status, :art_seed, 0, :inventory, :idempotency_key"
                ")"
            ),
            {
                "seed_key": seed_key,
                "project_id": int(project["id"]),
                "builder_id": builder_id,
                "title": title,
                "category": data.category,
                "config": config,
                "city": str(project["city"]),
                "locality": str(project["locality"]),
                "price": data.price,
                "area": data.area,
                "plot_area": plot_area,
                "status": place_status,
                "possession": str(project["possession"]),
                "listing_status": listing_status,
                "art_seed": secrets.randbelow(13),
                "inventory": data.inventory,
                "idempotency_key": data.idempotency_key,
            },
        )
        record_user_audit(db, user, "Added listing", title)
        db.commit()
    except IntegrityError:
        db.rollback()
        owner = db.execute(
            text("SELECT builder_id FROM properties WHERE idempotency_key = :idempotency_key"),
            {"idempotency_key": data.idempotency_key},
        ).first()
        if owner is None or int(owner[0]) != builder_id:
            raise AuthError(409, "idempotency_conflict", "That submit was already used.")
    return {
        "properties": list_properties(db, builder_id),
        "id": _listing_id(db, data.idempotency_key),
    }


PRICE_LIMIT = 10


def _pricing(value):
    if isinstance(value, str):
        value = json.loads(value) if value else None
    if not isinstance(value, dict):
        return None
    units = value.get("units") or []
    return {
        "parking": _int(value.get("parking")),
        "club": _int(value.get("club")),
        "reg": float(value.get("reg") or 0),
        "maint": float(value.get("maint") or 0),
        "other": _int(value.get("other")),
        "floor_rise": _int(value.get("floor_rise")),
        "units": [
            {"u": str(item.get("u") or ""), "adj": _int(item.get("adj"))}
            for item in units
            if isinstance(item, dict) and item.get("u")
        ],
    }


def _charge_pricing(db: Session, user_id: int, ip: str) -> None:
    since = _utcnow() - CREATE_WINDOW
    attempts = db.execute(
        text(
            "SELECT COUNT(*) AS total FROM pricing_save_attempts "
            "WHERE user_id = :user_id AND created_at >= :since"
        ),
        {"user_id": user_id, "since": since},
    ).scalar()
    if attempts is not None and int(attempts) >= PRICE_LIMIT:
        raise AuthError(429, "rate_limited", "Too many pricing saves. Try again later.")
    db.execute(
        text(
            "INSERT INTO pricing_save_attempts (user_id, ip, created_at) "
            "VALUES (:user_id, :ip, :created_at)"
        ),
        {"user_id": user_id, "ip": (ip or "unknown")[:64], "created_at": _utcnow()},
    )
    db.commit()


def save_builder_pricing(db: Session, user: User, seed_key: str, data, ip: str) -> dict:
    _charge_pricing(db, user.id, ip)
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,16}", seed_key):
        raise AuthError(404, "not_found", "That listing was not found.")
    names = []
    units = []
    for item in data.units:
        name = item.u.strip()
        if not name or len(name) > 16:
            raise AuthError(422, "invalid_unit", "Enter a unit name.")
        if name in names:
            raise AuthError(422, "duplicate_unit", "Each unit name can be used once.")
        names.append(name)
        units.append({"u": name, "adj": item.adj})
    stored = {
        "parking": data.parking,
        "club": data.club,
        "reg": round(float(data.reg), 2),
        "maint": round(float(data.maint), 2),
        "other": data.other,
        "floor_rise": data.floor_rise,
        "units": units,
    }
    builder_id = ensure_builder(db, user)
    result = db.execute(
        text(
            "UPDATE properties SET price = :price, pricing = :pricing "
            "WHERE seed_key = :seed_key AND builder_id = :builder_id"
        ),
        {
            "price": data.price,
            "pricing": json.dumps(stored),
            "seed_key": seed_key,
            "builder_id": builder_id,
        },
    )
    if result.rowcount == 0:
        db.rollback()
        raise AuthError(404, "not_found", "That listing was not found.")
    record_user_audit(db, user, "Updated pricing", seed_key)
    db.commit()
    return {"id": seed_key, "price": data.price, "pricing": stored}


OFFER_LIMIT = 10
ELIGIBLE = {
    "All units of this type",
    "Floors 6–28 only",
    "Tower A only",
    "Selected unit numbers",
}


def _day(value):
    if hasattr(value, "isoformat"):
        return value.isoformat()
    return str(value or "")


def _json_list(value):
    if value is None:
        return []
    if isinstance(value, (bytes, bytearray)):
        value = value.decode()
    if isinstance(value, str):
        value = json.loads(value) if value else []
    return value if isinstance(value, list) else []


def _offer_tiers(value):
    return _json_list(value)


def _offer_updates(value):
    stored = []
    for item in _json_list(value):
        if not isinstance(item, dict):
            continue
        message = str(item.get("text") or "").strip()
        if not message:
            continue
        stored.append({"text": message[:240], "at": str(item.get("at") or "")})
    return stored[:20]


def _offer_row(row: dict) -> dict:
    return {
        "id": str(row["seed_key"]),
        "name": str(row["name"]),
        "status": str(row["status"]),
        "regular_price": _int(row["regular_price"]),
        "max_saving": _int(row["max_saving"]),
        "interested": _int(row["interested_count"]),
        "verified": _int(row["verified_count"]),
        "closing": _day(row["closing_on"]),
        "start": _day(row["starts_on"]),
        "expiry": _day(row["expires_on"]),
        "max_buyers": _int(row["max_buyers"]),
        "eligible": str(row["eligible"] or ""),
        "conditions": str(row["conditions"] or ""),
        "description": str(row["description"] or ""),
        "type": str(row["group_type"]),
        "tiers": _offer_tiers(row["tiers"]),
        "updates": _offer_updates(row["updates"]),
        "property_id": str(row["property_seed"]),
        "property_title": str(row["property_title"]),
        "config": str(row["config"] or ""),
        "listing_status": str(row["listing_status"]),
        "project_name": str(row["project_name"]),
        "price": _int(row["property_price"]),
    }


def list_offers(db: Session, builder_id: int) -> list[dict]:
    rows = call_procedure(
        db,
        "list_builder_offers",
        {"owner_id": builder_id, "row_limit": LISTING_LIMIT},
    )
    return [_offer_row(row) for row in rows]


def load_builder_offers(db: Session, user: User) -> dict:
    return {"offers": list_offers(db, ensure_builder(db, user))}


def _charge_offer(db: Session, user_id: int, ip: str) -> None:
    since = _utcnow() - CREATE_WINDOW
    attempts = db.execute(
        text(
            "SELECT COUNT(*) AS total FROM offer_save_attempts "
            "WHERE user_id = :user_id AND created_at >= :since"
        ),
        {"user_id": user_id, "since": since},
    ).scalar()
    if attempts is not None and int(attempts) >= OFFER_LIMIT:
        raise AuthError(429, "rate_limited", "Too many offers were saved. Try again later.")
    db.execute(
        text(
            "INSERT INTO offer_save_attempts (user_id, ip, created_at) "
            "VALUES (:user_id, :ip, :created_at)"
        ),
        {"user_id": user_id, "ip": (ip or "unknown")[:64], "created_at": _utcnow()},
    )
    db.commit()


def _parse_date(value: str, label: str):
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value or ""):
        raise AuthError(422, "invalid_date", f"Choose a valid {label}.")
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except ValueError:
        raise AuthError(422, "invalid_date", f"Choose a valid {label}.")


def _offer_fields(db: Session, data, regular: int) -> dict:
    name = data.name.strip()
    if len(name) < 4 or len(name) > 160:
        raise AuthError(422, "invalid_name", "Give the offer a name.")
    if data.eligible not in ELIGIBLE:
        raise AuthError(422, "unknown_eligible", "Choose who the offer applies to.")
    if not data.tiers:
        raise AuthError(422, "invalid_tiers", "Add at least one tier.")
    stored_settings = read_platform_settings(db)
    min_tier_gap = 1
    max_group_days = 0
    if stored_settings is not None:
        min_tier_gap = max(1, int(stored_settings["min_tier_gap"] or 1))
        max_group_days = int(stored_settings["max_group_days"] or 0)
    previous_n = 0
    previous_price = regular
    stored = []
    for index, tier in enumerate(data.tiers, start=1):
        if tier.price >= regular or tier.price >= previous_price:
            raise AuthError(422, "invalid_tier", f"Tier {index} must be cheaper than the price above it.")
        if tier.n <= previous_n:
            raise AuthError(422, "invalid_tier", f"Tier {index} must need more buyers than the tier above it.")
        if index > 1 and tier.n - previous_n < min_tier_gap:
            raise AuthError(
                422,
                "invalid_tier",
                f"Tier {index} must be at least {min_tier_gap} buyers above the tier above it.",
            )
        if tier.n > data.max_buyers:
            raise AuthError(422, "invalid_tier", "The highest tier exceeds the maximum buyers.")
        previous_n = tier.n
        previous_price = tier.price
        stored.append(
            {
                "n": tier.n,
                "price": tier.price,
                "benefit": tier.benefit.strip()[:80],
                "approved": bool(tier.approved),
            }
        )
    start = _parse_date(data.start, "start date")
    expiry = _parse_date(data.expiry, "end date")
    closing = _parse_date(data.closing, "closing date")
    if start > expiry or closing > expiry:
        raise AuthError(422, "invalid_date", "The closing date must be on or before the offer end date.")
    if max_group_days and (closing - start).days > max_group_days:
        raise AuthError(
            422,
            "invalid_date",
            f"The closing date must be within {max_group_days} days of the start date.",
        )
    return {
        "name": name,
        "eligible": data.eligible,
        "max_buyers": data.max_buyers,
        "conditions": data.conditions.strip()[:240],
        "description": data.description.strip()[:240],
        "tiers": stored,
        "start": start,
        "expiry": expiry,
        "closing": closing,
        "regular": regular,
        "max_saving": regular - stored[-1]["price"],
    }


def _link_published_listing(db: Session, property_id: int, group_id: int) -> None:
    db.execute(
        text(
            "UPDATE properties SET group_id = :group_id "
            "WHERE id = :property_id AND listing_status = 'Published'"
        ),
        {"group_id": group_id, "property_id": property_id},
    )


def _listing_for_offer(db: Session, builder_id: int, seed_key: str):
    return db.execute(
        text(
            "SELECT id, project_id, price, listing_status FROM properties "
            "WHERE seed_key = :seed_key AND builder_id = :builder_id"
        ),
        {"seed_key": seed_key, "builder_id": builder_id},
    ).mappings().first()


def _require_publish(publish: bool, listing_status: str) -> str:
    if not publish:
        return "Draft"
    if listing_status != "Published":
        raise AuthError(422, "listing_pending", "This listing is still pending approval.")
    return "Open"


def create_builder_offer(db: Session, user: User, data, ip: str) -> dict:
    _charge_offer(db, user.id, ip)
    if not re.fullmatch(r"[A-Za-z0-9_-]{8,80}", data.idempotency_key or ""):
        raise AuthError(422, "invalid_key", "That submit could not be saved.")
    builder_id = ensure_builder(db, user)
    held = db.execute(
        text("SELECT builder_id, seed_key FROM groups WHERE idempotency_key = :idempotency_key"),
        {"idempotency_key": data.idempotency_key},
    ).first()
    if held is not None:
        if int(held[0]) != builder_id:
            raise AuthError(409, "idempotency_conflict", "That submit was already used.")
        return {"offers": list_offers(db, builder_id), "id": str(held[1])}
    listing = _listing_for_offer(db, builder_id, data.property_id)
    if listing is None:
        raise AuthError(422, "unknown_property", "Choose one of your listings.")
    fields = _offer_fields(db, data, _int(listing["price"]))
    status = _require_publish(data.publish, str(listing["listing_status"]))
    seed_key = "o" + secrets.token_hex(4)
    try:
        db.execute(
            text(
                "INSERT INTO groups ("
                "seed_key, property_id, project_id, builder_id, name, group_type, status, "
                "regular_price, max_saving, interested_count, verified_count, closing_on, tiers, "
                "sort_order, description, conditions, eligible, max_buyers, starts_on, expires_on, "
                "idempotency_key"
                ") VALUES ("
                ":seed_key, :property_id, :project_id, :builder_id, :name, 'Public', :status, "
                ":regular_price, :max_saving, 0, 0, :closing_on, :tiers, 0, :description, "
                ":conditions, :eligible, :max_buyers, :starts_on, :expires_on, :idempotency_key"
                ")"
            ),
            {
                "seed_key": seed_key,
                "property_id": int(listing["id"]),
                "project_id": int(listing["project_id"]),
                "builder_id": builder_id,
                "name": fields["name"],
                "status": status,
                "regular_price": fields["regular"],
                "max_saving": fields["max_saving"],
                "closing_on": fields["closing"],
                "tiers": json.dumps(fields["tiers"]),
                "description": fields["description"],
                "conditions": fields["conditions"],
                "eligible": fields["eligible"],
                "max_buyers": fields["max_buyers"],
                "starts_on": fields["start"],
                "expires_on": fields["expiry"],
                "idempotency_key": data.idempotency_key,
            },
        )
        if status == "Open":
            group_id = db.execute(
                text("SELECT id FROM groups WHERE seed_key = :seed_key"),
                {"seed_key": seed_key},
            ).scalar()
            _link_published_listing(db, int(listing["id"]), int(group_id))
        record_user_audit(db, user, "Created group offer", fields["name"])
        db.commit()
    except IntegrityError:
        db.rollback()
        owner = db.execute(
            text("SELECT builder_id, seed_key FROM groups WHERE idempotency_key = :idempotency_key"),
            {"idempotency_key": data.idempotency_key},
        ).first()
        if owner is None or int(owner[0]) != builder_id:
            raise AuthError(409, "idempotency_conflict", "That submit was already used.")
        seed_key = str(owner[1])
    return {"offers": list_offers(db, builder_id), "id": seed_key}


def update_builder_offer(db: Session, user: User, seed_key: str, data, ip: str) -> dict:
    _charge_offer(db, user.id, ip)
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,16}", seed_key):
        raise AuthError(404, "not_found", "That offer was not found.")
    builder_id = ensure_builder(db, user)
    current = db.execute(
        text(
            "SELECT g.id AS group_id, g.property_id, p.price, p.listing_status FROM groups AS g "
            "INNER JOIN properties AS p ON p.id = g.property_id "
            "WHERE g.seed_key = :seed_key AND g.builder_id = :builder_id"
        ),
        {"seed_key": seed_key, "builder_id": builder_id},
    ).mappings().first()
    if current is None:
        raise AuthError(404, "not_found", "That offer was not found.")
    fields = _offer_fields(db, data, _int(current["price"]))
    status = _require_publish(data.publish, str(current["listing_status"]))
    if not data.publish:
        existing = db.execute(
            text("SELECT status FROM groups WHERE seed_key = :seed_key AND builder_id = :builder_id"),
            {"seed_key": seed_key, "builder_id": builder_id},
        ).scalar()
        status = "Draft" if str(existing) == "Draft" else str(existing)
    result = db.execute(
        text(
            "UPDATE groups SET name = :name, status = :status, regular_price = :regular_price, "
            "max_saving = :max_saving, closing_on = :closing_on, tiers = :tiers, "
            "description = :description, conditions = :conditions, eligible = :eligible, "
            "max_buyers = :max_buyers, starts_on = :starts_on, expires_on = :expires_on "
            "WHERE seed_key = :seed_key AND builder_id = :builder_id"
        ),
        {
            "name": fields["name"],
            "status": status,
            "regular_price": fields["regular"],
            "max_saving": fields["max_saving"],
            "closing_on": fields["closing"],
            "tiers": json.dumps(fields["tiers"]),
            "description": fields["description"],
            "conditions": fields["conditions"],
            "eligible": fields["eligible"],
            "max_buyers": fields["max_buyers"],
            "starts_on": fields["start"],
            "expires_on": fields["expiry"],
            "seed_key": seed_key,
            "builder_id": builder_id,
        },
    )
    if result.rowcount == 0:
        db.rollback()
        raise AuthError(404, "not_found", "That offer was not found.")
    if data.publish and status == "Open":
        _link_published_listing(db, int(current["property_id"]), int(current["group_id"]))
    record_user_audit(db, user, "Updated group offer", fields["name"])
    db.commit()
    return {"offers": list_offers(db, builder_id), "id": seed_key}


CONFIRM_FROM = {
    "Minimum target reached",
    "Offer pending builder confirmation",
}
LIVE_STATUS = {
    "Open",
    "Interest received",
    "Minimum target reached",
    "Offer pending builder confirmation",
    "Offer confirmed",
}
UPDATE_LIMIT = 20


def _group_for_action(db: Session, builder_id: int, seed_key: str):
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,16}", seed_key):
        raise AuthError(404, "not_found", "That group was not found.")
    row = db.execute(
        text(
            "SELECT status, tiers, updates, verified_count FROM groups "
            "WHERE seed_key = :seed_key AND builder_id = :builder_id"
        ),
        {"seed_key": seed_key, "builder_id": builder_id},
    ).mappings().first()
    if row is None:
        raise AuthError(404, "not_found", "That group was not found.")
    return row


def _reached_tier(tiers: list, verified: int) -> int:
    reached = -1
    for index, tier in enumerate(tiers):
        if verified >= _int(tier.get("n")):
            reached = index
    return reached


def set_builder_group_status(db: Session, user: User, seed_key: str, status: str, ip: str) -> dict:
    _charge_offer(db, user.id, ip)
    builder_id = ensure_builder(db, user)
    row = _group_for_action(db, builder_id, seed_key)
    current = str(row["status"])
    tiers = _offer_tiers(row["tiers"])
    if status == "Offer confirmed":
        if current not in CONFIRM_FROM:
            raise AuthError(422, "invalid_status", "This offer cannot be confirmed yet.")
        reached = _reached_tier(tiers, _int(row["verified_count"]))
        if reached < 0:
            raise AuthError(422, "invalid_status", "No tier has been reached yet.")
        for index in range(reached + 1):
            tiers[index]["approved"] = True
    elif status == "Cancelled":
        if current not in LIVE_STATUS:
            raise AuthError(422, "invalid_status", "This group cannot be cancelled.")
    elif status == "Completed":
        if current != "Booking in progress":
            raise AuthError(422, "invalid_status", "This group is not ready to complete.")
    else:
        raise AuthError(422, "invalid_status", "That status cannot be set.")
    result = db.execute(
        text(
            "UPDATE groups SET status = :status, tiers = :tiers "
            "WHERE seed_key = :seed_key AND builder_id = :builder_id AND status = :current"
        ),
        {
            "status": status,
            "tiers": json.dumps(tiers),
            "seed_key": seed_key,
            "builder_id": builder_id,
            "current": current,
        },
    )
    if result.rowcount == 0:
        db.rollback()
        raise AuthError(409, "group_changed", "That group changed. Open it again.")
    record_user_audit(db, user, "Group status → " + status, seed_key)
    db.commit()
    return {"offers": list_offers(db, builder_id), "id": seed_key}


def set_builder_group_tier(
    db: Session, user: User, seed_key: str, index: int, approved: bool, ip: str
) -> dict:
    _charge_offer(db, user.id, ip)
    builder_id = ensure_builder(db, user)
    row = _group_for_action(db, builder_id, seed_key)
    tiers = _offer_tiers(row["tiers"])
    if index < 0 or index >= len(tiers):
        raise AuthError(422, "invalid_tier", "That tier was not found.")
    tiers[index]["approved"] = bool(approved)
    result = db.execute(
        text(
            "UPDATE groups SET tiers = :tiers "
            "WHERE seed_key = :seed_key AND builder_id = :builder_id"
        ),
        {
            "tiers": json.dumps(tiers),
            "seed_key": seed_key,
            "builder_id": builder_id,
        },
    )
    if result.rowcount == 0:
        db.rollback()
        raise AuthError(404, "not_found", "That group was not found.")
    record_user_audit(db, user, "Updated group tier", seed_key)
    db.commit()
    return {"offers": list_offers(db, builder_id), "id": seed_key}


def post_builder_group_update(db: Session, user: User, seed_key: str, message: str, ip: str) -> dict:
    _charge_offer(db, user.id, ip)
    text_value = (message or "").strip()
    if not text_value or len(text_value) > 240:
        raise AuthError(422, "invalid_update", "Write an update of 240 characters or fewer.")
    builder_id = ensure_builder(db, user)
    row = _group_for_action(db, builder_id, seed_key)
    updates = _offer_updates(row["updates"])
    if len(updates) >= UPDATE_LIMIT:
        raise AuthError(422, "updates_full", "This group already has as many updates as it can hold.")
    updates.append({"text": text_value, "at": _utcnow().replace(microsecond=0).isoformat() + "Z"})
    result = db.execute(
        text(
            "UPDATE groups SET updates = :updates "
            "WHERE seed_key = :seed_key AND builder_id = :builder_id"
        ),
        {
            "updates": json.dumps(updates),
            "seed_key": seed_key,
            "builder_id": builder_id,
        },
    )
    if result.rowcount == 0:
        db.rollback()
        raise AuthError(404, "not_found", "That group was not found.")
    db.commit()
    return {"offers": list_offers(db, builder_id), "id": seed_key}


ENQUIRY_LIST = 50
ENQUIRY_SAVE_LIMIT = 10
ENQUIRY_STATUS = {"New", "Contacted", "Follow-up", "Closed", "Lost"}


def _enquiry_day(value) -> str:
    if isinstance(value, datetime):
        return value.date().isoformat()
    if hasattr(value, "isoformat"):
        return str(value.isoformat())[:10]
    return str(value or "")[:10]


def _enquiry_row(row: dict) -> dict:
    phone = str(row["buyer_phone"] or "").strip()
    return {
        "id": str(row["seed_key"]),
        "buyer_name": str(row["buyer_name"] or "Buyer"),
        "phone": phone,
        "verified": bool(phone),
        "property_id": str(row["property_seed"]),
        "property_title": str(row["property_title"]),
        "message": str(row["message"] or ""),
        "status": str(row["status"]),
        "follow": str(row["follow_up"] or ""),
        "date": _enquiry_day(row["created_at"]),
    }


def list_enquiries(db: Session, builder_id: int) -> list[dict]:
    rows = call_procedure(
        db,
        "list_builder_enquiries",
        {"owner_id": builder_id, "row_limit": ENQUIRY_LIST},
    )
    return [_enquiry_row(row) for row in rows]


def load_builder_enquiries(db: Session, user: User) -> dict:
    return {"enquiries": list_enquiries(db, ensure_builder(db, user))}


def _charge_enquiry_save(db: Session, user_id: int, ip: str) -> None:
    since = _utcnow() - CREATE_WINDOW
    attempts = db.execute(
        text(
            "SELECT COUNT(*) AS total FROM enquiry_save_attempts "
            "WHERE user_id = :user_id AND created_at >= :since"
        ),
        {"user_id": user_id, "since": since},
    ).scalar()
    if attempts is not None and int(attempts) >= ENQUIRY_SAVE_LIMIT:
        raise AuthError(429, "rate_limited", "Too many enquiry updates. Try again later.")
    db.execute(
        text(
            "INSERT INTO enquiry_save_attempts (user_id, ip, created_at) "
            "VALUES (:user_id, :ip, :created_at)"
        ),
        {"user_id": user_id, "ip": (ip or "unknown")[:64], "created_at": _utcnow()},
    )
    db.commit()


def update_builder_enquiry(
    db: Session, user: User, seed_key: str, status: str | None, follow: str | None, ip: str
) -> dict:
    if status is None and follow is None:
        raise AuthError(422, "invalid_status", "Choose a status or a follow-up note.")
    if status is not None and status not in ENQUIRY_STATUS:
        raise AuthError(422, "invalid_status", "Choose a status from the list.")
    _charge_enquiry_save(db, user.id, ip)
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,16}", seed_key or ""):
        raise AuthError(404, "not_found", "That enquiry was not found.")
    builder_id = ensure_builder(db, user)
    current = db.execute(
        text(
            "SELECT e.status, e.follow_up FROM buyer_enquiries AS e "
            "INNER JOIN properties AS p ON p.id = e.property_id "
            "WHERE e.seed_key = :seed_key AND p.builder_id = :builder_id"
        ),
        {"seed_key": seed_key, "builder_id": builder_id},
    ).mappings().first()
    if current is None:
        raise AuthError(404, "not_found", "That enquiry was not found.")
    next_status = str(current["status"]) if status is None else status
    next_follow = str(current["follow_up"] or "") if follow is None else follow.strip()[:240]
    result = db.execute(
        text(
            "UPDATE buyer_enquiries AS e "
            "INNER JOIN properties AS p ON p.id = e.property_id "
            "SET e.status = :status, e.follow_up = :follow "
            "WHERE e.seed_key = :seed_key AND p.builder_id = :builder_id"
        ),
        {
            "status": next_status,
            "follow": next_follow,
            "seed_key": seed_key,
            "builder_id": builder_id,
        },
    )
    if result.rowcount == 0:
        db.rollback()
        raise AuthError(404, "not_found", "That enquiry was not found.")
    record_user_audit(db, user, "Updated enquiry", seed_key)
    db.commit()
    return {"enquiries": list_enquiries(db, builder_id), "id": seed_key}


VISIT_LIST = 50
VISIT_SAVE_LIMIT = 10
PROPOSE_ON = date(2026, 11, 30)
PROPOSE_SLOT = "11:30 AM"
PROPOSE_NOTE = "Moved by builder"


def _visit_row(row: dict) -> dict:
    return {
        "id": str(row["id"]),
        "date": _enquiry_day(row["visit_on"]),
        "slot": str(row["slot"]),
        "status": str(row["status"]),
        "note": str(row["note"] or ""),
        "buyer_name": str(row["buyer_name"] or "Buyer"),
        "property_title": str(row["property_title"]),
        "project_name": str(row["project_name"]),
    }


def list_portal_visits(db: Session, builder_id: int) -> list[dict]:
    rows = call_procedure(
        db,
        "list_builder_visits",
        {"owner_id": builder_id, "row_limit": VISIT_LIST},
    )
    return [_visit_row(row) for row in rows]


def load_builder_visits(db: Session, user: User) -> dict:
    return {"visits": list_portal_visits(db, ensure_builder(db, user))}


def _charge_visit_save(db: Session, user_id: int, ip: str) -> None:
    since = _utcnow() - CREATE_WINDOW
    attempts = db.execute(
        text(
            "SELECT COUNT(*) AS total FROM visit_save_attempts "
            "WHERE user_id = :user_id AND created_at >= :since"
        ),
        {"user_id": user_id, "since": since},
    ).scalar()
    if attempts is not None and int(attempts) >= VISIT_SAVE_LIMIT:
        raise AuthError(429, "rate_limited", "Too many visit updates. Try again later.")
    db.execute(
        text(
            "INSERT INTO visit_save_attempts (user_id, ip, created_at) "
            "VALUES (:user_id, :ip, :created_at)"
        ),
        {"user_id": user_id, "ip": (ip or "unknown")[:64], "created_at": _utcnow()},
    )
    db.commit()


def _visit_key(value: str) -> int:
    if not re.fullmatch(r"[1-9][0-9]{0,17}", value or ""):
        raise AuthError(404, "not_found", "That visit was not found.")
    return int(value)


def update_builder_visit(db: Session, user: User, visit_key: str, status: str, ip: str) -> dict:
    if status not in {"Confirmed", "Cancelled", "Rescheduled"}:
        raise AuthError(422, "invalid_status", "That visit update is not available.")
    _charge_visit_save(db, user.id, ip)
    visit_id = _visit_key(visit_key)
    builder_id = ensure_builder(db, user)
    current = db.execute(
        text(
            "SELECT v.user_id, v.property_id, v.status FROM site_visits AS v "
            "INNER JOIN properties AS p ON p.id = v.property_id "
            "WHERE v.id = :visit_id AND p.builder_id = :builder_id"
        ),
        {"visit_id": visit_id, "builder_id": builder_id},
    ).mappings().first()
    if current is None:
        raise AuthError(404, "not_found", "That visit was not found.")
    held = str(current["status"])
    if status == "Confirmed":
        if held not in {"Requested", "Rescheduled"}:
            raise AuthError(422, "invalid_status", "This visit cannot be confirmed.")
        result = db.execute(
            text(
                "UPDATE site_visits SET status = 'Confirmed', updated_at = :updated_at "
                "WHERE id = :visit_id"
            ),
            {"updated_at": _utcnow(), "visit_id": visit_id},
        )
    elif status == "Cancelled":
        if held == "Cancelled":
            db.rollback()
            return {"visits": list_portal_visits(db, builder_id), "id": str(visit_id)}
        result = db.execute(
            text(
                "UPDATE site_visits SET status = 'Cancelled', updated_at = :updated_at "
                "WHERE id = :visit_id"
            ),
            {"updated_at": _utcnow(), "visit_id": visit_id},
        )
    else:
        if held == "Cancelled":
            raise AuthError(422, "invalid_status", "This visit can no longer be changed.")
        taken = db.execute(
            text(
                "SELECT id FROM site_visits "
                "WHERE user_id = :user_id AND property_id = :property_id "
                "AND visit_on = :visit_on AND slot = :slot "
                "AND status IN ('Requested', 'Confirmed', 'Rescheduled') "
                "AND id <> :visit_id"
            ),
            {
                "user_id": int(current["user_id"]),
                "property_id": int(current["property_id"]),
                "visit_on": PROPOSE_ON,
                "slot": PROPOSE_SLOT,
                "visit_id": visit_id,
            },
        ).first()
        if taken is not None:
            raise AuthError(409, "visit_taken", "That buyer already has a visit at that time.")
        result = db.execute(
            text(
                "UPDATE site_visits SET visit_on = :visit_on, slot = :slot, "
                "status = 'Rescheduled', note = :note, updated_at = :updated_at "
                "WHERE id = :visit_id"
            ),
            {
                "visit_on": PROPOSE_ON,
                "slot": PROPOSE_SLOT,
                "note": PROPOSE_NOTE,
                "updated_at": _utcnow(),
                "visit_id": visit_id,
            },
        )
    if result.rowcount == 0:
        db.rollback()
        raise AuthError(404, "not_found", "That visit was not found.")
    record_user_audit(db, user, "Updated site visit", str(visit_id) + " → " + status)
    db.commit()
    return {"visits": list_portal_visits(db, builder_id), "id": str(visit_id)}


NOTE_LIMIT = 50
_NOTE_KEY = re.compile(r"^(enquiry|visit|project|listing|verification|join):[1-9][0-9]{0,17}$")


def _note_time(value) -> str:
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.isoformat(sep=" ")
    return str(value)


def list_portal_notifications(db: Session, builder_id: int, user_id: int) -> list[dict]:
    rows = call_procedure(
        db,
        "list_builder_notifications",
        {"owner_id": builder_id, "reader_id": user_id, "row_limit": NOTE_LIMIT},
    )
    return [
        {
            "id": str(row["source_key"]),
            "title": str(row["title"]),
            "body": str(row["body"] or ""),
            "created_at": _note_time(row["created_at"]),
            "icon": str(row["icon_name"]),
            "page": str(row["page_name"]),
            "read": bool(row["is_read"]),
        }
        for row in rows
    ]


def load_builder_notifications(db: Session, user: User) -> dict:
    return {"notifications": list_portal_notifications(db, ensure_builder(db, user), user.id)}


def mark_builder_notifications(db: Session, user: User, keys: list[str]) -> dict:
    chosen = []
    for key in keys:
        if _NOTE_KEY.fullmatch(key or "") and key not in chosen:
            chosen.append(key)
        if len(chosen) == NOTE_LIMIT:
            break
    builder_id = ensure_builder(db, user)
    allowed = {row["id"] for row in list_portal_notifications(db, builder_id, user.id)}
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
    return {"notifications": list_portal_notifications(db, builder_id, user.id)}
