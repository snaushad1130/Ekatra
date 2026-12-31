from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import require_buyer
from app.core.db import get_db
from app.modules.commerce.service import load_buyer_bookings
from app.modules.identity.models import User

router = APIRouter(tags=["bookings"])


@router.get("/bookings")
def read_bookings(user: User = Depends(require_buyer), db: Session = Depends(get_db)) -> dict:
    return load_buyer_bookings(db, user)
