"""Database fixtures for the roles tests (D-48).

The tests run against the development Supabase project. Each test works under new
random user ids that belong to no real account, and deletes only the roles of those
ids when it ends; the cascade removes their versions. No table is ever reset.
"""

from collections.abc import AsyncIterator, Callable
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from app.core.config import get_settings
from app.core.db import create_database_engine, get_session
from app.main import app
from app.roles.models import Role
from tests.roles.role_requests import Headers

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
    test_user_ids = [UUID(user_id), UUID(other_user_id)]
    async with database_engine.begin() as connection:
        await connection.execute(delete(Role).where(Role.user_id.in_(test_user_ids)))


@pytest.fixture
def auth_headers(make_token: Callable[..., str]) -> Headers:
    return {"Authorization": f"Bearer {make_token()}"}


@pytest.fixture
def other_auth_headers(make_token: Callable[..., str], other_user_id: str) -> Headers:
    return {"Authorization": f"Bearer {make_token(sub=other_user_id)}"}
