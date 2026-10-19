"""Shared test setup: the APP_ENV guard, fixed settings, generated signing keys, and a
fake JWKS source.

No test uses a real token. Tests that need a database use the development Supabase
project (D-48); everything else needs no network.
"""

import json
import os
import sys
import time
from collections.abc import AsyncIterator, Callable
from dataclasses import dataclass
from typing import Any
from uuid import uuid4

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from httpx import ASGITransport, AsyncClient
from jwt.algorithms import ECAlgorithm
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.core.config import Settings, get_settings

DEVELOPMENT = "development"
REFUSAL_MESSAGE = "Tests run only when APP_ENV=development."


class DatabaseEnvironment(BaseSettings):
    """The only two values the tests take from backend/.env (D-48)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str | None = None
    database_url: str | None = None


def guard_development_database() -> None:
    """Refuse to run unless APP_ENV is exactly "development" (D-48)."""
    environment = DatabaseEnvironment()
    if environment.app_env != DEVELOPMENT:
        print(REFUSAL_MESSAGE)
        sys.exit(1)
    os.environ["APP_ENV"] = DEVELOPMENT
    if environment.database_url:
        os.environ["DATABASE_URL"] = environment.database_url


# Before the app is imported: apart from the two values above, tests never read
# backend/.env, and use fixed values.
guard_development_database()
Settings.model_config["env_file"] = None
os.environ["SUPABASE_URL"] = "https://test-project.supabase.co"
os.environ["FRONTEND_ORIGIN"] = "http://frontend.test"

from app.core.auth import (
    AUTHENTICATED_AUDIENCE,
    JwksCache,
    JwksFetchError,
    get_jwks_cache,
)
from app.main import app

TOKEN_LIFETIME_SECONDS = 300


@dataclass
class SigningKey:
    key_id: str
    private_key: ec.EllipticCurvePrivateKey
    public_jwk: dict[str, Any]


def make_signing_key(key_id: str) -> SigningKey:
    private_key = ec.generate_private_key(ec.SECP256R1())
    public_jwk = json.loads(ECAlgorithm.to_jwk(private_key.public_key()))
    public_jwk.update({"kid": key_id, "alg": "ES256", "use": "sig"})
    return SigningKey(key_id=key_id, private_key=private_key, public_jwk=public_jwk)


class FakeKeySource:
    """Stands in for the JWKS endpoint; counts calls and can be made to fail."""

    def __init__(self, keys: list[dict[str, Any]]) -> None:
        self.keys = keys
        self.calls = 0
        self.fails = False

    async def __call__(self) -> list[dict[str, Any]]:
        self.calls += 1
        if self.fails:
            raise JwksFetchError("simulated failure")
        return list(self.keys)


class FakeClock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += seconds


TokenFactory = Callable[..., str]


@pytest.fixture(scope="session")
def anyio_backend() -> str:
    # Session scope: one event loop for the whole run, so the database tests can keep
    # one connection pool instead of connecting again in every test (D-48).
    return "asyncio"


@pytest.fixture
def signing_key() -> SigningKey:
    return make_signing_key("test-key-1")


@pytest.fixture
def key_source(signing_key: SigningKey) -> FakeKeySource:
    return FakeKeySource([signing_key.public_jwk])


@pytest.fixture
def clock() -> FakeClock:
    return FakeClock()


@pytest.fixture
def jwks_cache(key_source: FakeKeySource, clock: FakeClock) -> JwksCache:
    settings = get_settings()
    return JwksCache(
        fetch_keys=key_source,
        cache_ttl_seconds=settings.jwks_cache_ttl_seconds,
        refresh_min_interval_seconds=settings.jwks_refresh_min_interval_seconds,
        clock=clock,
    )


@pytest.fixture
def user_id() -> str:
    return str(uuid4())


@pytest.fixture
def make_token(signing_key: SigningKey, user_id: str) -> TokenFactory:
    """Build a token like Supabase's; keyword arguments override or drop (None) claims."""

    def factory(
        key: SigningKey | None = None,
        headers: dict[str, Any] | None = None,
        **claims: Any,
    ) -> str:
        key = key or signing_key
        now = int(time.time())
        payload: dict[str, Any] = {
            "sub": user_id,
            "aud": AUTHENTICATED_AUDIENCE,
            "iss": get_settings().supabase_auth_url,
            "iat": now,
            "exp": now + TOKEN_LIFETIME_SECONDS,
            "role": "authenticated",
        }
        payload.update(claims)
        payload = {name: value for name, value in payload.items() if value is not None}
        return jwt.encode(
            payload,
            key.private_key,
            algorithm="ES256",
            headers={"kid": key.key_id, **(headers or {})},
        )

    return factory


@pytest.fixture
async def client(jwks_cache: JwksCache) -> AsyncIterator[AsyncClient]:
    app.dependency_overrides[get_jwks_cache] = lambda: jwks_cache
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as test_client:
        yield test_client
    app.dependency_overrides.clear()
