import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class BookingIn(BaseModel):
    unit: str = Field(min_length=1, max_length=16)
    idempotency_key: str = Field(min_length=8, max_length=80)

    @field_validator("unit")
    @classmethod
    def stored_unit(cls, value: str) -> str:
        name = value.strip()
        if not name or len(name) > 16:
            raise ValueError("Choose a stored unit.")
        return name

    @field_validator("idempotency_key")
    @classmethod
    def simple_key(cls, value: str) -> str:
        key = value.strip()
        if not re.fullmatch(r"[A-Za-z0-9_-]+", key):
            raise ValueError("Use a simple booking reference.")
        return key


class BuilderBookingIn(BaseModel):
    action: Literal["accept", "confirm"]
