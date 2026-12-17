import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class GroupDecisionIn(BaseModel):
    action: Literal["flag", "unflag", "open", "cancel"]


class JoinIn(BaseModel):
    idempotency_key: str = Field(min_length=8, max_length=80)

    @field_validator("idempotency_key")
    @classmethod
    def simple_key(cls, value: str) -> str:
        key = value.strip()
        if not re.fullmatch(r"[A-Za-z0-9_-]+", key):
            raise ValueError("Use a simple join reference.")
        return key
