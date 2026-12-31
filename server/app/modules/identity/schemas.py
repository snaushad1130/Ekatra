import re
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator


class RegisterIn(BaseModel):
    role: Literal["buyer", "builder"]
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    phone: str = Field(min_length=8, max_length=32)
    company: str | None = Field(default=None, max_length=160)

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("password")
    @classmethod
    def password_strength(cls, value: str) -> str:
        if not re.search(r"[A-Z]", value) or not re.search(r"[0-9]", value):
            raise ValueError("Use 8+ characters with a capital letter and a number")
        return value


class BuyerStatusIn(BaseModel):
    status: Literal["Active", "Deactivated"]


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: str) -> str:
        return value.strip().lower()


class OtpIn(BaseModel):
    purpose: Literal["register", "login", "change_phone"]
    phone: str = Field(min_length=8, max_length=32)
    code: str = Field(min_length=4, max_length=12)
    role: Literal["buyer", "builder"] = "buyer"
    name: str | None = Field(default=None, max_length=120)
    email: EmailStr | None = None
    password: str | None = Field(default=None, max_length=72)
    company: str | None = Field(default=None, max_length=160)

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: str | None) -> str | None:
        return value.strip().lower() if value else value

    @model_validator(mode="after")
    def register_fields(self):
        if self.purpose != "register":
            return self
        if not self.name or len(self.name.strip()) < 2:
            raise ValueError("Enter your full name")
        if not self.email:
            raise ValueError("Enter a valid email address")
        if (
            not self.password
            or len(self.password) < 8
            or not re.search(r"[A-Z]", self.password)
            or not re.search(r"[0-9]", self.password)
        ):
            raise ValueError("Use 8+ characters with a capital letter and a number")
        return self


class GoogleIn(BaseModel):
    credential: str = Field(min_length=20, max_length=4096)
    role: Literal["buyer", "builder"] = "buyer"


class NotificationsIn(BaseModel):
    email: bool
    sms: bool
    whatsapp: bool
    tiers: bool
    visits: bool
    marketing: bool


class AccountPatch(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=32)
    city: str | None = Field(default=None, max_length=80)
    cities: list[str] | None = None
    prefs: list[str] | None = None
    budget_min: int | None = Field(default=None, ge=0)
    budget_max: int | None = Field(default=None, ge=0)
    notifications: NotificationsIn | None = None


class SavedIn(BaseModel):
    id: str = Field(min_length=1, max_length=16)
    saved: bool


class CompareIn(BaseModel):
    id: str = Field(min_length=1, max_length=16)
    compared: bool


class RecentIn(BaseModel):
    id: str = Field(min_length=1, max_length=16)


class PasswordIn(BaseModel):
    current_password: str = Field(min_length=1, max_length=72)
    new_password: str = Field(min_length=8, max_length=72)

    @field_validator("new_password")
    @classmethod
    def password_strength(cls, value: str) -> str:
        if not re.search(r"[A-Z]", value) or not re.search(r"[0-9]", value):
            raise ValueError("Use 8+ characters with a capital letter and a number")
        return value


class ForgotIn(BaseModel):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: str) -> str:
        return value.strip().lower()


class ResetIn(BaseModel):
    token: str = Field(min_length=16, max_length=128)
    password: str = Field(min_length=8, max_length=72)

    @field_validator("password")
    @classmethod
    def password_strength(cls, value: str) -> str:
        if not re.search(r"[A-Z]", value) or not re.search(r"[0-9]", value):
            raise ValueError("Use 8+ characters with a capital letter and a number")
        return value
