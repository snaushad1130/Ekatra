from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import fail, require_admin
from app.core.db import get_db
from app.core.errors import AuthError
from app.modules.catalog.admin_builders import load_admin_builders, reject_approved_builder
from app.modules.catalog.admin_categories import (
    add_category,
    load_admin_categories,
    set_category_enabled,
)
from app.modules.catalog.admin_listings import decide_listing, load_admin_listings
from app.modules.catalog.admin_audit import load_admin_audit
from app.modules.catalog.admin_settings import load_admin_settings, save_admin_settings
from app.modules.catalog.admin_overview import load_admin_overview, load_admin_reports
from app.modules.catalog.admin_projects import decide_project, load_admin_projects
from app.modules.catalog.admin_verification import (
    admin_document_file,
    decide_verification,
    load_admin_verifications,
)
from app.modules.catalog.schemas import (
    BuilderRejectionIn,
    CategoryEnabledIn,
    CategoryIn,
    ListingDecisionIn,
    PlatformSettingsIn,
    ProjectDecisionIn,
    VerificationDecisionIn,
)
from app.modules.commerce.service import load_admin_bookings
from app.modules.trust.schemas import ComplaintStatusIn
from app.modules.trust.service import load_admin_complaints, set_complaint_status
from app.modules.groups.schemas import GroupDecisionIn
from app.modules.groups.service import decide_admin_group, load_admin_groups
from app.modules.identity.admin_buyers import load_admin_buyers, set_buyer_status
from app.modules.identity.models import User
from app.modules.identity.schemas import BuyerStatusIn
from app.modules.notifications.schemas import NotificationReadIn
from app.modules.notifications.service import (
    list_notification_templates,
    load_admin_notifications,
    mark_admin_notifications,
)

_MEDIA = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
}

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/notification-templates")
def read_notification_templates(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return list_notification_templates(db)


@router.get("/notifications")
def read_admin_notifications(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return load_admin_notifications(db, user)


@router.post("/notifications/read")
def read_admin_notification_keys(
    data: NotificationReadIn,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return mark_admin_notifications(db, user, data.keys)
    except AuthError as error:
        fail(error)


@router.get("/audit")
def read_audit(q: str = "", user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return load_admin_audit(db, q)


@router.get("/settings")
def read_settings(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return load_admin_settings(db)


@router.patch("/settings")
def update_settings(
    data: PlatformSettingsIn,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return save_admin_settings(db, data, user)
    except AuthError as error:
        fail(error)


@router.get("/overview")
def read_overview(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return load_admin_overview(db)


@router.get("/reports")
def read_reports(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return load_admin_reports(db)


@router.get("/builders")
def read_builders(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return load_admin_builders(db)


@router.patch("/builders/{seed_key}")
def reject_builder(
    seed_key: str,
    data: BuilderRejectionIn,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return reject_approved_builder(db, seed_key, data.reason, user)
    except AuthError as error:
        fail(error)


@router.get("/buyers")
def read_buyers(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return load_admin_buyers(db)


@router.patch("/buyers/{user_id}")
def update_buyer_account(
    user_id: str,
    data: BuyerStatusIn,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    if not user_id.isdigit():
        fail(AuthError(404, "not_found", "That buyer was not found."))
    try:
        return set_buyer_status(db, int(user_id), data.status, user)
    except AuthError as error:
        fail(error)


@router.get("/groups")
def read_groups(
    q: str = "",
    status: str = "",
    view: str = "all",
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return load_admin_groups(db, q, status, view == "monitor")
    except AuthError as error:
        fail(error)


@router.patch("/groups/{seed_key}")
def update_group(
    seed_key: str,
    data: GroupDecisionIn,
    q: str = "",
    status: str = "",
    view: str = "all",
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return decide_admin_group(db, seed_key, data.action, q, status, view == "monitor", user)
    except AuthError as error:
        fail(error)


@router.get("/bookings")
def read_bookings(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return load_admin_bookings(db)


@router.get("/complaints")
def read_complaints(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return load_admin_complaints(db)


@router.patch("/complaints/{seed_key}")
def update_complaint(
    seed_key: str,
    data: ComplaintStatusIn,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return set_complaint_status(db, seed_key, data.status, user)
    except AuthError as error:
        fail(error)


@router.get("/categories")
def read_categories(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return load_admin_categories(db)


@router.post("/categories", status_code=201)
def create_category(
    data: CategoryIn,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return add_category(db, data.name, data.group, user)
    except AuthError as error:
        fail(error)


@router.patch("/categories/{category_id}")
def update_category(
    category_id: str,
    data: CategoryEnabledIn,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    if not category_id.isdigit():
        fail(AuthError(404, "not_found", "That category was not found."))
    try:
        return set_category_enabled(db, int(category_id), data.enabled, user)
    except AuthError as error:
        fail(error)


@router.get("/projects")
def read_projects(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return load_admin_projects(db)


@router.patch("/projects/{seed_key}")
def update_project(
    seed_key: str,
    data: ProjectDecisionIn,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return decide_project(db, seed_key, data.status, user)
    except AuthError as error:
        fail(error)


@router.get("/listings")
def read_listings(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return load_admin_listings(db)


@router.patch("/listings/{seed_key}")
def update_listing(
    seed_key: str,
    data: ListingDecisionIn,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return decide_listing(db, seed_key, data.status, user)
    except AuthError as error:
        fail(error)


@router.get("/verifications")
def read_verifications(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    return load_admin_verifications(db)


@router.patch("/verifications/{seed_key}")
def update_verification(
    seed_key: str,
    data: VerificationDecisionIn,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return decide_verification(db, seed_key, data.status, data.reason, user)
    except AuthError as error:
        fail(error)


@router.get("/verifications/{seed_key}/documents/{kind}")
def read_verification_document(
    seed_key: str,
    kind: str,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> FileResponse:
    try:
        path = admin_document_file(db, seed_key, kind)
    except AuthError as error:
        fail(error)
    return FileResponse(path, media_type=_MEDIA.get(path.suffix.lower(), "application/octet-stream"))
