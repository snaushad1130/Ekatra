import re

from fastapi import APIRouter, Depends, File, Form, Query, Request, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import client_ip, fail, require_builder
from app.core.db import get_db
from app.core.errors import AuthError
from app.modules.commerce.schemas import BuilderBookingIn
from app.modules.commerce.service import decide_builder_booking, load_builder_bookings
from app.modules.catalog.builder_profile import (
    builder_document_file,
    builder_logo_file,
    load_builder_profile,
    save_builder_profile,
    store_builder_document,
    store_builder_logo,
    submit_builder_verification,
)
from app.modules.catalog.builder_media import (
    list_project_media,
    project_media_file,
    remove_project_media,
    store_project_media,
)
from app.modules.catalog.builder_portal import (
    create_builder_project,
    create_builder_offer,
    create_builder_property,
    post_builder_group_update,
    save_builder_pricing,
    set_builder_group_status,
    set_builder_group_tier,
    update_builder_offer,
    load_builder_analytics,
    load_builder_dashboard,
    load_builder_enquiries,
    load_builder_notifications,
    mark_builder_notifications,
    load_builder_visits,
    update_builder_visit,
    load_builder_offers,
    update_builder_enquiry,
    load_builder_projects,
    load_builder_properties,
)
from app.modules.catalog.schemas import (
    BuilderProfileIn,
    EnquiryUpdateIn,
    GroupStatusIn,
    GroupTierFlagIn,
    GroupUpdateIn,
    ListingIn,
    NotificationReadIn,
    OfferIn,
    PricingIn,
    ProjectIn,
    VisitStatusIn,
)
from app.modules.identity.models import User

router = APIRouter(prefix="/builder", tags=["builder"])


@router.get("/dashboard")
def read_dashboard(user: User = Depends(require_builder), db: Session = Depends(get_db)) -> dict:
    return load_builder_dashboard(db, user)


@router.get("/analytics")
def read_analytics(
    span: str = Query(default="90d", alias="range"),
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    if span not in {"30d", "90d", "12m"}:
        span = "90d"
    return load_builder_analytics(db, user, span)


@router.get("/projects")
def read_projects(user: User = Depends(require_builder), db: Session = Depends(get_db)) -> dict:
    return load_builder_projects(db, user)


@router.post("/projects")
def add_project(
    data: ProjectIn,
    request: Request,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return create_builder_project(db, user, data, client_ip(request))
    except AuthError as error:
        fail(error)


@router.get("/properties")
def read_properties(user: User = Depends(require_builder), db: Session = Depends(get_db)) -> dict:
    return load_builder_properties(db, user)


@router.post("/properties")
def add_property(
    data: ListingIn,
    request: Request,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return create_builder_property(db, user, data, client_ip(request))
    except AuthError as error:
        fail(error)


@router.patch("/properties/{listing_id}")
def save_pricing(
    listing_id: str,
    data: PricingIn,
    request: Request,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return save_builder_pricing(db, user, listing_id, data, client_ip(request))
    except AuthError as error:
        fail(error)


@router.get("/projects/{seed_key}/media")
def read_project_media(
    seed_key: str,
    offset: int = Query(default=0, ge=0, le=10000),
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return list_project_media(db, user, seed_key, offset)
    except AuthError as error:
        fail(error)


@router.post("/projects/{seed_key}/media")
async def upload_project_media(
    seed_key: str,
    kind: str = Form(...),
    file: UploadFile = File(...),
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    payload = await file.read(10 * 1024 * 1024 + 1)
    name = file.filename
    await file.close()
    try:
        return store_project_media(db, user, seed_key, kind, payload, name)
    except AuthError as error:
        fail(error)


@router.get("/media/{media_id}")
def read_media_file(
    media_id: str,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> FileResponse:
    try:
        path = project_media_file(db, user, media_id)
    except AuthError as error:
        fail(error)
    return FileResponse(path, media_type=_media_type(path), filename=path.name)


@router.patch("/media/{media_id}")
def hide_media_file(
    media_id: str,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return remove_project_media(db, user, media_id)
    except AuthError as error:
        fail(error)


@router.get("/offers")
def read_offers(user: User = Depends(require_builder), db: Session = Depends(get_db)) -> dict:
    return load_builder_offers(db, user)


@router.get("/bookings")
def read_bookings(user: User = Depends(require_builder), db: Session = Depends(get_db)) -> dict:
    try:
        return load_builder_bookings(db, user)
    except AuthError as error:
        fail(error)


@router.patch("/bookings/{seed_key}")
def update_booking(
    seed_key: str,
    data: BuilderBookingIn,
    request: Request,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    if not re.fullmatch(r"[A-Za-z0-9]{1,16}", seed_key):
        fail(AuthError(404, "not_found", "That booking was not found."))
    try:
        return decide_builder_booking(db, user, seed_key, data.action, client_ip(request))
    except AuthError as error:
        fail(error)


@router.post("/offers")
def add_offer(
    data: OfferIn,
    request: Request,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return create_builder_offer(db, user, data, client_ip(request))
    except AuthError as error:
        fail(error)


@router.patch("/offers/{offer_id}")
def save_offer(
    offer_id: str,
    data: OfferIn,
    request: Request,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return update_builder_offer(db, user, offer_id, data, client_ip(request))
    except AuthError as error:
        fail(error)


@router.patch("/offers/{offer_id}/status")
def save_group_status(
    offer_id: str,
    data: GroupStatusIn,
    request: Request,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return set_builder_group_status(db, user, offer_id, data.status, client_ip(request))
    except AuthError as error:
        fail(error)


@router.patch("/offers/{offer_id}/tier")
def save_group_tier(
    offer_id: str,
    data: GroupTierFlagIn,
    request: Request,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return set_builder_group_tier(
            db, user, offer_id, data.index, data.approved, client_ip(request)
        )
    except AuthError as error:
        fail(error)


@router.post("/offers/{offer_id}/updates")
def add_group_update(
    offer_id: str,
    data: GroupUpdateIn,
    request: Request,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return post_builder_group_update(db, user, offer_id, data.text, client_ip(request))
    except AuthError as error:
        fail(error)


@router.get("/enquiries")
def read_enquiries(user: User = Depends(require_builder), db: Session = Depends(get_db)) -> dict:
    return load_builder_enquiries(db, user)


@router.patch("/enquiries/{enquiry_id}")
def save_enquiry(
    enquiry_id: str,
    data: EnquiryUpdateIn,
    request: Request,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return update_builder_enquiry(
            db, user, enquiry_id, data.status, data.follow, client_ip(request)
        )
    except AuthError as error:
        fail(error)


@router.get("/visits")
def read_visits(user: User = Depends(require_builder), db: Session = Depends(get_db)) -> dict:
    return load_builder_visits(db, user)


@router.patch("/visits/{visit_id}")
def save_visit(
    visit_id: str,
    data: VisitStatusIn,
    request: Request,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return update_builder_visit(db, user, visit_id, data.status, client_ip(request))
    except AuthError as error:
        fail(error)


_MEDIA = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
    ".mp4": "video/mp4",
}


def _media_type(path) -> str:
    return _MEDIA.get(path.suffix.lower(), "application/octet-stream")


@router.get("/profile")
def read_profile(user: User = Depends(require_builder), db: Session = Depends(get_db)) -> dict:
    return load_builder_profile(db, user)


@router.patch("/profile")
def save_profile(
    data: BuilderProfileIn,
    request: Request,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return save_builder_profile(db, user, data, client_ip(request))
    except AuthError as error:
        fail(error)


@router.post("/logo")
async def upload_logo(
    request: Request,
    file: UploadFile = File(...),
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    payload = await file.read(2 * 1024 * 1024 + 1)
    await file.close()
    try:
        return store_builder_logo(db, user, payload, client_ip(request))
    except AuthError as error:
        fail(error)


@router.get("/logo")
def read_logo(user: User = Depends(require_builder), db: Session = Depends(get_db)) -> FileResponse:
    try:
        path = builder_logo_file(db, user)
    except AuthError as error:
        fail(error)
    return FileResponse(path, media_type=_media_type(path))


@router.post("/documents")
async def upload_document(
    request: Request,
    kind: str = Form(...),
    file: UploadFile = File(...),
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    payload = await file.read(10 * 1024 * 1024 + 1)
    name = file.filename
    await file.close()
    try:
        return store_builder_document(db, user, kind, payload, name, client_ip(request))
    except AuthError as error:
        fail(error)


@router.get("/documents/{kind}")
def read_document(
    kind: str,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> FileResponse:
    try:
        path = builder_document_file(db, user, kind)
    except AuthError as error:
        fail(error)
    return FileResponse(path, media_type=_media_type(path))


@router.post("/verification")
def submit_verification(
    request: Request,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return submit_builder_verification(db, user, client_ip(request))
    except AuthError as error:
        fail(error)


@router.get("/notifications")
def read_notifications(user: User = Depends(require_builder), db: Session = Depends(get_db)) -> dict:
    return load_builder_notifications(db, user)


@router.post("/notifications/read")
def read_notification_keys(
    data: NotificationReadIn,
    user: User = Depends(require_builder),
    db: Session = Depends(get_db),
) -> dict:
    return mark_builder_notifications(db, user, data.keys)
