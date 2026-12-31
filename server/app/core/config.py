from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = Field(min_length=1)
    secret_key: str = Field(min_length=32)
    google_client_id: str = ""
    otp_dev_code: str = ""
    google_issuer: str = Field(min_length=1)
    allowed_origins: str = Field(min_length=1)
    session_cookie_name: str = Field(min_length=1)
    session_max_age_seconds: int = Field(gt=0)
    log_path: str = Field(min_length=1)
    log_level: str = Field(min_length=1)
    contact_to_email: str = ""
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    site_url: str = ""
    media_root: str = "media"

    @field_validator("contact_to_email", "smtp_host", "smtp_username", "smtp_password", "smtp_from", "site_url")
    @classmethod
    def strip_mail(cls, value: str) -> str:
        return value.strip()

    @field_validator("log_level")
    @classmethod
    def known_level(cls, value: str) -> str:
        level = value.strip().lower()
        if level not in {"info", "warn", "error"}:
            raise ValueError("LOG_LEVEL must be info, warn, or error")
        return level

    @property
    def origins(self) -> list[str]:
        return [item.strip() for item in self.allowed_origins.split(",") if item.strip()]

    @property
    def issuers(self) -> list[str]:
        return [item.strip() for item in self.google_issuer.split(",") if item.strip()]

    @property
    def cookie_secure(self) -> bool:
        return bool(self.origins) and all(origin.startswith("https://") for origin in self.origins)


@lru_cache
def get_settings() -> Settings:
    return Settings()
