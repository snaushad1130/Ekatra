import re
from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

settings = get_settings()
engine = create_engine(
    settings.database_url,
    pool_size=2,
    max_overflow=0,
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


_PROCEDURE = re.compile(r"^[a-z][a-z0-9_]*$")


def call_procedure(db: Session, name: str, params: dict | None = None) -> list[dict]:
    if not _PROCEDURE.fullmatch(name):
        raise ValueError("Unknown procedure")
    bound = params or {}
    placeholders = ", ".join(f":{key}" for key in bound)
    result = db.execute(text(f"CALL {name}({placeholders})"), bound)
    rows = [dict(row) for row in result.mappings().all()]
    result.close()
    return rows
