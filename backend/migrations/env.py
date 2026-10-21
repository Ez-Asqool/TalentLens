"""Alembic environment: runs migrations over the app's async connection settings."""

import asyncio
from logging.config import fileConfig

from alembic import context
from sqlalchemy.engine import Connection
from sqlalchemy.pool import NullPool

from app.applications import models as applications_models  # noqa: F401
from app.core import file_cleanup  # noqa: F401  (registers the file_cleanup table)
from app.core.config import get_settings
from app.core.db import Base, create_database_engine
from app.evaluations import models as evaluations_models  # noqa: F401
from app.roles import models as roles_models  # noqa: F401  (registers the tables)

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=target_metadata)
    with context.begin_transaction():
        context.run_migrations()


async def run_migrations_online() -> None:
    engine = create_database_engine(get_settings().database_url, poolclass=NullPool)
    async with engine.connect() as connection:
        await connection.run_sync(run_migrations)
    await engine.dispose()


if context.is_offline_mode():
    raise RuntimeError("Offline (SQL script) migrations are not used in this project.")
asyncio.run(run_migrations_online())
