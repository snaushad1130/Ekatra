import re

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session

from app.api.deps import client_ip, fail, optional_buyer, require_buyer
from app.core.db import get_db
from app.core.errors import AuthError
from app.modules.commerce.schemas import BookingIn
from app.modules.commerce.service import accept_offer, request_booking
from app.modules.groups.schemas import JoinIn
from app.modules.groups.service import join_group, load_group_campaigns
from app.modules.identity.models import User

router = APIRouter(tags=["groups"])


@router.get("/groups")
def read_groups(
    tab: str = "live",
    city: str = "",
    builder: str = "",
    type: str = "",
    size: str = "",
    discount: int | None = Query(default=None, ge=0, le=100),
    sort: str = "progress",
    offset: int = Query(default=0, ge=0, le=10000),
    user: User | None = Depends(optional_buyer),
    db: Session = Depends(get_db),
) -> dict:
    return load_group_campaigns(
        db,
        {
            "tab": tab,
            "city": city,
            "builder": builder,
            "type": type,
            "size": size,
            "discount": discount,
            "sort": sort,
            "offset": offset,
        },
        user.id if user else None,
    )


@router.post("/groups/{seed_key}/join")
def create_membership(
    seed_key: str,
    data: JoinIn,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,16}", seed_key):
        fail(AuthError(404, "unknown_group", "That group is not open."))
    try:
        return join_group(db, user.id, seed_key, data.idempotency_key, client_ip(request))
    except AuthError as error:
        fail(error)


@router.post("/groups/{seed_key}/acceptance")
def create_acceptance(
    seed_key: str,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    if not re.fullmatch(r"[A-Za-z0-9]{1,16}", seed_key):
        fail(AuthError(404, "not_found", "That group was not found."))
    try:
        return accept_offer(db, user, seed_key, client_ip(request))
    except AuthError as error:
        fail(error)


@router.post("/groups/{seed_key}/booking", status_code=201)
def create_booking(
    seed_key: str,
    data: BookingIn,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    if not re.fullmatch(r"[A-Za-z0-9]{1,16}", seed_key):
        fail(AuthError(404, "not_found", "That group was not found."))
    try:
        return request_booking(db, user, seed_key, data.unit, data.idempotency_key, client_ip(request))
    except AuthError as error:
        fail(error)
