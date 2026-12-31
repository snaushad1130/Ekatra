from pydantic import BaseModel, EmailStr, Field


class ContactIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    topic: str = Field(min_length=1, max_length=80)
    message: str = Field(min_length=1, max_length=2000)


class NotificationReadIn(BaseModel):
    keys: list[str] = Field(min_length=1, max_length=50)
