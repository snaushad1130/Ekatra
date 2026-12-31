from datetime import datetime, timedelta, timezone

from sqlalchemy import text
from sqlalchemy.orm import Session

CHART_STATUSES = (
    "Open",
    "Interest received",
    "Minimum target reached",
    "Offer confirmed",
    "Booking in progress",
    "Completed",
    "Expired",
    "Cancelled",
)
WEEK_COUNT = 8


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _int(value) -> int:
    return int(value or 0)


def _month_start(moment: datetime) -> datetime:
    return moment.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def _add_month(moment: datetime) -> datetime:
    if moment.month == 12:
        return moment.replace(year=moment.year + 1, month=1)
    return moment.replace(month=moment.month + 1)


def _previous_month(moment: datetime) -> datetime:
    if moment.month == 1:
        return moment.replace(year=moment.year - 1, month=12)
    return moment.replace(month=moment.month - 1)


def _week_starts(moment: datetime) -> list[datetime]:
    monday = (moment - timedelta(days=moment.weekday())).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    return [monday - timedelta(weeks=WEEK_COUNT - 1 - index) for index in range(WEEK_COUNT)]


def _day(value) -> str:
    if isinstance(value, datetime):
        return value.date().isoformat()
    if hasattr(value, "isoformat"):
        return str(value.isoformat())[:10]
    return str(value)[:10]


def _week_counts(db: Session, statement: str, since: datetime) -> dict:
    rows = db.execute(text(statement), {"since": since}).mappings()
    return {_day(row["week_start"]): _int(row["total"]) for row in rows}


def _attention(db: Session) -> list[dict]:
    company = db.execute(
        text(
            "SELECT name FROM builders "
            "WHERE verification IN ('Submitted', 'Under review') "
            "ORDER BY id DESC LIMIT 1"
        )
    ).scalar()
    listing = db.execute(
        text(
            "SELECT title FROM properties "
            "WHERE listing_status = 'Pending approval' "
            "ORDER BY id DESC LIMIT 1"
        )
    ).scalar()
    project = db.execute(
        text(
            "SELECT name FROM projects "
            "WHERE status = 'Pending approval' "
            "ORDER BY id DESC LIMIT 1"
        )
    ).scalar()
    rows = []
    if company:
        rows.append(
            {
                "title": "Builder verification submitted",
                "body": str(company),
                "page": "a-verify",
                "icon": "shield",
            }
        )
    if listing:
        rows.append(
            {
                "title": "Listing awaiting approval",
                "body": str(listing),
                "page": "a-listings",
                "icon": "building",
            }
        )
    if project:
        rows.append(
            {
                "title": "Project pending approval",
                "body": str(project),
                "page": "a-projects",
                "icon": "layers",
            }
        )
    return rows[:3]


def load_admin_overview(db: Session) -> dict:
    now = _utcnow()
    this_month = _month_start(now)
    next_month = _add_month(this_month)
    last_month = _previous_month(this_month)
    weeks = _week_starts(now)
    buyer_weeks = _week_counts(
        db,
        "SELECT DATE(created_at - INTERVAL WEEKDAY(created_at) DAY) AS week_start, "
        "COUNT(*) AS total FROM users "
        "WHERE role = 'buyer' AND created_at >= :since "
        "GROUP BY DATE(created_at - INTERVAL WEEKDAY(created_at) DAY)",
        weeks[0],
    )
    join_weeks = _week_counts(
        db,
        "SELECT DATE(created_at - INTERVAL WEEKDAY(created_at) DAY) AS week_start, "
        "COUNT(*) AS total FROM group_members "
        "WHERE created_at >= :since "
        "GROUP BY DATE(created_at - INTERVAL WEEKDAY(created_at) DAY)",
        weeks[0],
    )
    totals = db.execute(
        text(
            "SELECT "
            "(SELECT COUNT(*) FROM users WHERE role = 'buyer') AS buyers, "
            "(SELECT COUNT(*) FROM users WHERE role = 'buyer' "
            "AND created_at >= :this_month AND created_at < :next_month) AS buyers_this_month, "
            "(SELECT COUNT(*) FROM users WHERE role = 'buyer' "
            "AND created_at >= :last_month AND created_at < :this_month) AS buyers_last_month, "
            "(SELECT COUNT(*) FROM builders) AS builders, "
            "(SELECT COUNT(*) FROM builders WHERE verification = 'Approved') AS verified_builders, "
            "(SELECT COUNT(*) FROM groups WHERE status IN ("
            "'Open', 'Interest received', 'Minimum target reached', "
            "'Offer pending builder confirmation', 'Offer confirmed'"
            ")) AS live_groups, "
            "(SELECT COALESCE(SUM(interested_count), 0) FROM groups WHERE status IN ("
            "'Open', 'Interest received', 'Minimum target reached', "
            "'Offer pending builder confirmation', 'Offer confirmed'"
            ")) AS interested, "
            "(SELECT COUNT(*) FROM groups WHERE status = 'Draft') AS drafts, "
            "(SELECT COUNT(*) FROM builders WHERE verification IN ("
            "'Submitted', 'Under review')) AS verifications, "
            "(SELECT COUNT(*) FROM properties WHERE listing_status = 'Pending approval') AS listings, "
            "(SELECT COUNT(*) FROM complaints WHERE status <> 'Resolved') AS complaints"
        ),
        {"this_month": this_month, "next_month": next_month, "last_month": last_month},
    ).mappings().one()
    status_rows = db.execute(
        text(
            "SELECT status, COUNT(*) AS total FROM groups "
            "WHERE status IN ("
            "'Open', 'Interest received', 'Minimum target reached', 'Offer confirmed', "
            "'Booking in progress', 'Completed', 'Expired', 'Cancelled'"
            ") GROUP BY status"
        )
    ).mappings()
    by_status = {str(row["status"]): _int(row["total"]) for row in status_rows}
    return {
        "buyers": _int(totals["buyers"]),
        "buyers_this_month": _int(totals["buyers_this_month"]),
        "buyers_last_month": _int(totals["buyers_last_month"]),
        "builders": _int(totals["builders"]),
        "verified_builders": _int(totals["verified_builders"]),
        "live_groups": _int(totals["live_groups"]),
        "interested": _int(totals["interested"]),
        "drafts": _int(totals["drafts"]),
        "verifications": _int(totals["verifications"]),
        "listings": _int(totals["listings"]),
        "complaints": _int(totals["complaints"]),
        "booking_value": 0,
        "weeks": [
            {
                "label": start.strftime("%d %b").lstrip("0"),
                "buyers": buyer_weeks.get(start.date().isoformat(), 0),
                "joins": join_weeks.get(start.date().isoformat(), 0),
            }
            for start in weeks
        ],
        "statuses": [{"status": status, "total": by_status.get(status, 0)} for status in CHART_STATUSES],
        "attention": _attention(db),
    }


CLOSED_STATUSES = (
    "Completed",
    "Booking in progress",
    "Expired",
    "Cancelled",
)
BUILDER_LIMIT = 20
CITY_LIMIT = 12
GROUP_LIMIT = 50


def load_admin_reports(db: Session) -> dict:
    totals = db.execute(
        text(
            "SELECT COALESCE(SUM(interested_count), 0) AS interested, "
            "COALESCE(SUM(verified_count), 0) AS verified FROM groups"
        )
    ).mappings().one()
    status_rows = db.execute(
        text(
            "SELECT status, COUNT(*) AS total FROM groups "
            "WHERE status IN ('Completed', 'Booking in progress', 'Expired', 'Cancelled') "
            "GROUP BY status"
        )
    ).mappings()
    by_status = {str(row["status"]): _int(row["total"]) for row in status_rows}
    builders = db.execute(
        text(
            "SELECT b.name AS name, COALESCE(SUM(g.interested_count), 0) AS interested "
            "FROM builders AS b "
            "LEFT JOIN groups AS g ON g.builder_id = b.id "
            "WHERE b.verification = 'Approved' "
            "GROUP BY b.id, b.name "
            "ORDER BY interested DESC, b.name "
            "LIMIT :row_limit"
        ),
        {"row_limit": BUILDER_LIMIT},
    ).mappings()
    listings = db.execute(
        text(
            "SELECT city, COUNT(*) AS total FROM properties "
            "GROUP BY city "
            "ORDER BY total DESC, city "
            "LIMIT :row_limit"
        ),
        {"row_limit": CITY_LIMIT},
    ).mappings()
    interest = db.execute(
        text(
            "SELECT p.city AS city, COALESCE(SUM(g.interested_count), 0) AS total "
            "FROM groups AS g "
            "INNER JOIN properties AS p ON p.id = g.property_id "
            "GROUP BY p.city "
            "HAVING COALESCE(SUM(g.interested_count), 0) > 0 "
            "ORDER BY total DESC, p.city "
            "LIMIT :row_limit"
        ),
        {"row_limit": CITY_LIMIT},
    ).mappings()
    groups = db.execute(
        text(
            "SELECT name, status, interested_count, verified_count FROM groups "
            "ORDER BY id DESC LIMIT :row_limit"
        ),
        {"row_limit": GROUP_LIMIT},
    ).mappings()
    return {
        "interested": _int(totals["interested"]),
        "verified": _int(totals["verified"]),
        "accepted": 0,
        "booking_requests": 0,
        "confirmed": 0,
        "outcomes": [{"status": status, "total": by_status.get(status, 0)} for status in CLOSED_STATUSES],
        "builders": [
            {"name": str(row["name"]), "interested": _int(row["interested"])} for row in builders
        ],
        "listings": [{"city": str(row["city"]), "total": _int(row["total"])} for row in listings],
        "interest": [{"city": str(row["city"]), "total": _int(row["total"])} for row in interest],
        "groups": [
            {
                "name": str(row["name"]),
                "status": str(row["status"]),
                "interested": _int(row["interested_count"]),
                "verified": _int(row["verified_count"]),
            }
            for row in groups
        ],
    }
