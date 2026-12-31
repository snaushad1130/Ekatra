import hashlib
import hmac
import re
import secrets
from datetime import datetime, timedelta, timezone

from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.core.audit import record_user_audit
from app.core.config import get_settings
from app.core.errors import AuthError
from app.core.logging import get_logger
from app.core.security import hash_password, verify_password
from app.modules.catalog.service import (
    load_compared_cards,
    load_dashboard_recommendations,
    load_recent_cards,
    load_saved_cards,
)
from app.modules.groups.service import load_member_dashboard
from app.modules.identity.models import BuyerProfile, LoginAttempt, User
from app.modules.identity.photos import save_original, stored_photo
from app.modules.identity.schemas import (
    AccountPatch,
    ForgotIn,
    GoogleIn,
    LoginIn,
    OtpIn,
    PasswordIn,
    RegisterIn,
    ResetIn,
)

log = get_logger(__name__)
WINDOW = timedelta(minutes=15)
MAX_ATTEMPTS = 8
RESET_WINDOW = timedelta(minutes=15)
RESET_LIMIT = 5
RESET_TTL = timedelta(minutes=10)
RESET_MESSAGE = "If an account exists for that email, a reset link will be sent."
RESET_INVALID = "This reset link is no longer valid. Request a fresh token."


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def account_payload(user: User) -> dict:
    profile = user.profile
    notifications = {
        "email": True,
        "sms": True,
        "whatsapp": True,
        "tiers": True,
        "visits": True,
        "marketing": False,
    }
    if profile is not None:
        notifications = {
            "email": profile.notify_email,
            "sms": profile.notify_sms,
            "whatsapp": profile.notify_whatsapp,
            "tiers": profile.notify_tiers,
            "visits": profile.notify_visits,
            "marketing": profile.notify_marketing,
        }
    changed = user.password_changed_at.isoformat() + "Z" if user.password_changed_at else None
    return {
        "id": user.id,
        "email": user.email,
        "name": user.name,
        "role": user.role,
        "phone": user.phone or "",
        "company": user.company or "",
        "has_password": user.password_hash is not None,
        "password_changed_at": changed,
        "city": profile.city if profile else "",
        "cities": list(profile.cities) if profile else [],
        "prefs": list(profile.prefs) if profile else [],
        "budget_min": profile.budget_min if profile else None,
        "budget_max": profile.budget_max if profile else None,
        "notifications": notifications,
        "photo": bool(profile and profile.photo_path),
    }


def _buyer_profile(user: User) -> BuyerProfile:
    profile = BuyerProfile(
        user=user,
        cities=[],
        prefs=[],
        notify_email=True,
        notify_sms=True,
        notify_whatsapp=True,
        notify_tiers=True,
        notify_visits=True,
        notify_marketing=False,
    )
    return profile


def _phone_ok(phone: str) -> None:
    digits = re.sub(r"\D", "", phone)
    if len(digits) < 10:
        raise AuthError(422, "invalid_phone", "Enter a 10-digit mobile number")


def _guard_attempts(db: Session, email: str, ip: str) -> None:
    since = utcnow() - WINDOW
    count = db.scalar(
        select(func.count())
        .select_from(LoginAttempt)
        .where(LoginAttempt.email == email, LoginAttempt.created_at >= since)
    )
    if count is not None and count >= MAX_ATTEMPTS:
        log.warning("login rate limited", extra={"user_id": "-"})
        raise AuthError(429, "rate_limited", "Too many attempts. Try again later.")
    db.add(LoginAttempt(email=email, ip=ip or "unknown"))
    db.commit()


def register_user(db: Session, data: RegisterIn) -> User:
    _phone_ok(data.phone)
    if data.role == "builder" and not (data.company or "").strip():
        raise AuthError(422, "invalid_company", "Enter your company name")
    existing = db.scalar(select(User).where(User.email == data.email))
    if existing is not None:
        raise AuthError(409, "email_taken", "An account with this email already exists")
    now = utcnow()
    user = User(
        email=data.email,
        password_hash=hash_password(data.password),
        name=data.name.strip(),
        role=data.role,
        company=(data.company or "").strip() or None,
        phone=data.phone.strip(),
        auth_provider="email",
        password_changed_at=now,
    )
    db.add(user)
    db.flush()
    if user.role == "buyer":
        db.add(_buyer_profile(user))
    record_user_audit(db, user, "Registered", user.role + " account")
    db.commit()
    db.refresh(user)
    return user


def _digits(phone: str) -> str:
    return re.sub(r"\D", "", phone)


def _user_by_phone(db: Session, phone: str) -> User | None:
    needle = _digits(phone)[-10:]
    if len(needle) < 10:
        raise AuthError(422, "invalid_phone", "Enter a 10-digit mobile number")
    compact = func.replace(func.replace(func.replace(User.phone, " ", ""), "+", ""), "-", "")
    return db.scalar(select(User).where(func.right(compact, 10) == needle))


def verify_mobile_otp(db: Session, data: OtpIn, ip: str) -> User:
    _phone_ok(data.phone)
    _guard_attempts(db, _digits(data.phone)[-10:], ip)
    expected = get_settings().otp_dev_code
    if not expected:
        raise AuthError(503, "otp_not_configured", "Mobile verification is not configured yet.")
    if not secrets.compare_digest(data.code.strip(), expected):
        log.warning("otp rejected", extra={"user_id": "-"})
        raise AuthError(401, "invalid_otp", "That code is incorrect.")
    if data.purpose == "login":
        user = _user_by_phone(db, data.phone)
        if user is None:
            raise AuthError(401, "unknown_phone", "No account uses this mobile number.")
        ensure_active(user)
        return user
    if _user_by_phone(db, data.phone) is not None:
        raise AuthError(409, "phone_taken", "An account with this mobile number already exists.")
    return register_user(
        db,
        RegisterIn(
            role=data.role,
            name=data.name or "",
            email=data.email,
            password=data.password or "",
            phone=data.phone.strip(),
            company=data.company,
        ),
    )


def ensure_active(user: User) -> None:
    if user.deactivated_at is not None:
        log.warning("deactivated account rejected", extra={"user_id": str(user.id)})
        raise AuthError(403, "account_deactivated", "Your account is deactivated.")


def login_user(db: Session, data: LoginIn, ip: str) -> User:
    _guard_attempts(db, data.email, ip)
    user = db.scalar(select(User).where(User.email == data.email))
    if user is None or not user.password_hash or not verify_password(data.password, user.password_hash):
        log.warning("login rejected", extra={"user_id": "-"})
        raise AuthError(401, "invalid_credentials", "Email or password is incorrect.")
    ensure_active(user)
    return user


def google_user(db: Session, data: GoogleIn) -> User:
    settings = get_settings()
    if not settings.google_client_id:
        raise AuthError(503, "google_not_configured", "Google sign-in is not configured yet.")
    try:
        info = id_token.verify_oauth2_token(
            data.credential,
            google_requests.Request(),
            settings.google_client_id,
        )
    except Exception:
        log.warning("google token rejected", extra={"user_id": "-"})
        raise AuthError(401, "invalid_google_token", "Google sign-in could not be verified.")
    if info.get("iss") not in settings.issuers:
        log.warning("google issuer rejected", extra={"user_id": "-"})
        raise AuthError(401, "invalid_google_token", "Google sign-in could not be verified.")
    if not info.get("email_verified"):
        raise AuthError(401, "google_email_unverified", "That Google account email is not verified.")
    email = str(info.get("email", "")).strip().lower()
    subject = str(info.get("sub", "")).strip()
    if not email or not subject:
        raise AuthError(401, "invalid_google_token", "Google sign-in could not be verified.")
    user = db.scalar(select(User).where(User.google_sub == subject))
    if user is None:
        user = db.scalar(select(User).where(User.email == email))
    if user is not None:
        ensure_active(user)
    if user is None:
        user = User(
            email=email,
            name=str(info.get("name") or email.split("@")[0])[:120],
            role=data.role,
            auth_provider="google",
            google_sub=subject,
            phone="",
        )
        db.add(user)
        db.flush()
        if user.role == "buyer":
            db.add(_buyer_profile(user))
        record_user_audit(db, user, "Registered", user.role + " account")
        db.commit()
        db.refresh(user)
        return user
    if user.google_sub is None:
        user.google_sub = subject
        db.commit()
        db.refresh(user)
    return user


def _profile_cities(db: Session) -> set[str]:
    rows = db.execute(text("SELECT name FROM cities ORDER BY sort_order, id LIMIT 50")).scalars()
    return {str(name) for name in rows}


def _profile_types(db: Session) -> set[str]:
    rows = db.execute(
        text("SELECT name FROM categories WHERE enabled = 1 ORDER BY sort_order, id LIMIT 50")
    ).scalars()
    return {str(name) for name in rows}


def update_account(db: Session, user: User, data: AccountPatch) -> User:
    if user.role != "buyer" or user.profile is None:
        raise AuthError(403, "account_unavailable", "This account page is for buyer profiles.")
    if data.name is not None:
        user.name = data.name.strip()
    if data.phone is not None:
        stripped = data.phone.strip()
        if stripped and _digits(stripped) == _digits(user.phone or ""):
            _phone_ok(stripped)
        elif stripped:
            _phone_ok(stripped)
    profile = user.profile
    if data.city is not None:
        city = data.city.strip()
        if city and city not in _profile_cities(db):
            raise AuthError(422, "unknown_city", "Choose a city from the list.")
        profile.city = city or None
    if data.cities is not None:
        known_cities = _profile_cities(db)
        if any(city not in known_cities for city in data.cities):
            raise AuthError(422, "unknown_city", "Choose a city from the list.")
        profile.cities = list(dict.fromkeys(data.cities))
    if data.prefs is not None:
        known_types = _profile_types(db)
        if any(pref not in known_types for pref in data.prefs):
            raise AuthError(422, "unknown_type", "Choose a property type from the list.")
        profile.prefs = list(dict.fromkeys(data.prefs))
    if data.budget_min is not None:
        profile.budget_min = data.budget_min
    if data.budget_max is not None:
        profile.budget_max = data.budget_max
    if (
        profile.budget_min is not None
        and profile.budget_max is not None
        and profile.budget_min > profile.budget_max
    ):
        raise AuthError(422, "invalid_budget", "The minimum budget cannot exceed the maximum.")
    if data.notifications is not None:
        profile.notify_email = data.notifications.email
        profile.notify_sms = data.notifications.sms
        profile.notify_whatsapp = data.notifications.whatsapp
        profile.notify_tiers = data.notifications.tiers
        profile.notify_visits = data.notifications.visits
        profile.notify_marketing = data.notifications.marketing
    db.commit()
    db.refresh(user)
    return user


def store_profile_photo(db: Session, user: User, payload: bytes) -> User:
    if user.role != "buyer" or user.profile is None:
        raise AuthError(403, "account_unavailable", "This account page is for buyer profiles.")
    save_original(user.id, payload)
    user.profile.photo_path = None
    db.commit()
    db.refresh(user)
    return user


def profile_photo_file(user: User):
    path = user.profile.photo_path if user.profile is not None else None
    full = stored_photo(path)
    if full is None:
        raise AuthError(404, "no_photo", "No photo is stored yet.")
    return full


def change_phone(db: Session, user: User, phone: str, code: str, ip: str) -> User:
    if user.role != "buyer" or user.profile is None:
        raise AuthError(403, "account_unavailable", "This account page is for buyer profiles.")
    _phone_ok(phone)
    _guard_attempts(db, _digits(phone)[-10:], ip)
    expected = get_settings().otp_dev_code
    if not expected:
        raise AuthError(503, "otp_not_configured", "Mobile verification is not configured yet.")
    if not secrets.compare_digest(code.strip(), expected):
        log.warning("otp rejected", extra={"user_id": str(user.id)})
        raise AuthError(401, "invalid_otp", "That code is incorrect.")
    other = _user_by_phone(db, phone)
    if other is not None and other.id != user.id:
        raise AuthError(409, "phone_taken", "An account with this mobile number already exists.")
    user.phone = phone.strip()
    db.commit()
    db.refresh(user)
    return user


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _guard_reset_attempts(db: Session, email: str, ip: str) -> None:
    since = utcnow() - RESET_WINDOW
    count = db.execute(
        text(
            "SELECT COUNT(*) FROM password_reset_attempts "
            "WHERE email = :email AND created_at >= :since"
        ),
        {"email": email, "since": since},
    ).scalar()
    if count is not None and int(count) >= RESET_LIMIT:
        log.warning("password reset rate limited", extra={"user_id": "-"})
        raise AuthError(429, "rate_limited", "Too many attempts. Try again later.")
    db.execute(
        text(
            "INSERT INTO password_reset_attempts (email, ip, created_at) "
            "VALUES (:email, :ip, :created_at)"
        ),
        {"email": email, "ip": (ip or "unknown")[:64], "created_at": utcnow()},
    )
    db.commit()


def _invalidate_reset_tokens(db: Session, user_id: int, now: datetime) -> None:
    db.execute(
        text(
            "UPDATE password_reset_tokens SET used_at = :now "
            "WHERE user_id = :user_id AND used_at IS NULL"
        ),
        {"now": now, "user_id": user_id},
    )
    db.execute(
        text(
            "UPDATE password_reset_mail AS m "
            "INNER JOIN password_reset_tokens AS t ON t.id = m.token_id "
            "SET m.send_token = NULL, m.status = 'cancelled' "
            "WHERE t.user_id = :user_id AND m.status = 'pending'"
        ),
        {"user_id": user_id},
    )


def request_password_reset(db: Session, data: ForgotIn, ip: str) -> dict:
    _guard_reset_attempts(db, data.email, ip)
    user = db.scalar(select(User).where(User.email == data.email))
    if user is None or not user.password_hash or user.deactivated_at is not None:
        return {"message": RESET_MESSAGE}
    now = utcnow()
    raw = secrets.token_urlsafe(32)
    _invalidate_reset_tokens(db, user.id, now)
    db.execute(
        text(
            "INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, created_at) "
            "VALUES (:user_id, :token_hash, :expires_at, :created_at)"
        ),
        {
            "user_id": user.id,
            "token_hash": _token_hash(raw),
            "expires_at": now + RESET_TTL,
            "created_at": now,
        },
    )
    token_id = db.execute(text("SELECT LAST_INSERT_ID()")).scalar()
    db.execute(
        text(
            "INSERT INTO password_reset_mail (token_id, send_token, status, attempts, created_at) "
            "VALUES (:token_id, :send_token, 'pending', 0, :created_at)"
        ),
        {"token_id": token_id, "send_token": raw, "created_at": now},
    )
    record_user_audit(db, user, "Requested password reset", "account")
    db.commit()
    return {"message": RESET_MESSAGE}


def reset_password(db: Session, data: ResetIn) -> dict:
    now = utcnow()
    digest = _token_hash(data.token.strip())
    row = db.execute(
        text(
            "SELECT t.id, t.user_id, t.token_hash, t.expires_at, t.used_at, u.password_hash, u.deactivated_at "
            "FROM password_reset_tokens AS t "
            "INNER JOIN users AS u ON u.id = t.user_id "
            "WHERE t.token_hash = :token_hash"
        ),
        {"token_hash": digest},
    ).mappings().first()
    if (
        row is None
        or not hmac.compare_digest(str(row["token_hash"]), digest)
        or row["used_at"] is not None
        or row["expires_at"] is None
        or row["expires_at"] <= now
        or not row["password_hash"]
        or row["deactivated_at"] is not None
    ):
        raise AuthError(400, "reset_invalid", RESET_INVALID)
    user = db.get(User, int(row["user_id"]))
    if user is None:
        raise AuthError(400, "reset_invalid", RESET_INVALID)
    user.password_hash = hash_password(data.password)
    user.password_changed_at = now
    db.execute(
        text("UPDATE password_reset_tokens SET used_at = :now WHERE id = :id"),
        {"now": now, "id": int(row["id"])},
    )
    db.execute(
        text(
            "UPDATE password_reset_mail SET send_token = NULL, status = 'cancelled' "
            "WHERE token_id = :token_id AND status = 'pending'"
        ),
        {"token_id": int(row["id"])},
    )
    record_user_audit(db, user, "Reset password", "account")
    db.commit()
    return {"message": "Password updated. You can now sign in."}


def change_password(db: Session, user: User, data: PasswordIn) -> User:
    if not user.password_hash:
        raise AuthError(400, "password_not_set", "This account signs in with Google.")
    if not verify_password(data.current_password, user.password_hash):
        log.warning("password change rejected", extra={"user_id": str(user.id)})
        raise AuthError(401, "invalid_password", "The current password is incorrect.")
    user.password_hash = hash_password(data.new_password)
    user.password_changed_at = utcnow()
    db.commit()
    db.refresh(user)
    return user


def load_saved_page(db: Session, user_id: int) -> dict:
    cards = load_saved_cards(db, user_id, 50)
    return {"ids": list_saved_ids(db, user_id), "properties": cards["properties"]}


def list_saved_ids(db: Session, user_id: int) -> list[str]:
    rows = db.execute(
        text(
            "SELECT p.seed_key "
            "FROM saved_properties AS s "
            "INNER JOIN properties AS p ON p.id = s.property_id "
            "WHERE s.user_id = :user_id "
            "ORDER BY s.created_at, p.seed_key"
        ),
        {"user_id": user_id},
    ).scalars()
    return [str(row) for row in rows]


def set_saved(db: Session, user_id: int, seed_key: str, saved: bool) -> list[str]:
    property_id = db.execute(
        text(
            "SELECT id FROM properties "
            "WHERE seed_key = :seed_key AND listing_status = 'Published'"
        ),
        {"seed_key": seed_key},
    ).scalar()
    if property_id is None:
        raise AuthError(404, "unknown_property", "That property is not listed.")
    if saved:
        db.execute(
            text(
                "INSERT IGNORE INTO saved_properties (user_id, property_id) "
                "VALUES (:user_id, :property_id)"
            ),
            {"user_id": user_id, "property_id": property_id},
        )
    else:
        db.execute(
            text(
                "DELETE FROM saved_properties "
                "WHERE user_id = :user_id AND property_id = :property_id"
            ),
            {"user_id": user_id, "property_id": property_id},
        )
    db.commit()
    return list_saved_ids(db, user_id)


COMPARE_LIMIT = 4


def load_compared_page(db: Session, user_id: int) -> dict:
    return {"ids": list_compared_ids(db, user_id), "properties": load_compared_cards(db, user_id)}


def list_compared_ids(db: Session, user_id: int) -> list[str]:
    rows = db.execute(
        text(
            "SELECT p.seed_key "
            "FROM compared_properties AS c "
            "INNER JOIN properties AS p ON p.id = c.property_id "
            "WHERE c.user_id = :user_id AND p.listing_status = 'Published' "
            "ORDER BY c.created_at, p.seed_key "
            "LIMIT 4"
        ),
        {"user_id": user_id},
    ).scalars()
    return [str(row) for row in rows]


def set_compared(db: Session, user_id: int, seed_key: str, compared: bool) -> list[str]:
    property_id = db.execute(
        text(
            "SELECT id FROM properties "
            "WHERE seed_key = :seed_key AND listing_status = 'Published'"
        ),
        {"seed_key": seed_key},
    ).scalar()
    if property_id is None:
        raise AuthError(404, "unknown_property", "That property is not listed.")
    if compared:
        existing = db.execute(
            text(
                "SELECT 1 FROM compared_properties "
                "WHERE user_id = :user_id AND property_id = :property_id"
            ),
            {"user_id": user_id, "property_id": property_id},
        ).first()
        if existing is None:
            held = db.execute(
                text(
                    "SELECT COUNT(*) FROM compared_properties WHERE user_id = :user_id"
                ),
                {"user_id": user_id},
            ).scalar()
            if held is not None and int(held) >= COMPARE_LIMIT:
                raise AuthError(409, "compare_full", "You can compare up to 4 properties.")
            db.execute(
                text(
                    "INSERT INTO compared_properties (user_id, property_id) "
                    "VALUES (:user_id, :property_id)"
                ),
                {"user_id": user_id, "property_id": property_id},
            )
    else:
        db.execute(
            text(
                "DELETE FROM compared_properties "
                "WHERE user_id = :user_id AND property_id = :property_id"
            ),
            {"user_id": user_id, "property_id": property_id},
        )
    db.commit()
    return list_compared_ids(db, user_id)


def load_buyer_dashboard(db: Session, user_id: int) -> dict:
    groups = load_member_dashboard(db, user_id)
    saved = load_saved_cards(db, user_id)
    return {
        **groups,
        "saved_count": saved["count"],
        "saved": saved["properties"],
        "recommendations": load_dashboard_recommendations(db, user_id),
        "recent": load_recent_cards(db, user_id),
    }


def load_recent_page(db: Session, user_id: int) -> dict:
    properties = load_recent_cards(db, user_id)
    return {"ids": [row["seed_key"] for row in properties], "properties": properties}


def record_recent_view(db: Session, user_id: int, seed_key: str) -> dict:
    property_id = db.execute(
        text(
            "SELECT id FROM properties "
            "WHERE seed_key = :seed_key AND listing_status = 'Published'"
        ),
        {"seed_key": seed_key},
    ).scalar()
    if property_id is None:
        raise AuthError(404, "unknown_property", "That property is not listed.")
    db.execute(
        text(
            "INSERT INTO recently_viewed (user_id, property_id, viewed_at) "
            "VALUES (:user_id, :property_id, CURRENT_TIMESTAMP) "
            "ON DUPLICATE KEY UPDATE viewed_at = CURRENT_TIMESTAMP"
        ),
        {"user_id": user_id, "property_id": property_id},
    )
    db.commit()
    return load_recent_page(db, user_id)
