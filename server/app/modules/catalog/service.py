import json
from datetime import date

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.db import call_procedure

CITY_LIMIT = 50
CATEGORY_LIMIT = 50
FEATURED_LIMIT = 4
BUILDER_LIMIT = 24
PROJECT_LIMIT = 3
TESTIMONIAL_LIMIT = 12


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


SAVED_PAGE_LIMIT = 50
COMPARE_PAGE_LIMIT = 4


def load_saved_cards(db: Session, user_id: int, row_limit: int = 3) -> dict:
    limit = row_limit if 1 <= row_limit <= SAVED_PAGE_LIMIT else 3
    rows = call_procedure(db, "list_saved_cards", {"user_id": user_id, "row_limit": limit})
    count = db.execute(
        text(
            "SELECT COUNT(*) FROM saved_properties AS s "
            "INNER JOIN properties AS p ON p.id = s.property_id "
            "WHERE s.user_id = :user_id AND p.listing_status = 'Published'"
        ),
        {"user_id": user_id},
    ).scalar()
    return {"count": _int(count), "properties": [_property_row(row) for row in rows]}


def load_compared_cards(db: Session, user_id: int) -> list:
    rows = call_procedure(
        db, "list_compared_cards", {"user_id": user_id, "row_limit": COMPARE_PAGE_LIMIT}
    )
    return [_explore_row(row) for row in rows]


def load_dashboard_recommendations(db: Session, user_id: int) -> list:
    rows = call_procedure(
        db, "list_dashboard_recommendations", {"user_id": user_id, "row_limit": 3}
    )
    return [_property_row(row) for row in rows]


def load_catalog_home(db: Session) -> dict:
    cities = call_procedure(db, "list_home_cities", {"row_limit": CITY_LIMIT})
    categories = call_procedure(db, "list_home_categories", {"row_limit": CATEGORY_LIMIT})
    properties = call_procedure(db, "list_featured_properties", {"row_limit": FEATURED_LIMIT})
    builders = call_procedure(db, "list_home_builders", {"row_limit": BUILDER_LIMIT})
    projects = call_procedure(db, "list_recent_projects", {"row_limit": PROJECT_LIMIT})
    testimonials = call_procedure(db, "list_testimonials", {"row_limit": TESTIMONIAL_LIMIT})
    return {
        "cities": [_text(row["name"]) for row in cities],
        "categories": [
            {
                "name": _text(row["name"]),
                "icon": _text(row["icon"]),
                "kind": _text(row["kind"]),
                "listing_count": _int(row["listing_count"]),
            }
            for row in categories
        ],
        "properties": [_property_row(row) for row in properties],
        "builders": [_builder_row(row) for row in builders],
        "projects": [_project_row(row) for row in projects],
        "testimonials": [
            {
                "author_name": _text(row["author_name"]),
                "role": _text(row["role"]),
                "body": _text(row["body"]),
            }
            for row in testimonials
        ],
    }


def _builder_row(row: dict) -> dict:
    return {
        "seed_key": _text(row["seed_key"]),
        "name": _text(row["name"]),
        "since_year": _int(row["since_year"]),
        "projects_delivered": _int(row["projects_delivered"]),
        "verification": _text(row["verification"]),
        "logo_tone": _int(row["logo_tone"]),
    }


def _project_row(row: dict) -> dict:
    return {
        "seed_key": _text(row["seed_key"]),
        "name": _text(row["name"]),
        "city": _text(row["city"]),
        "locality": _text(row["locality"]),
        "kind": _text(row["kind"]),
        "art_seed": _int(row["art_seed"]),
        "construction": _text(row["construction"]),
        "possession": _text(row["possession"]),
        "status": _text(row["status"]),
        "rera": _text(row["rera"]),
        "address": _text(row["address"]) if row.get("address") else "",
        "total_units": _int(row["total_units"]) if row.get("total_units") is not None else 0,
        "available_units": _int(row["available_units"]) if row.get("available_units") is not None else 0,
        "cover_media_id": _text(row["cover_media_id"]) if row.get("cover_media_id") else "",
        "builder_seed": _text(row["builder_seed"]),
        "builder_name": _text(row["builder_name"]),
        "since_year": _int(row["since_year"]),
        "projects_delivered": _int(row["projects_delivered"]),
        "verification": _text(row["verification"]),
        "logo_tone": _int(row["logo_tone"]),
    }


def _property_row(row: dict) -> dict:
    return {
        "seed_key": _text(row["seed_key"]),
        "title": _text(row["title"]),
        "category": _text(row["category"]),
        "config": _text(row["config"]),
        "city": _text(row["city"]),
        "locality": _text(row["locality"]),
        "price": _int(row["price"]),
        "area": _int(row["area"]),
        "beds": _int(row["beds"]),
        "baths": _int(row["baths"]),
        "status": _text(row["status"]),
        "listing_status": _text(row["listing_status"]),
        "art_seed": _int(row["art_seed"]),
        "inventory": _int(row["inventory"]) if row.get("inventory") is not None else 0,
        "pricing": _pricing(row.get("pricing")),
        "cover_media_id": _text(row["cover_media_id"]) if row.get("cover_media_id") else "",
        "group_seed": _text(row["group_seed"]),
        "group_name": _text(row["group_name"]),
        "group_type": _text(row["group_type"]),
        "group_status": _text(row["group_status"]),
        "regular_price": _int(row["regular_price"]),
        "interested_count": _int(row["interested_count"]),
        "verified_count": _int(row["verified_count"]),
        "closing_on": _day(row["closing_on"]),
        "tiers": _tiers(row["tiers"]),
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


PAGE_SIZE = 12
SORTS = {"relevance", "low", "high", "sqft", "group"}


def _optional_int(value) -> int | None:
    if value is None or value == "":
        return None
    return int(value)


def _json_list(value) -> list:
    if isinstance(value, str):
        value = json.loads(value)
    if not isinstance(value, list):
        return []
    return value


def _pricing(value):
    if isinstance(value, str):
        value = json.loads(value) if value else None
    if not isinstance(value, dict):
        return None
    return {
        "parking": _int(value.get("parking")),
        "club": _int(value.get("club")),
        "reg": float(value.get("reg") or 0),
        "maint": float(value.get("maint") or 0),
        "other": _int(value.get("other")),
    }


def _rate(value) -> float:
    if value is None or value == "":
        return 0.0
    return float(value)


def load_explore_listings(db: Session, filters: dict) -> dict:
    sort_key = filters.get("sort") or "relevance"
    if sort_key not in SORTS:
        sort_key = "relevance"
    offset = _optional_int(filters.get("offset")) or 0
    if offset < 0:
        offset = 0
    if offset > 10000:
        offset = 10000
    amenities = [
        item.strip()
        for item in (filters.get("amenities") or [])
        if isinstance(item, str) and item.strip()
    ]
    shared = {
        "q": (filters.get("q") or "").strip()[:160],
        "city_name": (filters.get("city") or "").strip()[:80],
        "locality_name": (filters.get("locality") or "").strip()[:80],
        "category_name": (filters.get("category") or "").strip()[:80],
        "config_prefix": (filters.get("config") or "").strip()[:40],
        "min_budget": _optional_int(filters.get("min_budget")),
        "max_budget": _optional_int(filters.get("max_budget")),
        "min_area": _optional_int(filters.get("min_area")),
        "min_plot": _optional_int(filters.get("min_plot")),
        "min_beds": _optional_int(filters.get("beds")),
        "min_baths": _optional_int(filters.get("baths")),
        "status_name": (filters.get("status") or "").strip()[:40],
        "possession_by": (filters.get("possession") or "").strip()[:7],
        "builder_key": (filters.get("builder") or "").strip()[:16],
        "rera_only": 1 if filters.get("rera") else 0,
        "amenity_list": json.dumps(amenities),
        "group_only": 1 if filters.get("group") else 0,
        "min_interested": _optional_int(filters.get("min_interested")),
        "max_group_min": _optional_int(filters.get("max_group_min")),
    }
    rows = call_procedure(
        db,
        "list_explore_listings",
        {**shared, "sort_key": sort_key, "row_limit": PAGE_SIZE, "row_offset": offset},
    )
    counted = call_procedure(db, "count_explore_listings", shared)
    total = _int(counted[0]["total"]) if counted else 0
    localities: list[str] = []
    if shared["city_name"]:
        localities = [
            _text(row["locality"])
            for row in call_procedure(
                db, "list_explore_localities", {"city_name": shared["city_name"]}
            )
        ]
    names = db.execute(
        text(
            "SELECT name FROM categories WHERE enabled = 1 "
            "ORDER BY sort_order, id LIMIT :row_limit"
        ),
        {"row_limit": 50},
    ).scalars()
    return {
        "total": total,
        "listings": [_explore_row(row) for row in rows],
        "localities": localities,
        "categories": [_text(name) for name in names],
        "amenities": [
            _text(row["amenity"])
            for row in call_procedure(db, "list_catalog_amenities", {"row_limit": 50})
        ],
    }


def _explore_row(row: dict) -> dict:
    listed = _property_row(row)
    listed["plot_area"] = _int(row["plot_area"])
    listed["property_possession"] = _text(row["property_possession"])
    listed["project_amenities"] = _json_list(row["project_amenities"])
    listed["project_address"] = _text(row["project_address"]) if row.get("project_address") else ""
    return listed


LOCALITY_LIMIT = 50
AMENITY_LIMIT = 50
RECENT_LIMIT = 6


def load_recent_cards(db: Session, user_id: int) -> list:
    rows = call_procedure(db, "list_recent_cards", {"user_id": user_id, "row_limit": RECENT_LIMIT})
    return [_property_row(row) for row in rows]


def load_catalog(db: Session, city: str = "") -> dict:
    city_name = (city or "").strip()[:80]
    cities = call_procedure(db, "list_home_cities", {"row_limit": CITY_LIMIT})
    categories = call_procedure(db, "list_home_categories", {"row_limit": CATEGORY_LIMIT})
    amenities = call_procedure(db, "list_catalog_amenities", {"row_limit": AMENITY_LIMIT})
    localities: list[str] = []
    if city_name:
        localities = [
            _text(row["locality"])
            for row in call_procedure(
                db,
                "list_catalog_localities",
                {"city_name": city_name, "row_limit": LOCALITY_LIMIT},
            )
        ]
    settings_rows = call_procedure(db, "get_platform_settings")
    settings = settings_rows[0] if settings_rows else {}
    return {
        "cities": [_text(row["name"]) for row in cities],
        "categories": [
            {
                "name": _text(row["name"]),
                "icon": _text(row["icon"]),
                "kind": _text(row["kind"]),
                "group_name": _text(row["group_name"]),
            }
            for row in categories
        ],
        "amenities": [_text(row["amenity"]) for row in amenities],
        "localities": localities,
        "contact": {
            "email": _text(settings.get("support_email")),
            "phone": _text(settings.get("support_phone")),
            "hours": _text(settings.get("support_hours")),
            "address": _text(settings.get("support_address")),
        },
        "rates": {
            "gst_residential_uc": _rate(settings.get("gst_residential_uc")),
            "gst_other_uc": _rate(settings.get("gst_other_uc")),
            "gst_ready": _rate(settings.get("gst_ready")),
            "stamp_duty_pct": _rate(settings.get("stamp_duty_pct")),
        },
    }
