from typing import Literal

from pydantic import BaseModel, Field


class CategoryIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    group: Literal["Residential", "Land", "Commercial", "Industrial"]


class CategoryEnabledIn(BaseModel):
    enabled: bool


class ProjectIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    category: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=240)
    city: str = Field(min_length=1, max_length=80)
    locality: str = Field(min_length=1, max_length=80)
    address: str = Field(min_length=1, max_length=200)
    rera: str = Field(default="", max_length=80)
    total_units: int = Field(ge=1, le=10000)
    possession: str = Field(min_length=7, max_length=7)
    construction: str = Field(min_length=1, max_length=40)
    amenities: list[str] = Field(default_factory=list, max_length=20)
    idempotency_key: str = Field(min_length=8, max_length=80, pattern=r"^[A-Za-z0-9_-]+$")


class UnitPriceIn(BaseModel):
    u: str = Field(min_length=1, max_length=16)
    adj: int = Field(ge=-100_000_000_000, le=100_000_000_000)


class PricingIn(BaseModel):
    price: int = Field(ge=1, le=100_000_000_000)
    parking: int = Field(ge=0, le=100_000_000_000)
    club: int = Field(ge=0, le=100_000_000_000)
    reg: float = Field(ge=0, le=30)
    maint: float = Field(ge=0, le=10000)
    other: int = Field(ge=0, le=100_000_000_000)
    floor_rise: int = Field(ge=0, le=100000)
    units: list[UnitPriceIn] = Field(default_factory=list, max_length=30)


class OfferTierIn(BaseModel):
    n: int = Field(ge=1, le=500)
    price: int = Field(ge=1, le=100_000_000_000)
    benefit: str = Field(default="", max_length=80)
    approved: bool = False


class OfferIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    property_id: str = Field(min_length=1, max_length=16)
    eligible: str = Field(min_length=1, max_length=80)
    max_buyers: int = Field(ge=1, le=500)
    tiers: list[OfferTierIn] = Field(min_length=1, max_length=5)
    start: str = Field(min_length=10, max_length=10)
    expiry: str = Field(min_length=10, max_length=10)
    closing: str = Field(min_length=10, max_length=10)
    conditions: str = Field(default="", max_length=240)
    description: str = Field(default="", max_length=240)
    publish: bool = False
    idempotency_key: str = Field(default="", max_length=80)


class GroupStatusIn(BaseModel):
    status: str = Field(min_length=1, max_length=60)


class GroupTierFlagIn(BaseModel):
    index: int = Field(ge=0, le=4)
    approved: bool


class GroupUpdateIn(BaseModel):
    text: str = Field(min_length=1, max_length=240)


class BuilderProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    contact: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=255)
    phone: str = Field(min_length=10, max_length=32)
    address: str = Field(min_length=1, max_length=200)
    website: str = Field(default="", max_length=160)
    cin: str = Field(default="", max_length=40)
    rera: str = Field(default="", max_length=80)
    gst: str = Field(default="", max_length=20)


class VisitStatusIn(BaseModel):
    status: str = Field(min_length=1, max_length=20)


class NotificationReadIn(BaseModel):
    keys: list[str] = Field(min_length=1, max_length=50)


class EnquiryUpdateIn(BaseModel):
    status: str | None = None
    follow: str | None = Field(default=None, max_length=240)


class ListingIn(BaseModel):
    project_id: str = Field(min_length=1, max_length=16)
    title: str = Field(min_length=1, max_length=160)
    category: str = Field(min_length=1, max_length=80)
    config: str = Field(min_length=1, max_length=40)
    price: int = Field(ge=1, le=100_000_000_000)
    area: int = Field(ge=1, le=10_000_000)
    inventory: int = Field(ge=1, le=10000)
    idempotency_key: str = Field(min_length=8, max_length=80, pattern=r"^[A-Za-z0-9_-]+$")


class BuilderRejectionIn(BaseModel):
    reason: str = Field(min_length=1, max_length=240)


class VerificationDecisionIn(BaseModel):
    status: Literal[
        "Under review",
        "Additional information required",
        "Rejected",
        "Approved",
    ]
    reason: str = Field(default="", max_length=240)


class ProjectDecisionIn(BaseModel):
    status: Literal["Published", "Rejected"]


class ListingDecisionIn(BaseModel):
    status: Literal["Published", "Rejected"]


class PlatformSettingsIn(BaseModel):
    max_group_days: int = Field(ge=1, le=365)
    min_tier_gap: int = Field(ge=1, le=50)
    require_phone: bool
    auto_expire: bool
    moderation: bool
    platform_fee: float = Field(ge=0, le=100)
    gst_residential_uc: float = Field(ge=0, le=100)
    gst_other_uc: float = Field(ge=0, le=100)
    gst_ready: float = Field(ge=0, le=100)
    stamp_duty_pct: float = Field(ge=0, le=100)
    disclaimer: str = Field(min_length=1, max_length=500)
    support_email: str = Field(default="", max_length=255)
    support_phone: str = Field(default="", max_length=32)
    support_hours: str = Field(default="", max_length=120)
    support_address: str = Field(default="", max_length=200)
