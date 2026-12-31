from typing import Literal

from pydantic import BaseModel, Field


class ComplaintIn(BaseModel):
    name: str = Field(default="", max_length=120)
    against: str = Field(min_length=1, max_length=160)
    subject: str = Field(min_length=1, max_length=160)
    priority: Literal["High", "Medium", "Low"]
    details: str = Field(min_length=10, max_length=2000)


class ComplaintStatusIn(BaseModel):
    status: Literal["Investigating", "Escalated", "Resolved"]
