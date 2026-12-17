import json
import secrets
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AuthError
from app.modules.groups.service import approved_unit_price
from app.modules.identity.models import User

LIST_LIMIT = 50
ATTEMPT_LIMIT = 10
ATTEMPT_WINDOW = timedelta(minutes=15)
TOKEN_AMOUNT = 500_000
REQUEST_STATUS = "Awaiting builder"
TOKEN_STATUS = "Token pending"
AGREEMENT_STATUS = "Agreement pending"
CONFIRMED_STATUS = "Confirmed"
BOOKABLE = {"Offer confirmed", "Booking in progress"}
COUNT_STATUSES = (REQUEST_STATUS, TOKEN_STATUS, AGREEMENT_STATUS, CONFIRMED_STATUS)

_BOOKING_COLUMNS = (
    "SELECT b.id, b.seed_key, b.unit, b.price, b.status, b.step, b.created_at, "
    "p.seed_key AS property_seed, p.title AS property_title, "
    "pr.name AS project_name, "
    "g.seed_key AS group_seed, g.name AS group_name, g.status AS group_status, "
    "bd.name AS builder_name, u.name AS buyer_name, "
    "pay.id AS payment_id, pay.amount AS payment_amount, pay.kind AS payment_kind, "
    "pay.status AS payment_status, pay.created_at AS payment_created "
    "FROM bookings AS b "
    "INNER JOIN users AS u ON u.id = b.user_id "
    "INNER JOIN properties AS p ON p.id = b.property_id "
    "INNER JOIN projects AS pr ON pr.id = p.project_id "
    "INNER JOIN groups AS g ON g.id = b.group_id "
    "INNER JOIN builders AS bd ON bd.id = b.builder_id "
    "LEFT JOIN payments AS pay ON pay.booking_id = b.id "
)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _int(value) -> int:
    return int(value or 0)


def _text(value) -> str:
    return "" if value is None else str(value)


def _day(value) -> str:
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    return _text(value)[:10]


def _tiers(value):
    if isinstance(value, (bytes, bytearray)):
        value = value.decode()
    if isinstance(value, str):
        value = json.loads(value) if value else []
    return value if isinstance(value, list) else []


def _charge(db: Session, user_id: int, ip: str) -> None:
    since = _utcnow() - ATTEMPT_WINDOW
    attempts = db.execute(
        text(
            "SELECT COUNT(*) AS total FROM booking_attempts "
            "WHERE user_id = :user_id AND created_at >= :since"
        ),
        {"user_id": user_id, "since": since},
    ).scalar()
    if attempts is not None and int(attempts) >= ATTEMPT_LIMIT:
        raise AuthError(429, "rate_limited", "Too many booking updates. Try again later.")
    db.execute(
        text(
            "INSERT INTO booking_attempts (user_id, ip, created_at) "
            "VALUES (:user_id, :ip, :created_at)"
        ),
        {"user_id": user_id, "ip": (ip or "unknown")[:64], "created_at": _utcnow()},
    )
    db.commit()


def _payment(row) -> dict | None:
    if not row["payment_id"]:
        return None
    return {
        "id": str(_int(row["payment_id"])),
        "amount": _int(row["payment_amount"]),
        "kind": _text(row["payment_kind"]),
        "status": _text(row["payment_status"]),
        "created_on": _day(row["payment_created"]),
    }


def _payload(row) -> dict:
    return {
        "id": _text(row["seed_key"]),
        "property_id": _text(row["property_seed"]),
        "property_title": _text(row["property_title"]),
        "project_name": _text(row["project_name"]),
        "group_id": _text(row["group_seed"]),
        "group_name": _text(row["group_name"]),
        "group_status": _text(row["group_status"]),
        "builder_name": _text(row["builder_name"]),
        "buyer_name": _text(row["buyer_name"]),
        "unit": _text(row["unit"]),
        "price": _int(row["price"]),
        "status": _text(row["status"]),
        "step": _int(row["step"]),
        "created_on": _day(row["created_at"]),
        "payment": _payment(row),
    }


def _one(db: Session, clause: str, params: dict):
    return db.execute(text(_BOOKING_COLUMNS + clause), params).mappings().first()


def _append_event(db: Session, booking_id: int, status: str, step: int) -> None:
    db.execute(
        text(
            "UPDATE bookings SET status = :status, step = :step WHERE id = :booking_id"
        ),
        {"status": status, "step": step, "booking_id": booking_id},
    )
    db.execute(
        text(
            "INSERT INTO booking_events (booking_id, status, step, created_at) "
            "VALUES (:booking_id, :status, :step, :created_at)"
        ),
        {
            "booking_id": booking_id,
            "status": status,
            "step": step,
            "created_at": _utcnow(),
        },
    )


def _known_seed(seed_key: str) -> None:
    if not seed_key.isalnum() or len(seed_key) > 16:
        raise AuthError(404, "not_found", "That group was not found.")


def accept_offer(db: Session, user: User, seed_key: str, ip: str) -> dict:
    _charge(db, user.id, ip)
    _known_seed(seed_key)
    group = db.execute(
        text("SELECT id, status FROM groups WHERE seed_key = :seed_key FOR UPDATE"),
        {"seed_key": seed_key},
    ).mappings().first()
    if group is None:
        db.rollback()
        raise AuthError(404, "not_found", "That group was not found.")
    if str(group["status"]) not in BOOKABLE:
        db.rollback()
        raise AuthError(422, "offer_closed", "This offer is not confirmed yet.")
    group_id = int(group["id"])
    member = db.execute(
        text(
            "SELECT user_id FROM group_members "
            "WHERE user_id = :user_id AND group_id = :group_id"
        ),
        {"user_id": user.id, "group_id": group_id},
    ).first()
    if member is None:
        db.rollback()
        raise AuthError(422, "not_member", "Join this group before accepting the offer.")
    try:
        db.execute(
            text(
                "INSERT INTO group_acceptances (user_id, group_id, created_at) "
                "VALUES (:user_id, :group_id, :created_at)"
            ),
            {"user_id": user.id, "group_id": group_id, "created_at": _utcnow()},
        )
        db.commit()
    except IntegrityError:
        db.rollback()
    return {"accepted": True, "id": seed_key}


def _held_booking(db: Session, user_id: int, idempotency_key: str):
    held = db.execute(
        text("SELECT user_id, seed_key FROM bookings WHERE idempotency_key = :idempotency_key"),
        {"idempotency_key": idempotency_key},
    ).first()
    if held is None:
        return None
    if int(held[0]) != user_id:
        raise AuthError(409, "idempotency_conflict", "That submit was already used.")
    return _one(db, "WHERE b.seed_key = :seed_key", {"seed_key": str(held[1])})


def request_booking(db: Session, user: User, seed_key: str, unit: str, idempotency_key: str, ip: str) -> dict:
    _charge(db, user.id, ip)
    _known_seed(seed_key)
    if not idempotency_key or len(idempotency_key) > 80:
        raise AuthError(422, "invalid_key", "That submit could not be saved.")
    existing = _held_booking(db, user.id, idempotency_key)
    if existing is not None:
        return {"booking": _payload(existing), "group_status": existing["group_status"]}
    group = db.execute(
        text(
            "SELECT id, status, property_id, builder_id, regular_price, verified_count, tiers "
            "FROM groups WHERE seed_key = :seed_key FOR UPDATE"
        ),
        {"seed_key": seed_key},
    ).mappings().first()
    if group is None:
        db.rollback()
        raise AuthError(404, "not_found", "That group was not found.")
    status = str(group["status"])
    if status not in BOOKABLE:
        db.rollback()
        raise AuthError(422, "offer_closed", "This offer is not confirmed yet.")
    group_id = int(group["id"])
    member = db.execute(
        text(
            "SELECT user_id FROM group_members "
            "WHERE user_id = :user_id AND group_id = :group_id"
        ),
        {"user_id": user.id, "group_id": group_id},
    ).first()
    if member is None:
        db.rollback()
        raise AuthError(422, "not_member", "Join this group before requesting a booking.")
    accepted = db.execute(
        text(
            "SELECT user_id FROM group_acceptances "
            "WHERE user_id = :user_id AND group_id = :group_id"
        ),
        {"user_id": user.id, "group_id": group_id},
    ).first()
    if accepted is None:
        db.rollback()
        raise AuthError(422, "offer_not_accepted", "Accept the confirmed offer before requesting a booking.")
    price = approved_unit_price(
        _int(group["regular_price"]),
        _int(group["verified_count"]),
        _tiers(group["tiers"]),
    )
    if price is None:
        db.rollback()
        raise AuthError(422, "price_unapproved", "The builder has not approved a tier yet.")
    booking_key = "bk" + secrets.token_hex(4)
    now = _utcnow()
    try:
        db.execute(
            text(
                "INSERT INTO bookings ("
                "seed_key, user_id, group_id, property_id, builder_id, unit, price, "
                "status, step, idempotency_key, created_at"
                ") VALUES ("
                ":seed_key, :user_id, :group_id, :property_id, :builder_id, :unit, :price, "
                ":status, 0, :idempotency_key, :created_at"
                ")"
            ),
            {
                "seed_key": booking_key,
                "user_id": user.id,
                "group_id": group_id,
                "property_id": int(group["property_id"]),
                "builder_id": int(group["builder_id"]),
                "unit": unit,
                "price": price,
                "status": REQUEST_STATUS,
                "idempotency_key": idempotency_key,
                "created_at": now,
            },
        )
        booking_id = db.execute(text("SELECT LAST_INSERT_ID()")).scalar()
        db.execute(
            text(
                "INSERT INTO booking_events (booking_id, status, step, created_at) "
                "VALUES (:booking_id, :status, 0, :created_at)"
            ),
            {
                "booking_id": int(booking_id),
                "status": REQUEST_STATUS,
                "created_at": now,
            },
        )
        if status == "Offer confirmed":
            db.execute(
                text(
                    "UPDATE groups SET status = 'Booking in progress' "
                    "WHERE id = :group_id AND status = 'Offer confirmed'"
                ),
                {"group_id": group_id},
            )
            status = "Booking in progress"
        db.commit()
    except IntegrityError:
        db.rollback()
        replay = _held_booking(db, user.id, idempotency_key)
        if replay is not None:
            return {"booking": _payload(replay), "group_status": replay["group_status"]}
        owned = _one(
            db,
            "WHERE b.user_id = :user_id AND b.group_id = :group_id",
            {"user_id": user.id, "group_id": group_id},
        )
        if owned is not None:
            return {"booking": _payload(owned), "group_status": owned["group_status"]}
        raise AuthError(409, "booking_exists", "You already requested a booking for this group.")
    stored = _one(db, "WHERE b.seed_key = :seed_key", {"seed_key": booking_key})
    return {"booking": _payload(stored), "group_status": status}


def load_buyer_bookings(db: Session, user: User) -> dict:
    rows = db.execute(
        text(_BOOKING_COLUMNS + "WHERE b.user_id = :user_id ORDER BY b.id DESC LIMIT :row_limit"),
        {"user_id": user.id, "row_limit": LIST_LIMIT},
    ).mappings()
    accepted = db.execute(
        text(
            "SELECT g.seed_key FROM group_acceptances AS a "
            "INNER JOIN groups AS g ON g.id = a.group_id "
            "WHERE a.user_id = :user_id "
            "ORDER BY a.created_at DESC, g.id DESC "
            "LIMIT :row_limit"
        ),
        {"user_id": user.id, "row_limit": LIST_LIMIT},
    ).scalars()
    return {
        "bookings": [_payload(row) for row in rows],
        "accepted": [str(item) for item in accepted],
    }


def record_token_payment(db: Session, user: User, seed_key: str, ip: str) -> dict:
    _charge(db, user.id, ip)
    if not seed_key.isalnum() or len(seed_key) > 16:
        raise AuthError(404, "not_found", "That booking was not found.")
    booking = db.execute(
        text(
            "SELECT id, step FROM bookings "
            "WHERE seed_key = :seed_key AND user_id = :user_id FOR UPDATE"
        ),
        {"seed_key": seed_key, "user_id": user.id},
    ).mappings().first()
    if booking is None:
        db.rollback()
        raise AuthError(404, "not_found", "That booking was not found.")
    step = _int(booking["step"])
    if step == 3:
        db.rollback()
        stored = _one(db, "WHERE b.seed_key = :seed_key", {"seed_key": seed_key})
        return {"booking": _payload(stored)}
    if step != 2:
        db.rollback()
        raise AuthError(422, "invalid_step", "The token is not due on this booking.")
    booking_id = int(booking["id"])
    try:
        db.execute(
            text(
                "INSERT INTO payments (booking_id, amount, kind, status, created_at) "
                "VALUES (:booking_id, :amount, 'Token', 'Success', :created_at)"
            ),
            {"booking_id": booking_id, "amount": TOKEN_AMOUNT, "created_at": _utcnow()},
        )
        _append_event(db, booking_id, AGREEMENT_STATUS, 3)
        db.commit()
    except IntegrityError:
        db.rollback()
        current = db.execute(
            text("SELECT step FROM bookings WHERE id = :booking_id"),
            {"booking_id": booking_id},
        ).scalar()
        if _int(current) != 3:
            raise AuthError(409, "payment_recorded", "That token was already recorded.")
    stored = _one(db, "WHERE b.seed_key = :seed_key", {"seed_key": seed_key})
    return {"booking": _payload(stored)}


def _builder_id(db: Session, user: User) -> int:
    found = db.execute(
        text("SELECT id FROM builders WHERE user_id = :user_id"),
        {"user_id": user.id},
    ).scalar()
    if found is None:
        raise AuthError(404, "not_found", "That booking was not found.")
    return int(found)


def load_builder_bookings(db: Session, user: User) -> dict:
    builder_id = _builder_id(db, user)
    rows = db.execute(
        text(
            _BOOKING_COLUMNS
            + "WHERE b.builder_id = :builder_id ORDER BY b.id DESC LIMIT :row_limit"
        ),
        {"builder_id": builder_id, "row_limit": LIST_LIMIT},
    ).mappings()
    return {"bookings": [_payload(row) for row in rows]}


def decide_builder_booking(db: Session, user: User, seed_key: str, action: str, ip: str) -> dict:
    _charge(db, user.id, ip)
    if not seed_key.isalnum() or len(seed_key) > 16:
        raise AuthError(404, "not_found", "That booking was not found.")
    builder_id = _builder_id(db, user)
    booking = db.execute(
        text(
            "SELECT id, step, builder_id FROM bookings WHERE seed_key = :seed_key FOR UPDATE"
        ),
        {"seed_key": seed_key},
    ).mappings().first()
    if booking is None or int(booking["builder_id"]) != builder_id:
        db.rollback()
        raise AuthError(404, "not_found", "That booking was not found.")
    step = _int(booking["step"])
    if action == "accept" and step == 0:
        status, next_step = TOKEN_STATUS, 2
    elif action == "confirm" and step == 3:
        status, next_step = CONFIRMED_STATUS, 4
    else:
        db.rollback()
        raise AuthError(422, "invalid_step", "That booking cannot be moved from here.")
    _append_event(db, int(booking["id"]), status, next_step)
    db.commit()
    stored = _one(db, "WHERE b.seed_key = :seed_key", {"seed_key": seed_key})
    return {"booking": _payload(stored)}


def load_admin_bookings(db: Session) -> dict:
    totals = {status: 0 for status in COUNT_STATUSES}
    counted = db.execute(
        text(
            "SELECT status, COUNT(*) AS total FROM bookings "
            "WHERE status IN ("
            "'Awaiting builder', 'Token pending', 'Agreement pending', 'Confirmed'"
            ") GROUP BY status"
        )
    ).mappings()
    for row in counted:
        totals[_text(row["status"])] = _int(row["total"])
    rows = db.execute(
        text(_BOOKING_COLUMNS + "ORDER BY b.id DESC LIMIT :row_limit"),
        {"row_limit": LIST_LIMIT},
    ).mappings()
    return {"counts": totals, "bookings": [_payload(row) for row in rows]}


def load_admin_transactions(db: Session) -> dict:
    rows = db.execute(
        text(
            "SELECT pay.id, pay.amount, pay.kind, pay.status, pay.created_at, "
            "u.name AS buyer_name, b.seed_key AS booking_seed "
            "FROM payments AS pay "
            "INNER JOIN bookings AS b ON b.id = pay.booking_id "
            "INNER JOIN users AS u ON u.id = b.user_id "
            "ORDER BY pay.id DESC "
            "LIMIT :row_limit"
        ),
        {"row_limit": LIST_LIMIT},
    ).mappings()
    return {
        "transactions": [
            {
                "id": str(_int(row["id"])),
                "party": _text(row["buyer_name"]),
                "kind": _text(row["kind"]),
                "amount": _int(row["amount"]),
                "status": _text(row["status"]),
                "created_on": _day(row["created_at"]),
                "booking_id": _text(row["booking_seed"]),
            }
            for row in rows
        ]
    }
