"""The `file_cleanup` list and the cleaner (architecture.md sections 5 and 6, D-32).

A row names a storage file that may be removed once `delete_after` has passed:
- a new upload, until its candidate is stored (`delete_after` a little ahead, so the
  cleaner never removes a file whose application is still being saved);
- the CV files of deleted candidates and roles (`delete_after` now), copied in the
  same transaction as the delete.

After a commit the files are removed at once; whatever is left is retried by the
cleaner at start-up and then every FILE_CLEANUP_INTERVAL_MINUTES. Shared by roles,
candidates, and applications; this is the only module that writes the table.
"""

import asyncio
import logging
from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, Text, delete, func, select, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from app.integrations.storage import CvStorage, StorageError

logger = logging.getLogger(__name__)

SECONDS_PER_MINUTE = 60


class FileCleanup(Base):
    __tablename__ = "file_cleanup"

    path: Mapped[str] = mapped_column(Text, primary_key=True)
    delete_after: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


def add_pending_upload(
    session: AsyncSession, path: str, delete_after: datetime
) -> None:
    session.add(FileCleanup(path=path, delete_after=delete_after))


async def forget(session: AsyncSession, paths: Sequence[str]) -> None:
    """The files are stored for good, or already removed: drop their rows."""
    await session.execute(delete(FileCleanup).where(FileCleanup.path.in_(paths)))


# Explicit SQL (architecture.md section 10): copies the paths of a role's candidates
# before the cascade removes the rows that hold them (section 6, step 1).
QUEUE_ROLE_FILES = text(
    """
    INSERT INTO file_cleanup (path, delete_after)
    SELECT cv_path, now() FROM candidates WHERE role_id = :role_id
    ON CONFLICT (path) DO UPDATE SET delete_after = now()
    RETURNING path
    """
)


async def queue_role_files(session: AsyncSession, role_id: UUID) -> list[str]:
    result = await session.execute(QUEUE_ROLE_FILES, {"role_id": role_id})
    return list(result.scalars())


# The same copy for one candidate, before its row is deleted (S4-B9, S4-E5).
QUEUE_CANDIDATE_FILE = text(
    """
    INSERT INTO file_cleanup (path, delete_after)
    SELECT cv_path, now() FROM candidates WHERE id = :candidate_id
    ON CONFLICT (path) DO UPDATE SET delete_after = now()
    RETURNING path
    """
)


async def queue_candidate_file(session: AsyncSession, candidate_id: UUID) -> list[str]:
    result = await session.execute(QUEUE_CANDIDATE_FILE, {"candidate_id": candidate_id})
    return list(result.scalars())


async def remove_files_now(
    session: AsyncSession, storage: CvStorage, paths: Sequence[str]
) -> bool:
    """Remove the files and their rows, after the commit that queued them (section 6,
    step 2). On a storage failure the rows stay for the cleaner. True if removed."""
    if not paths:
        return True
    try:
        await storage.delete(paths)
    except StorageError as error:
        logger.warning("file_cleanup: delete failed (%s), left for the cleaner", error)
        return False
    async with session.begin():
        await forget(session, paths)
    return True


async def due_paths(session: AsyncSession) -> list[str]:
    statement = select(FileCleanup.path).where(FileCleanup.delete_after <= func.now())
    return list((await session.execute(statement)).scalars())


async def clean_once(
    session_factory: async_sessionmaker[AsyncSession], storage: CvStorage
) -> None:
    async with session_factory() as session:
        async with session.begin():
            paths = await due_paths(session)
        await remove_files_now(session, storage, paths)


async def run_cleaner(
    session_factory: async_sessionmaker[AsyncSession],
    storage: CvStorage,
    interval_minutes: int,
) -> None:
    """At start-up, then every interval_minutes, until the app stops (section 6)."""
    while True:
        try:
            await clean_once(session_factory, storage)
        except Exception as error:  # noqa: BLE001  (the loop must outlive any failure)
            # A category only (NFR-27); the next run tries again.
            logger.warning("file_cleanup: run failed (%s)", type(error).__name__)
        await asyncio.sleep(interval_minutes * SECONDS_PER_MINUTE)
