import logging
from datetime import datetime, timezone
from logging.handlers import RotatingFileHandler
from pathlib import Path

from app.core.config import get_settings

_READY = False


class LineFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        stamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        level = record.levelname.lower().replace("warning", "warn")
        source = getattr(record, "source", "api")
        request_id = getattr(record, "request_id", "-")
        route = getattr(record, "route", "-")
        status = getattr(record, "status", "-")
        duration = getattr(record, "duration_ms", "-")
        user_id = getattr(record, "user_id", "-")
        line = (
            f"{stamp} {level} source={source} logger={record.name} "
            f"request_id={request_id} route={route} status={status} "
            f"duration_ms={duration} user_id={user_id}"
        )
        message = record.getMessage()
        if message:
            line = f"{line} msg={message}"
        if record.exc_info:
            line = f"{line}\n{self.formatException(record.exc_info)}"
        return line


def setup_logging() -> None:
    global _READY
    if _READY:
        return
    settings = get_settings()
    path = Path(settings.log_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    handler = RotatingFileHandler(path, maxBytes=1_000_000, backupCount=3, encoding="utf-8")
    handler.setFormatter(LineFormatter())
    level = {"info": logging.INFO, "warn": logging.WARNING, "error": logging.ERROR}[settings.log_level]
    root = logging.getLogger()
    root.handlers.clear()
    root.setLevel(level)
    root.addHandler(handler)
    _READY = True


def get_logger(name: str) -> logging.Logger:
    setup_logging()
    return logging.getLogger(name)
