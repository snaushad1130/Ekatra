from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import current_user, fail, require_buyer
from app.core.db import get_db
from app.core.errors import AuthError
from app.modules.identity.models import User
from app.modules.notifications.schemas import NotificationReadIn
from app.modules.notifications.service import (
    list_notification_templates,
    load_buyer_notifications,
    mark_buyer_notifications,
)

router = APIRouter(tags=["notifications"])


@router.get("/notifications/templates")
def read_templates(user: User = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    return list_notification_templates(db)


@router.get("/notifications")
def read_notifications(user: User = Depends(require_buyer), db: Session = Depends(get_db)) -> dict:
    return load_buyer_notifications(db, user)


@router.post("/notifications/read")
def read_notification_keys(
    data: NotificationReadIn,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return mark_buyer_notifications(db, user, data.keys)
    except AuthError as error:
        fail(error)
