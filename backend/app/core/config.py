from functools import lru_cache
from typing import Literal, Self

from pydantic import (
    Field,
    NonNegativeFloat,
    NonNegativeInt,
    PositiveFloat,
    PositiveInt,
    ValidationError,
    field_validator,
    model_validator,
)
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.core.constants import AI_CALL_TIMEOUT_SECONDS, EVALUATION_MAX_ATTEMPTS


class SettingsError(RuntimeError):
    """Raised at start-up when a setting is missing or invalid."""


class Settings(BaseSettings):
    """Settings read from the environment and backend/.env.

    Only what the built specs need. Tuning values come from architecture.md.
    """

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

    # Private CV storage (architecture.md section 6). The key bypasses every storage
    # rule, so it exists only here and in the hosting settings (NFR-17).
    supabase_service_role_key: str = Field(min_length=1)
    supabase_storage_bucket: str = Field(default="cvs", min_length=1)
    storage_timeout_seconds: PositiveFloat = 15
    file_cleanup_interval_minutes: PositiveInt = 10
    upload_grace_minutes: PositiveInt = 10

    # PDF jobs and the English check (architecture.md section 7). A memory limit of 0
    # turns the child's limit off; it is applied on Linux only.
    max_concurrent_pdf_jobs: PositiveInt = 2
    pdf_job_memory_limit_mb: NonNegativeInt = 200
    language_check_max_chars: PositiveInt = 20000

    # Public form protection (architecture.md section 9).
    max_tracked_ips: PositiveInt = 10000
    # How many proxies append to X-Forwarded-For in front of the app: the visitor's
    # address is the entry this many places from the right. 0 uses the socket address.
    forwarded_proxy_hops: NonNegativeInt = 1
    # Allowance for the form's text fields and multipart framing on top of the CV.
    application_fields_max_bytes: PositiveInt = 65536

    # AI layer (architecture.md section 8, D-36). The key exists only here and in the
    # hosting settings (NFR-17). Model and effort have no default: they are never a
    # literal in code.
    openai_api_key: str = Field(min_length=1)
    ai_model: str = Field(min_length=1)
    ai_reasoning_effort: Literal["none", "low", "medium", "high", "xhigh", "max"]
    ai_retry_delay_seconds: NonNegativeFloat = 2

    # Background evaluation (architecture.md section 3). With the worker off (local
    # development only) nothing is evaluated and no stuck check runs (D-54).
    worker_enabled: bool = True
    worker_poll_interval_seconds: PositiveFloat = 3
    max_concurrent_evaluations: PositiveInt = 4
    claim_lease_seconds: PositiveInt = 150

    @field_validator("supabase_url", "frontend_origin", mode="before")
    @classmethod
    def strip_trailing_slash(cls, value: object) -> object:
        # CORS compares origins as exact strings, and the issuer is built from the URL.
        if isinstance(value, str):
            return value.strip().rstrip("/")
        return value

    @model_validator(mode="after")
    def evaluation_ends_before_the_lease(self) -> Self:
        # A claim must not expire while its evaluation can still run, or the worker
        # claims the candidate again and pays for a second request (architecture.md
        # section 8, step 6 of "Request"; CR-5). Raised as SettingsError, not
        # ValueError: a whole-settings error has no field for get_settings to name.
        budget = evaluation_time_budget_seconds(self.ai_retry_delay_seconds)
        if budget >= self.claim_lease_seconds:
            raise SettingsError(
                "Invalid settings: EVALUATION_MAX_ATTEMPTS x AI_CALL_TIMEOUT_SECONDS"
                " + (EVALUATION_MAX_ATTEMPTS - 1) x AI_RETRY_DELAY_SECONDS"
                f" ({budget:g} s) must be below CLAIM_LEASE_SECONDS"
                f" ({self.claim_lease_seconds} s)"
            )
        return self

    @property
    def supabase_auth_url(self) -> str:
        """Base URL of Supabase Auth; also the expected `iss` claim of access tokens."""
        return f"{self.supabase_url}/auth/v1"

    @property
    def jwks_url(self) -> str:
        return f"{self.supabase_auth_url}/.well-known/jwks.json"


def evaluation_time_budget_seconds(retry_delay_seconds: float) -> float:
    """The longest one evaluation can last: every attempt at its full limit, with the
    pause between attempts (122 s with the defaults)."""
    return (
        EVALUATION_MAX_ATTEMPTS * AI_CALL_TIMEOUT_SECONDS
        + (EVALUATION_MAX_ATTEMPTS - 1) * retry_delay_seconds
    )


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
