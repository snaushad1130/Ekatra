"""Builder project media stored on disk, with the path kept in MariaDB."""

import re
import secrets
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.errors import AuthError
from app.modules.catalog.builder_portal import ensure_builder
from app.modules.identity.models import User
from app.modules.identity.photos import media_root, stored_photo

PAGE_SIZE = 50
MAX_BYTES = 10 * 1024 * 1024
KINDS = {
    "Project images",
    "Property images",
    "Floor plans",
    "Videos",
    "Brochures",
    "Supporting documents",
}
ALLOWED = {
    ".jpg": "image",
    ".jpeg": "image",
    ".png": "image",
    ".webp": "image",
    ".mp4": "video",
    ".pdf": "pdf",
}


def _text(value) -> str:
    return "" if value is None else str(value)


def _owned_project(db: Session, builder_id: int, seed_key: str):
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,16}", seed_key or ""):
        raise AuthError(404, "not_found", "That project was not found.")
    row = db.execute(
        text(
            "SELECT id, seed_key FROM projects "
            "WHERE seed_key = :seed_key AND builder_id = :builder_id"
        ),
        {"seed_key": seed_key, "builder_id": builder_id},
    ).mappings().first()
    if row is None:
        raise AuthError(404, "not_found", "That project was not found.")
    return row


def _row(item: dict) -> dict:
    return {
        "id": str(item["id"]),
        "kind": _text(item["kind"]),
        "file_name": _text(item["file_name"]),
        "status": _text(item["status"]),
        "created_at": _text(item["created_at"]),
    }


def list_project_media(db: Session, user: User, seed_key: str, offset: int) -> dict:
    builder_id = ensure_builder(db, user)
    project = _owned_project(db, builder_id, seed_key)
    start = offset if offset > 0 else 0
    if start > 10000:
        start = 10000
    total = db.execute(
        text(
            "SELECT COUNT(*) AS total FROM project_media "
            "WHERE project_id = :project_id AND builder_id = :builder_id AND status = 'Live'"
        ),
        {"project_id": int(project["id"]), "builder_id": builder_id},
    ).scalar()
    rows = db.execute(
        text(
            "SELECT id, kind, file_name, status, created_at FROM project_media "
            "WHERE project_id = :project_id AND builder_id = :builder_id AND status = 'Live' "
            "ORDER BY id DESC "
            "LIMIT :row_limit OFFSET :row_offset"
        ),
        {
            "project_id": int(project["id"]),
            "builder_id": builder_id,
            "row_limit": PAGE_SIZE,
            "row_offset": start,
        },
    ).mappings()
    return {
        "total": int(total or 0),
        "media": [_row(row) for row in rows],
    }


def _safe_name(original: str | None) -> str:
    name = Path(original or "file").name
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "-", name).strip(".-") or "file"
    return cleaned[:120]


def _suffix(name: str, payload: bytes) -> str:
    suffix = Path(name).suffix.lower()
    if suffix in ALLOWED:
        return suffix
    if payload.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if payload.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if payload.startswith(b"%PDF"):
        return ".pdf"
    raise AuthError(422, "invalid_file", "Choose a JPG, PNG, WebP, MP4, or PDF file.")


def store_project_media(
    db: Session,
    user: User,
    seed_key: str,
    kind: str,
    payload: bytes,
    original_name: str | None,
) -> dict:
    if kind not in KINDS:
        raise AuthError(422, "invalid_kind", "Choose a media type from the list.")
    if not payload or len(payload) > MAX_BYTES:
        raise AuthError(422, "invalid_file", "Choose a file under 10 MB.")
    builder_id = ensure_builder(db, user)
    project = _owned_project(db, builder_id, seed_key)
    file_name = _safe_name(original_name)
    suffix = _suffix(file_name, payload)
    if not file_name.lower().endswith(suffix):
        file_name = (file_name + suffix)[:160]
    folder = media_root() / "projects" / str(int(project["id"]))
    folder.mkdir(parents=True, exist_ok=True)
    stored_name = secrets.token_hex(8) + suffix
    relative = f"projects/{int(project['id'])}/{stored_name}"
    (folder / stored_name).write_bytes(payload)
    db.execute(
        text(
            "INSERT INTO project_media "
            "(project_id, builder_id, kind, file_name, stored_path, status) "
            "VALUES (:project_id, :builder_id, :kind, :file_name, :stored_path, 'Live')"
        ),
        {
            "project_id": int(project["id"]),
            "builder_id": builder_id,
            "kind": kind,
            "file_name": file_name[:160],
            "stored_path": relative,
        },
    )
    db.commit()
    return list_project_media(db, user, seed_key, 0)


def _owned_media(db: Session, builder_id: int, media_id: str):
    if not media_id.isdigit() or len(media_id) > 18:
        raise AuthError(404, "not_found", "That file was not found.")
    row = db.execute(
        text(
            "SELECT id, stored_path, file_name, status FROM project_media "
            "WHERE id = :media_id AND builder_id = :builder_id"
        ),
        {"media_id": int(media_id), "builder_id": builder_id},
    ).mappings().first()
    if row is None or _text(row["status"]) != "Live":
        raise AuthError(404, "not_found", "That file was not found.")
    return row


def project_media_file(db: Session, user: User, media_id: str) -> Path:
    builder_id = ensure_builder(db, user)
    row = _owned_media(db, builder_id, media_id)
    path = stored_photo(_text(row["stored_path"]))
    if path is None:
        raise AuthError(404, "not_found", "That file was not found.")
    return path


def remove_project_media(db: Session, user: User, media_id: str) -> dict:
    builder_id = ensure_builder(db, user)
    row = _owned_media(db, builder_id, media_id)
    db.execute(
        text(
            "UPDATE project_media SET status = 'Removed' "
            "WHERE id = :media_id AND builder_id = :builder_id AND status = 'Live'"
        ),
        {"media_id": int(row["id"]), "builder_id": builder_id},
    )
    db.commit()
    project = db.execute(
        text(
            "SELECT p.seed_key FROM project_media AS m "
            "INNER JOIN projects AS p ON p.id = m.project_id "
            "WHERE m.id = :media_id"
        ),
        {"media_id": int(row["id"])},
    ).mappings().first()
    seed_key = _text(project["seed_key"]) if project else ""
    return list_project_media(db, user, seed_key, 0)
