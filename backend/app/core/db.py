"""Database connection and sessions (D-39, architecture.md sections 5 and 10).

The backend connects through the Supabase pooler in transaction mode, which cannot
keep prepared statements between transactions, so asyncpg's statement caches are off
and every prepared statement gets a unique name.
"""

from collections.abc import AsyncIterator
from functools import lru_cache
from typing import Any
from uuid import uuid4

from sqlalchemy.exc import ArgumentError
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.core.config import SettingsError, get_settings

ASYNCPG_SCHEME = "postgresql+asyncpg://"
PLAIN_SCHEMES = ("postgresql://", "postgres://")

POOLER_CONNECT_ARGS: dict[str, Any] = {
    "statement_cache_size": 0,
    "prepared_statement_cache_size": 0,
    "prepared_statement_name_func": lambda: f"__asyncpg_{uuid4()}__",
}


class Base(DeclarativeBase):
    """Base class of every table model."""


def asyncpg_url(database_url: str) -> str:
    """Accept the plain connection string Supabase shows and select the asyncpg driver."""
    for scheme in PLAIN_SCHEMES:
        if database_url.startswith(scheme):
            return ASYNCPG_SCHEME + database_url.removeprefix(scheme)
    return database_url


def create_database_engine(database_url: str, **engine_options: Any) -> AsyncEngine:
    try:
        return create_async_engine(
            asyncpg_url(database_url),
            connect_args=POOLER_CONNECT_ARGS,
            # Error messages would otherwise quote the values of a statement (a
            # candidate's email or CV text) into a logged traceback (NFR-15).
            hide_parameters=True,
            **engine_options,
        )
    except ArgumentError:
        # SQLAlchemy's message repeats the URL, password included, so it is dropped.
        raise SettingsError("DATABASE_URL is not a valid database URL") from None


@lru_cache
def get_engine() -> AsyncEngine:
    settings = get_settings()
    return create_database_engine(
        settings.database_url,
        pool_size=settings.db_pool_size,
        max_overflow=0,
        # A pooled connection can be closed by the pooler while the host sleeps.
        pool_pre_ping=True,
    )


@lru_cache
def get_session_factory() -> async_sessionmaker[AsyncSession]:
    # expire_on_commit off: objects stay readable after the service commits.
    return async_sessionmaker(get_engine(), expire_on_commit=False)


async def get_session() -> AsyncIterator[AsyncSession]:
    """One session per request. The service opens and commits the transaction."""
    async with get_session_factory()() as session:
        yield session
