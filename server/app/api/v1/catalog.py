from fastapi import APIRouter, Depends, Query
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import fail
from app.core.db import get_db
from app.core.errors import AuthError
from app.modules.catalog.public_media import list_public_media, public_media_file
from app.modules.catalog.service import load_catalog

router = APIRouter(tags=["catalog"])

_MEDIA = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
    ".mp4": "video/mp4",
}


@router.get("/catalog")
def read_catalog(city: str = "", db: Session = Depends(get_db)) -> dict:
    return load_catalog(db, city)


@router.get("/projects/{seed_key}/media")
def read_public_media(
    seed_key: str,
    offset: int = Query(default=0, ge=0, le=10000),
    db: Session = Depends(get_db),
) -> dict:
    try:
        return list_public_media(db, seed_key, offset)
    except AuthError as error:
        fail(error)


@router.get("/media/{media_id}")
def read_public_media_file(media_id: str, db: Session = Depends(get_db)) -> FileResponse:
    try:
        path = public_media_file(db, media_id)
    except AuthError as error:
        fail(error)
    return FileResponse(path, media_type=_MEDIA.get(path.suffix.lower(), "application/octet-stream"))
