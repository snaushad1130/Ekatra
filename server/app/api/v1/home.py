from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.modules.catalog.service import load_catalog_home
from app.modules.groups.service import load_groups_home

router = APIRouter(tags=["home"])


@router.get("/home")
def guest_home(db: Session = Depends(get_db)) -> dict:
    return {**load_catalog_home(db), **load_groups_home(db)}
