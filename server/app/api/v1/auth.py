from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.deps import client_ip, expires_in_seconds, fail, optional_buyer, start_session
from app.core.db import get_db
from app.core.errors import AuthError
from app.modules.identity.schemas import ForgotIn, GoogleIn, LoginIn, OtpIn, RegisterIn, ResetIn
from app.modules.identity.models import User
from app.modules.identity.service import (
    account_payload,
    change_phone,
    google_user,
    login_user,
    register_user,
    request_password_reset,
    reset_password,
    verify_mobile_otp,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _account(request: Request, user) -> dict:
    payload = account_payload(user)
    payload["expires_in_seconds"] = expires_in_seconds(request)
    return payload


def _open(request: Request, user) -> dict:
    start_session(request, user.id)
    return _account(request, user)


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
        return _account(request, saved)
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


@router.post("/forgot")
def forgot(data: ForgotIn, request: Request, db: Session = Depends(get_db)) -> dict:
    try:
        return request_password_reset(db, data, client_ip(request))
    except AuthError as error:
        fail(error)


@router.post("/reset")
def reset(data: ResetIn, db: Session = Depends(get_db)) -> dict:
    try:
        return reset_password(db, data)
    except AuthError as error:
        fail(error)


@router.post("/logout")
def logout(request: Request) -> dict:
    request.session.clear()
    return {"ok": True}
