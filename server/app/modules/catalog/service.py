import json
from datetime import date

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
        "builder_seed": _text(row["builder_seed"]),
        "builder_name": _text(row["builder_name"]),
        "since_year": _int(row["since_year"]),
        "projects_delivered": _int(row["projects_delivered"]),
        "verification": _text(row["verification"]),
        "logo_tone": _int(row["logo_tone"]),
    }
