from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.deps import client_ip, fail
from app.core.db import get_db
from app.core.errors import AuthError
from app.modules.notifications.schemas import ContactIn
from app.modules.notifications.service import submit_contact

router = APIRouter(tags=["contact"])


@router.post("/contact", status_code=201)
def create_contact(data: ContactIn, request: Request, db: Session = Depends(get_db)) -> dict:
    try:
        submit_contact(db, data, client_ip(request))
    except AuthError as error:
        fail(error)
    return {"ok": True}
