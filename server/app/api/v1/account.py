from fastapi import APIRouter, Depends, Request, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import client_ip, current_user, expires_in_seconds, fail, require_buyer
from app.core.db import get_db
from app.core.errors import AuthError
from app.modules.engagement.schemas import VisitChange, VisitIn
from app.modules.engagement.service import cancel_visit, list_visits, request_visit, reschedule_visit
from app.modules.identity.models import User
from app.modules.identity.schemas import AccountPatch, CompareIn, PasswordIn, RecentIn, SavedIn
from app.modules.identity.photos import MAX_BYTES
from app.modules.identity.service import (
    account_payload,
    change_password,
    load_buyer_dashboard,
    load_compared_page,
    load_recent_page,
    load_saved_page,
    record_recent_view,
    profile_photo_file,
    set_compared,
    set_saved,
    store_profile_photo,
    update_account,
)

router = APIRouter(prefix="/account", tags=["account"])


def _account(request: Request, user: User) -> dict:
    payload = account_payload(user)
    payload["expires_in_seconds"] = expires_in_seconds(request)
    return payload


@router.get("")
def read_account(request: Request, user: User = Depends(current_user)) -> dict:
    return _account(request, user)


@router.patch("")
def patch_account(
    data: AccountPatch,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    try:
        saved = update_account(db, user, data)
    except AuthError as error:
        fail(error)
    return _account(request, saved)


@router.post("/password")
def password(
    data: PasswordIn,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    try:
        saved = change_password(db, user, data)
    except AuthError as error:
        fail(error)
    return _account(request, saved)


@router.get("/dashboard")
def read_dashboard(user: User = Depends(require_buyer), db: Session = Depends(get_db)) -> dict:
    return load_buyer_dashboard(db, user.id)


@router.get("/saved")
def read_saved(user: User = Depends(require_buyer), db: Session = Depends(get_db)) -> dict:
    return load_saved_page(db, user.id)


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
    return load_compared_page(db, user.id)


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


@router.post("/photo")
async def upload_photo(
    file: UploadFile,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    payload = await file.read(MAX_BYTES + 1)
    await file.close()
    try:
        saved = store_profile_photo(db, user, payload)
    except AuthError as error:
        fail(error)
    return _account(request, saved)


@router.get("/photo")
def read_photo(user: User = Depends(require_buyer)) -> FileResponse:
    try:
        path = profile_photo_file(user)
    except AuthError as error:
        fail(error)
    return FileResponse(path, media_type="image/jpeg")


@router.get("/recent")
def read_recent(user: User = Depends(require_buyer), db: Session = Depends(get_db)) -> dict:
    return load_recent_page(db, user.id)


@router.post("/recent")
def write_recent(
    data: RecentIn,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return record_recent_view(db, user.id, data.id)
    except AuthError as error:
        fail(error)


@router.get("/visits")
def read_visits(user: User = Depends(require_buyer), db: Session = Depends(get_db)) -> dict:
    return {"visits": list_visits(db, user.id)}


@router.post("/visits")
def create_visit(
    data: VisitIn,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    try:
        visits = request_visit(
            db,
            user.id,
            data.property_id,
            data.date,
            data.slot,
            data.idempotency_key,
            client_ip(request),
        )
    except AuthError as error:
        fail(error)
    return {"visits": visits}


@router.patch("/visits/{visit_id}")
def change_visit(
    visit_id: int,
    data: VisitChange,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    try:
        visits = reschedule_visit(db, user.id, visit_id, data.date, data.slot)
    except AuthError as error:
        fail(error)
    return {"visits": visits}


@router.post("/visits/{visit_id}/cancel")
def cancel_visit_route(
    visit_id: int,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    try:
        visits = cancel_visit(db, user.id, visit_id)
    except AuthError as error:
        fail(error)
    return {"visits": visits}
