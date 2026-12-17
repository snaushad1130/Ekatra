from pathlib import Path

from PIL import Image
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AuthError

MAX_BYTES = 2 * 1024 * 1024


def media_root() -> Path:
    configured = Path(get_settings().media_root)
    if configured.is_absolute():
        return configured
    return Path(__file__).resolve().parents[3] / configured


def _kind(payload: bytes) -> str | None:
    if payload.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if payload.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if len(payload) >= 12 and payload[:4] == b"RIFF" and payload[8:12] == b"WEBP":
        return "webp"
    return None


def _folder(user_id: int) -> Path:
    return media_root() / "avatars" / str(user_id)


def save_original(user_id: int, payload: bytes) -> None:
    kind = _kind(payload)
    if kind is None or not payload or len(payload) > MAX_BYTES:
        raise AuthError(422, "invalid_photo", "Choose a JPEG, PNG, or WebP image under 2 MB.")
    folder = _folder(user_id)
    folder.mkdir(parents=True, exist_ok=True)
    for name in ("original.jpg", "original.png", "original.webp", "avatar.jpg"):
        path = folder / name
        if path.exists():
            path.unlink()
    (folder / f"original.{kind}").write_bytes(payload)


def stored_photo(relative: str | None) -> Path | None:
    if not relative or relative.startswith(("/", "\\")) or ".." in relative.replace("\\", "/"):
        return None
    root = media_root().resolve()
    full = (root / relative).resolve()
    if root not in full.parents or not full.is_file():
        return None
    return full


def resize_pending(db: Session) -> int:
    root = media_root() / "avatars"
    if not root.is_dir():
        return 0
    resized = 0
    for folder in root.iterdir():
        if not folder.is_dir() or not folder.name.isdigit():
            continue
        original = next(
            (folder / name for name in ("original.jpg", "original.png", "original.webp") if (folder / name).is_file()),
            None,
        )
        if original is None:
            continue
        target = folder / "avatar.jpg"
        if target.is_file() and target.stat().st_mtime >= original.stat().st_mtime:
            continue
        with Image.open(original) as image:
            frame = image.convert("RGB")
            frame.thumbnail((256, 256))
            frame.save(target, "JPEG", quality=85)
        db.execute(
            text("UPDATE buyer_profiles SET photo_path = :path WHERE user_id = :user_id"),
            {"path": f"avatars/{folder.name}/avatar.jpg", "user_id": int(folder.name)},
        )
        resized += 1
    if resized:
        db.commit()
    return resized
