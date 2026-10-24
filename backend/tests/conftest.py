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
from uuid import UUID, uuid4

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from httpx import ASGITransport, AsyncClient
from jwt.algorithms import ECAlgorithm
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from app.core.config import Settings, get_settings

DEVELOPMENT = "development"
REFUSAL_MESSAGE = "Tests run only when APP_ENV=development."


class DatabaseEnvironment(BaseSettings):
    """The values the tests take from backend/.env (D-48): the database, and the
    storage of the development project for the one test that uses the real bucket."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str | None = None
    database_url: str | None = None
    supabase_url: str | None = None
    supabase_service_role_key: str | None = None
    # For the few real OpenAI checks only (marked slow, never in the default run).
    openai_api_key: str | None = None
    ai_model: str | None = None
    ai_reasoning_effort: str | None = None


@dataclass(frozen=True)
class RealStorageAccess:
    base_url: str
    service_key: str


@dataclass(frozen=True)
class RealAiAccess:
    api_key: str
    model: str
    reasoning_effort: str


@dataclass(frozen=True)
class RealServices:
    storage: RealStorageAccess | None
    ai: RealAiAccess | None


def guard_development_database() -> RealServices:
    """Refuse to run unless APP_ENV is exactly "development" (D-48)."""
    environment = DatabaseEnvironment()
    if environment.app_env != DEVELOPMENT:
        print(REFUSAL_MESSAGE)
        sys.exit(1)
    os.environ["APP_ENV"] = DEVELOPMENT
    if environment.database_url:
        os.environ["DATABASE_URL"] = environment.database_url
    storage = None
    if environment.supabase_url and environment.supabase_service_role_key:
        storage = RealStorageAccess(
            base_url=environment.supabase_url.strip().rstrip("/"),
            service_key=environment.supabase_service_role_key,
        )
    ai = None
    if (
        environment.openai_api_key
        and environment.ai_model
        and environment.ai_reasoning_effort
    ):
        ai = RealAiAccess(
            api_key=environment.openai_api_key,
            model=environment.ai_model,
            reasoning_effort=environment.ai_reasoning_effort,
        )
    return RealServices(storage=storage, ai=ai)


# Before the app is imported: apart from the values above, tests never read
# backend/.env, and use fixed values. The real storage and AI values are kept out of
# the app's settings; only the real-bucket and real-AI tests use them.
REAL_SERVICES = guard_development_database()
Settings.model_config["env_file"] = None
os.environ["SUPABASE_URL"] = "https://test-project.supabase.co"
os.environ["FRONTEND_ORIGIN"] = "http://frontend.test"
os.environ["SUPABASE_SERVICE_ROLE_KEY"] = "test-service-key"
os.environ["OPENAI_API_KEY"] = "test-openai-key"
os.environ["AI_MODEL"] = "test-model"
os.environ["AI_REASONING_EFFORT"] = "low"
os.environ["AI_RETRY_DELAY_SECONDS"] = "0"
# The worker never runs in the test suite unless a test starts one itself (D-54).
os.environ["WORKER_ENABLED"] = "false"

from app.applications.rate_limit import RateLimiter, get_rate_limiter
from app.core.auth import (
    AUTHENTICATED_AUDIENCE,
    JwksCache,
    JwksFetchError,
    get_jwks_cache,
)
from app.core.constants import APPLICATIONS_PER_IP_PER_HOUR
from app.core.db import create_database_engine, get_session
from app.core.file_cleanup import FileCleanup
from app.integrations.storage import get_storage
from app.main import app
from app.roles.models import Role
from tests.fake_storage import FakeStorage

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


@pytest.fixture
def real_storage_access() -> RealStorageAccess | None:
    """The development project's storage values, for the one real-bucket test."""
    return REAL_SERVICES.storage


@pytest.fixture
def real_ai_access() -> RealAiAccess | None:
    """The OpenAI values of backend/.env, for the real-AI checks (marked slow)."""
    return REAL_SERVICES.ai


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


# --- Database (D-48) ---------------------------------------------------------------
# The tests run against the development Supabase project. Each test works under new
# random user ids that belong to no real account, and deletes only the roles of those
# ids when it ends; the cascade removes their versions and candidates. Leftover
# file_cleanup rows of those roles are deleted too. No table is ever reset.

# Two connections: enough for the tests that send two requests at the same moment.
TEST_POOL_SIZE = 2


@pytest.fixture
def other_user_id() -> str:
    return str(uuid4())


@pytest.fixture(scope="session")
async def database_engine() -> AsyncIterator[AsyncEngine]:
    # One engine for the run: every new connection costs several network round trips.
    engine = create_database_engine(
        get_settings().database_url, pool_size=TEST_POOL_SIZE, max_overflow=0
    )
    yield engine
    await engine.dispose()


@pytest.fixture
async def database_client(
    client: AsyncClient,
    database_engine: AsyncEngine,
    user_id: str,
    other_user_id: str,
) -> AsyncIterator[AsyncClient]:
    """The app client with a database; removes this test's roles afterwards."""
    sessions = async_sessionmaker(database_engine, expire_on_commit=False)

    async def test_session() -> AsyncIterator[AsyncSession]:
        async with sessions() as session:
            yield session

    app.dependency_overrides[get_session] = test_session
    yield client
    await delete_test_data(database_engine, [UUID(user_id), UUID(other_user_id)])


async def delete_test_data(engine: AsyncEngine, test_user_ids: list[UUID]) -> None:
    async with engine.begin() as connection:
        role_ids = (
            await connection.execute(
                select(Role.id).where(Role.user_id.in_(test_user_ids))
            )
        ).scalars()
        for role_id in role_ids:
            # Storage paths start with the role id (architecture.md section 6).
            await connection.execute(
                delete(FileCleanup).where(FileCleanup.path.startswith(f"{role_id}/"))
            )
        await connection.execute(delete(Role).where(Role.user_id.in_(test_user_ids)))


@pytest.fixture
def auth_headers(make_token: Callable[..., str]) -> dict[str, str]:
    return {"Authorization": f"Bearer {make_token()}"}


@pytest.fixture
def other_auth_headers(
    make_token: Callable[..., str], other_user_id: str
) -> dict[str, str]:
    return {"Authorization": f"Bearer {make_token(sub=other_user_id)}"}


# --- Public application form (Spec 3) -------------------------------------------

RATE_WINDOW_SECONDS = 3600
MAX_TRACKED_TEST_ADDRESSES = 100


@pytest.fixture
def storage() -> FakeStorage:
    return FakeStorage()


@pytest.fixture
def rate_limiter() -> RateLimiter:
    # A new limiter per test, so attempts of one test never count in another.
    return RateLimiter(
        limit=APPLICATIONS_PER_IP_PER_HOUR,
        window_seconds=RATE_WINDOW_SECONDS,
        max_tracked=MAX_TRACKED_TEST_ADDRESSES,
    )


@pytest.fixture
async def public_client(
    database_client: AsyncClient, storage: FakeStorage, rate_limiter: RateLimiter
) -> AsyncIterator[AsyncClient]:
    app.dependency_overrides[get_storage] = lambda: storage
    app.dependency_overrides[get_rate_limiter] = lambda: rate_limiter
    yield database_client
