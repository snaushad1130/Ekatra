from typing import NoReturn

from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.errors import AuthError
from app.modules.identity.models import User


def client_ip(request: Request) -> str:
    if request.client is None:
        return "unknown"
    return request.client.host or "unknown"


def fail(error: AuthError) -> NoReturn:
    raise HTTPException(
        status_code=error.status,
        detail={"code": error.code, "message": error.message},
    )


def current_user(request: Request, db: Session = Depends(get_db)) -> User:
    user_id = request.session.get("user_id") if hasattr(request, "session") else None
    if not user_id:
        raise HTTPException(
            status_code=401,
            detail={"code": "unauthenticated", "message": "Sign in to continue."},
        )
    user = db.get(User, int(user_id))
    if user is None:
        request.session.clear()
        raise HTTPException(
            status_code=401,
            detail={"code": "unauthenticated", "message": "Sign in to continue."},
        )
    if user.deactivated_at is not None:
        request.session.clear()
        raise HTTPException(
            status_code=403,
            detail={"code": "account_deactivated", "message": "Your account is deactivated."},
        )
    return user


def optional_buyer(request: Request, db: Session = Depends(get_db)) -> User | None:
    user_id = request.session.get("user_id") if hasattr(request, "session") else None
    if not user_id:
        return None
    try:
        user = db.get(User, int(user_id))
    except (TypeError, ValueError):
        return None
    if user is None or user.role != "buyer" or user.deactivated_at is not None:
        if user is not None and user.deactivated_at is not None:
            request.session.clear()
        return None
    return user


def require_admin(user: User = Depends(current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail={"code": "account_unavailable", "message": "This page is for admin accounts."},
        )
    return user


def require_builder(user: User = Depends(current_user)) -> User:
    if user.role != "builder":
        raise HTTPException(
            status_code=403,
            detail={"code": "account_unavailable", "message": "This page is for builder accounts."},
        )
    return user


def require_buyer(user: User = Depends(current_user)) -> User:
    if user.role != "buyer" or user.profile is None:
        raise HTTPException(
            status_code=403,
            detail={"code": "account_unavailable", "message": "This account page is for buyer profiles."},
        )
    return user
