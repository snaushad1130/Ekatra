"""Public project media for published listings. Paths stay on the server."""

import re
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.db import call_procedure
from app.core.errors import AuthError
from app.modules.identity.photos import stored_photo

PAGE_SIZE = 50


def _text(value) -> str:
    return "" if value is None else str(value)


def list_public_media(db: Session, project_key: str, offset: int) -> dict:
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,16}", project_key or ""):
        raise AuthError(404, "not_found", "That project was not found.")
    start = offset if offset > 0 else 0
    if start > 10000:
        start = 10000
    project = db.execute(
        text(
            "SELECT pr.id FROM projects AS pr "
            "WHERE pr.seed_key = :project_key "
            "AND EXISTS ("
            "SELECT 1 FROM properties AS p "
            "WHERE p.project_id = pr.id AND p.listing_status = 'Published'"
            ")"
        ),
        {"project_key": project_key},
    ).first()
    if project is None:
        raise AuthError(404, "not_found", "That project was not found.")
    total = db.execute(
        text(
            "SELECT COUNT(*) FROM project_media "
            "WHERE project_id = :project_id AND status = 'Live'"
        ),
        {"project_id": int(project[0])},
    ).scalar()
    rows = call_procedure(
        db,
        "list_public_project_media",
        {"project_key": project_key, "row_limit": PAGE_SIZE, "row_offset": start},
    )
    return {
        "total": int(total or 0),
        "media": [
            {
                "id": str(row["id"]),
                "kind": _text(row["kind"]),
                "file_name": _text(row["file_name"]),
                "status": _text(row["status"]),
            }
            for row in rows
        ],
    }


def public_media_file(db: Session, media_id: str) -> Path:
    if not media_id.isdigit() or len(media_id) > 18:
        raise AuthError(404, "not_found", "That file was not found.")
    row = db.execute(
        text(
            "SELECT m.stored_path FROM project_media AS m "
            "INNER JOIN projects AS pr ON pr.id = m.project_id "
            "WHERE m.id = :media_id AND m.status = 'Live' "
            "AND EXISTS ("
            "SELECT 1 FROM properties AS p "
            "WHERE p.project_id = pr.id AND p.listing_status = 'Published'"
            ")"
        ),
        {"media_id": int(media_id)},
    ).mappings().first()
    if row is None:
        raise AuthError(404, "not_found", "That file was not found.")
    path = stored_photo(_text(row["stored_path"]))
    if path is None:
        raise AuthError(404, "not_found", "That file was not found.")
    return path
