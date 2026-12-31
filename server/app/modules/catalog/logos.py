"""Store a builder logo and verification documents. The request does not resize."""

import re
from pathlib import Path

from PIL import Image
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.errors import AuthError
from app.modules.identity.photos import media_root, stored_photo

LOGO_BYTES = 2 * 1024 * 1024
DOC_BYTES = 10 * 1024 * 1024
DOC_KINDS = ("incorporation", "rera", "gst", "signatory")
LOCKED = ("Submitted", "Under review", "Approved")


def _image_kind(payload: bytes) -> str | None:
    if payload.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if payload.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if len(payload) >= 12 and payload[:4] == b"RIFF" and payload[8:12] == b"WEBP":
        return "webp"
    return None


def _file_kind(payload: bytes) -> str | None:
    if payload.startswith(b"%PDF"):
        return "pdf"
    return _image_kind(payload)


def _safe_name(value: str | None) -> str:
    raw = (value or "document").replace("\\", "/").split("/")[-1]
    cleaned = re.sub(r"[^\w.\- ]+", "", raw).strip()[:160]
    return cleaned or "document"


def _clear_folder(folder: Path, keep: str) -> None:
    if not folder.is_dir():
        return
    for path in folder.iterdir():
        if path.is_file() and path.name != keep:
            path.unlink()


def require_logo(payload: bytes) -> None:
    if _image_kind(payload) is None or not payload or len(payload) > LOGO_BYTES:
        raise AuthError(422, "invalid_logo", "Choose a PNG, JPEG, or WebP image under 2 MB.")


def require_document(kind: str, payload: bytes) -> None:
    if kind not in DOC_KINDS:
        raise AuthError(422, "invalid_document", "That document is not part of this form.")
    if _file_kind(payload) is None or not payload or len(payload) > DOC_BYTES:
        raise AuthError(422, "invalid_document", "Choose a PDF, JPEG, PNG, or WebP file under 10 MB.")


def save_logo(builder_id: int, payload: bytes) -> None:
    kind = _image_kind(payload)
    if kind is None or not payload or len(payload) > LOGO_BYTES:
        raise AuthError(422, "invalid_logo", "Choose a PNG, JPEG, or WebP image under 2 MB.")
    folder = media_root() / "logos" / str(builder_id)
    folder.mkdir(parents=True, exist_ok=True)
    _clear_folder(folder, "")
    (folder / f"original.{kind}").write_bytes(payload)


def save_document(builder_id: int, kind: str, payload: bytes, original_name: str | None) -> tuple[str, str]:
    if kind not in DOC_KINDS:
        raise AuthError(422, "invalid_document", "That document is not part of this form.")
    stored = _file_kind(payload)
    if stored is None or not payload or len(payload) > DOC_BYTES:
        raise AuthError(422, "invalid_document", "Choose a PDF, JPEG, PNG, or WebP file under 10 MB.")
    folder = media_root() / "builders" / str(builder_id)
    folder.mkdir(parents=True, exist_ok=True)
    relative = f"builders/{builder_id}/{kind}.{stored}"
    for path in folder.glob(f"{kind}.*"):
        if path.is_file():
            path.unlink()
    (folder / f"{kind}.{stored}").write_bytes(payload)
    return relative, _safe_name(original_name)


def resize_builder_logos(db: Session) -> int:
    root = media_root() / "logos"
    if not root.is_dir():
        return 0
    resized = 0
    for folder in root.iterdir():
        if not folder.is_dir() or not folder.name.isdigit():
            continue
        original = next(
            (
                folder / name
                for name in ("original.jpg", "original.png", "original.webp")
                if (folder / name).is_file()
            ),
            None,
        )
        if original is None:
            continue
        target = folder / "logo.jpg"
        if target.is_file() and target.stat().st_mtime >= original.stat().st_mtime:
            continue
        with Image.open(original) as image:
            frame = image.convert("RGB")
            frame.thumbnail((256, 256))
            frame.save(target, "JPEG", quality=85)
        db.execute(
            text("UPDATE builders SET logo_path = :path WHERE id = :builder_id"),
            {"path": f"logos/{folder.name}/logo.jpg", "builder_id": int(folder.name)},
        )
        resized += 1
    if resized:
        db.commit()
    return resized


def logo_file(relative: str | None) -> Path:
    path = stored_photo(relative)
    if path is None:
        raise AuthError(404, "not_found", "No logo is stored yet.")
    return path


def document_file(relative: str | None) -> Path:
    path = stored_photo(relative)
    if path is None:
        raise AuthError(404, "not_found", "That document was not found.")
    return path
