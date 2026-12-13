from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import optional_buyer
from app.core.db import get_db
from app.modules.groups.service import load_group_campaigns
from app.modules.identity.models import User

router = APIRouter(tags=["groups"])


@router.get("/groups")
def read_groups(
    tab: str = "live",
    city: str = "",
    builder: str = "",
    type: str = "",
    size: str = "",
    discount: int | None = Query(default=None, ge=0, le=100),
    sort: str = "progress",
    offset: int = Query(default=0, ge=0, le=10000),
    user: User | None = Depends(optional_buyer),
    db: Session = Depends(get_db),
) -> dict:
    return load_group_campaigns(
        db,
        {
            "tab": tab,
            "city": city,
            "builder": builder,
            "type": type,
            "size": size,
            "discount": discount,
            "sort": sort,
            "offset": offset,
        },
        user.id if user else None,
    )
