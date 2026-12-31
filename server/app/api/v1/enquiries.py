from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.deps import client_ip, fail, require_buyer
from app.core.db import get_db
from app.core.errors import AuthError
from app.modules.engagement.schemas import EnquiryIn
from app.modules.engagement.service import create_enquiry
from app.modules.identity.models import User

router = APIRouter(tags=["enquiries"])


@router.post("/enquiries", status_code=201)
def add_enquiry(
    data: EnquiryIn,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return create_enquiry(
            db, user.id, data.property_id, data.message, data.idempotency_key, client_ip(request)
        )
    except AuthError as error:
        fail(error)
