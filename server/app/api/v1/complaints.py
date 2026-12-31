from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.deps import client_ip, current_user, fail, optional_user
from app.core.db import get_db
from app.core.errors import AuthError
from app.modules.identity.models import User
from app.modules.trust.schemas import ComplaintIn
from app.modules.trust.service import load_own_complaints, raise_complaint

router = APIRouter(tags=["complaints"])


@router.get("/complaints")
def read_complaints(user: User = Depends(current_user), db: Session = Depends(get_db)) -> dict:
    if user.role not in {"buyer", "builder"}:
        fail(AuthError(403, "account_unavailable", "This page is for buyer and builder accounts."))
    return load_own_complaints(db, user)


@router.post("/complaints", status_code=201)
def create_complaint(
    data: ComplaintIn,
    request: Request,
    user: User | None = Depends(optional_user),
    db: Session = Depends(get_db),
) -> dict:
    if user is not None and user.role not in {"buyer", "builder"}:
        fail(AuthError(403, "account_unavailable", "This page is for buyer and builder accounts."))
    try:
        return raise_complaint(db, user, data, client_ip(request))
    except AuthError as error:
        fail(error)
