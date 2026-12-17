from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.deps import client_ip, fail, optional_buyer
from app.core.db import get_db
from app.core.errors import AuthError
from app.modules.identity.schemas import GoogleIn, LoginIn, OtpIn, RegisterIn
from app.modules.identity.models import User
from app.modules.identity.service import (
    account_payload,
    change_phone,
    google_user,
    login_user,
    register_user,
    verify_mobile_otp,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _open(request: Request, user) -> dict:
    request.session["user_id"] = user.id
    return account_payload(user)


@router.post("/register", status_code=201)
def register(data: RegisterIn, request: Request, db: Session = Depends(get_db)) -> dict:
    try:
        user = register_user(db, data)
    except AuthError as error:
        fail(error)
    return _open(request, user)


@router.post("/login")
def login(data: LoginIn, request: Request, db: Session = Depends(get_db)) -> dict:
    try:
        user = login_user(db, data, client_ip(request))
    except AuthError as error:
        fail(error)
    return _open(request, user)


@router.post("/otp")
def otp(
    data: OtpIn,
    request: Request,
    db: Session = Depends(get_db),
    buyer: User | None = Depends(optional_buyer),
) -> dict:
    if data.purpose == "change_phone":
        if buyer is None:
            fail(AuthError(401, "unauthenticated", "Sign in to continue."))
        try:
            saved = change_phone(db, buyer, data.phone, data.code, client_ip(request))
        except AuthError as error:
            fail(error)
        return account_payload(saved)
    try:
        user = verify_mobile_otp(db, data, client_ip(request))
    except AuthError as error:
        fail(error)
    return _open(request, user)


@router.post("/google")
def google(data: GoogleIn, request: Request, db: Session = Depends(get_db)) -> dict:
    try:
        user = google_user(db, data)
    except AuthError as error:
        fail(error)
    return _open(request, user)


@router.post("/logout")
def logout(request: Request) -> dict:
    request.session.clear()
    return {"ok": True}
