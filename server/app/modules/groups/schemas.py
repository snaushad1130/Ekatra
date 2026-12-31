import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class GroupDecisionIn(BaseModel):
    action: Literal["flag", "unflag", "open", "cancel"]


class JoinIn(BaseModel):
    idempotency_key: str = Field(min_length=8, max_length=80)
    invite_token: str = Field(default="", max_length=80)

    @field_validator("idempotency_key")
    @classmethod
    def simple_key(cls, value: str) -> str:
        key = value.strip()
        if not re.fullmatch(r"[A-Za-z0-9_-]+", key):
            raise ValueError("Use a simple join reference.")
        return key

    @field_validator("invite_token")
    @classmethod
    def clean_invite(cls, value: str) -> str:
        token = (value or "").strip()
        if token and not re.fullmatch(r"[A-Za-z0-9_-]+", token):
            raise ValueError("That invitation is not valid.")
        return token


class InviteIn(BaseModel):
    channel: Literal["WhatsApp", "Email", "Link"]
    recipient: str = Field(default="", max_length=255)


class CreateGroupIn(BaseModel):
    name: str = Field(min_length=4, max_length=160)
    property_id: str = Field(min_length=1, max_length=16)
    target: int = Field(ge=3, le=50)
    closing: str = Field(min_length=10, max_length=10)
    description: str = Field(default="", max_length=240)
    group_type: Literal["Public", "Private"]
    idempotency_key: str = Field(min_length=8, max_length=80)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        name = value.strip()
        if len(name) < 4:
            raise ValueError("Give your group a name.")
        return name

    @field_validator("property_id")
    @classmethod
    def clean_property(cls, value: str) -> str:
        key = value.strip()
        if not re.fullmatch(r"[A-Za-z0-9_-]+", key):
            raise ValueError("Choose a published listing.")
        return key

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str) -> str:
        return (value or "").strip()[:240]

    @field_validator("idempotency_key")
    @classmethod
    def simple_create_key(cls, value: str) -> str:
        key = value.strip()
        if not re.fullmatch(r"[A-Za-z0-9_-]+", key):
            raise ValueError("Use a simple create reference.")
        return key
