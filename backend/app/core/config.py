from functools import lru_cache
from typing import Literal

from pydantic import Field, PositiveFloat, PositiveInt, ValidationError, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class SettingsError(RuntimeError):
    """Raised at start-up when a setting is missing or invalid."""


class Settings(BaseSettings):
    """Settings read from the environment and backend/.env.

    Only what the built specs need. Tuning values come from architecture.md.
    """

    # Other variables in backend/.env belong to later specs and are ignored here.
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Which Supabase project this backend talks to. No default: the tests run only
    # against development, so the value must always be stated (D-48).
    app_env: Literal["development", "production"]
    database_url: str = Field(min_length=1)
    # Pool size and tuning values (architecture.md section 10).
    db_pool_size: PositiveInt = 5

    supabase_url: str = Field(min_length=1)
    # The only origin allowed by CORS (NFR-18). No default: a missing value must
    # stop the start-up, never fall back to a local address.
    frontend_origin: str = Field(min_length=1)

    # JWKS cache (architecture.md section 4, D-44).
    jwks_cache_ttl_seconds: PositiveInt = 600
    jwks_refresh_min_interval_seconds: PositiveInt = 30
    jwks_fetch_timeout_seconds: PositiveFloat = 5

    @field_validator("supabase_url", "frontend_origin", mode="before")
    @classmethod
    def strip_trailing_slash(cls, value: object) -> object:
        # CORS compares origins as exact strings, and the issuer is built from the URL.
        if isinstance(value, str):
            return value.strip().rstrip("/")
        return value

    @property
    def supabase_auth_url(self) -> str:
        """Base URL of Supabase Auth; also the expected `iss` claim of access tokens."""
        return f"{self.supabase_url}/auth/v1"

    @property
    def jwks_url(self) -> str:
        return f"{self.supabase_auth_url}/.well-known/jwks.json"


@lru_cache
def get_settings() -> Settings:
    try:
        return Settings()
    except ValidationError as error:
        # The validation error text includes the values read from the environment,
        # secrets among them, so only the setting names are reported.
        names = sorted({str(detail["loc"][0]).upper() for detail in error.errors()})
        raise SettingsError(
            f"Missing or invalid settings: {', '.join(names)}"
        ) from None
