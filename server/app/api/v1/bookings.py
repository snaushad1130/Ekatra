import re

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.deps import client_ip, fail, require_buyer
from app.core.db import get_db
from app.core.errors import AuthError
from app.modules.commerce.schemas import BookingPayIn
from app.modules.commerce.service import load_buyer_bookings, record_token_payment
from app.modules.identity.models import User

router = APIRouter(tags=["bookings"])


@router.get("/bookings")
def read_bookings(user: User = Depends(require_buyer), db: Session = Depends(get_db)) -> dict:
    return load_buyer_bookings(db, user)


@router.patch("/bookings/{seed_key}")
def pay_booking(
    seed_key: str,
    data: BookingPayIn,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    if not re.fullmatch(r"[A-Za-z0-9]{1,16}", seed_key):
        fail(AuthError(404, "not_found", "That booking was not found."))
    try:
        return record_token_payment(db, user, seed_key, client_ip(request))
    except AuthError as error:
        fail(error)
