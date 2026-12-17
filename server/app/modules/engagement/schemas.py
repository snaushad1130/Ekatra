import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator

VisitSlot = Literal[
    "10:30 AM",
    "11:30 AM",
    "12:00 PM",
    "03:00 PM",
    "04:00 PM",
    "05:00 PM",
]


class VisitIn(BaseModel):
    property_id: str = Field(min_length=1, max_length=16)
    date: str = Field(min_length=10, max_length=10)
    slot: VisitSlot
    idempotency_key: str = Field(min_length=8, max_length=80)

    @field_validator("property_id")
    @classmethod
    def property_key(cls, value: str) -> str:
        key = value.strip()
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,16}", key):
            raise ValueError("Choose a listed property.")
        return key

    @field_validator("date")
    @classmethod
    def visit_day(cls, value: str) -> str:
        day = value.strip()
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", day):
            raise ValueError("Choose a date from the next 10 days.")
        return day

    @field_validator("idempotency_key")
    @classmethod
    def simple_key(cls, value: str) -> str:
        key = value.strip()
        if not re.fullmatch(r"[A-Za-z0-9_-]+", key):
            raise ValueError("Use a simple visit reference.")
        return key


class EnquiryIn(BaseModel):
    property_id: str = Field(min_length=1, max_length=16)
    message: str = Field(min_length=1, max_length=500)
    idempotency_key: str = Field(min_length=8, max_length=80)


class VisitChange(BaseModel):
    date: str = Field(min_length=10, max_length=10)
    slot: VisitSlot

    @field_validator("date")
    @classmethod
    def visit_day(cls, value: str) -> str:
        day = value.strip()
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", day):
            raise ValueError("Choose a date from the next 10 days.")
        return day
