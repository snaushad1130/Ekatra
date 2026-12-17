import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator

UNITS = ("A-0604", "A-1203", "B-0907", "B-1502", "A-2101")


class BookingIn(BaseModel):
    unit: Literal["A-0604", "A-1203", "B-0907", "B-1502", "A-2101"]
    idempotency_key: str = Field(min_length=8, max_length=80)

    @field_validator("idempotency_key")
    @classmethod
    def simple_key(cls, value: str) -> str:
        key = value.strip()
        if not re.fullmatch(r"[A-Za-z0-9_-]+", key):
            raise ValueError("Use a simple booking reference.")
        return key


class BookingPayIn(BaseModel):
    action: Literal["pay"]


class BuilderBookingIn(BaseModel):
    action: Literal["accept", "confirm"]
