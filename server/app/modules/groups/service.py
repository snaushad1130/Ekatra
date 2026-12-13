import json
from datetime import date

from sqlalchemy.orm import Session

from app.core.db import call_procedure

GROUP_LIMIT = 3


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
