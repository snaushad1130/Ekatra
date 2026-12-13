from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import fail, require_buyer
from app.core.db import get_db
from app.core.errors import AuthError
from app.modules.identity.models import User
from app.modules.identity.schemas import AccountPatch, CompareIn, PasswordIn, SavedIn
from app.modules.identity.service import (
    account_payload,
    change_password,
    list_compared_ids,
    list_saved_ids,
    load_buyer_dashboard,
    set_compared,
    set_saved,
    update_account,
)

router = APIRouter(prefix="/account", tags=["account"])


@router.get("")
def read_account(user: User = Depends(require_buyer)) -> dict:
    return account_payload(user)


@router.patch("")
def patch_account(
    data: AccountPatch,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    try:
        saved = update_account(db, user, data)
    except AuthError as error:
        fail(error)
    return account_payload(saved)


@router.post("/password")
def password(
    data: PasswordIn,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    try:
        saved = change_password(db, user, data)
    except AuthError as error:
        fail(error)
    return account_payload(saved)


@router.get("/dashboard")
def read_dashboard(user: User = Depends(require_buyer), db: Session = Depends(get_db)) -> dict:
    return load_buyer_dashboard(db, user.id)


@router.get("/saved")
def read_saved(user: User = Depends(require_buyer), db: Session = Depends(get_db)) -> dict:
    return {"ids": list_saved_ids(db, user.id)}


@router.put("/saved")
def write_saved(
    data: SavedIn,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    try:
        ids = set_saved(db, user.id, data.id, data.saved)
    except AuthError as error:
        fail(error)
    return {"ids": ids}


@router.get("/compare")
def read_compare(user: User = Depends(require_buyer), db: Session = Depends(get_db)) -> dict:
    return {"ids": list_compared_ids(db, user.id)}


@router.put("/compare")
def write_compare(
    data: CompareIn,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    try:
        ids = set_compared(db, user.id, data.id, data.compared)
    except AuthError as error:
        fail(error)
    return {"ids": ids}
