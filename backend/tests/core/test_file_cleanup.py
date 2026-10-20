"""The file_cleanup list and the cleaner (architecture.md section 6), against the
development database (D-48).

Each test writes rows only under its own random folder and deletes them at the end.
The cleaner run itself (`clean_once`) works on every due row of the table, so it is
not run against the database here: rows that are not this test's must never be
touched. Its two steps are tested on this test's rows, and the loop with a stand-in.
"""

import asyncio
from collections.abc import AsyncIterator
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from app.core import file_cleanup
from app.core.file_cleanup import FileCleanup
from tests.fake_storage import FakeStorage

pytestmark = pytest.mark.anyio


@pytest.fixture
def folder() -> str:
    return str(uuid4())


@pytest.fixture
async def session(
    database_engine: AsyncEngine, folder: str
) -> AsyncIterator[AsyncSession]:
    sessions = async_sessionmaker(database_engine, expire_on_commit=False)
    async with sessions() as test_session:
        yield test_session
    async with database_engine.begin() as connection:
        await connection.execute(
            delete(FileCleanup).where(FileCleanup.path.startswith(f"{folder}/"))
        )


async def rows_in(session: AsyncSession, folder: str) -> list[str]:
    async with session.begin():
        statement = select(FileCleanup.path).where(
            FileCleanup.path.startswith(f"{folder}/")
        )
        return sorted((await session.execute(statement)).scalars())


async def test_only_rows_past_their_time_are_due(
    session: AsyncSession, folder: str
) -> None:
    now = datetime.now(UTC)
    due, waiting = f"{folder}/due.pdf", f"{folder}/waiting.pdf"
    async with session.begin():
        file_cleanup.add_pending_upload(session, due, now - timedelta(minutes=1))
        file_cleanup.add_pending_upload(session, waiting, now + timedelta(minutes=10))

    async with session.begin():
        paths = await file_cleanup.due_paths(session)

    assert due in paths
    assert waiting not in paths


async def test_removed_files_lose_their_rows(
    session: AsyncSession, folder: str
) -> None:
    path = f"{folder}/file.pdf"
    storage = FakeStorage()
    storage.files[path] = b"%PDF-"
    async with session.begin():
        file_cleanup.add_pending_upload(session, path, datetime.now(UTC))

    removed = await file_cleanup.remove_files_now(session, storage, [path])

    assert removed
    assert storage.files == {}
    assert await rows_in(session, folder) == []


async def test_a_storage_failure_keeps_the_rows_for_the_next_run(
    session: AsyncSession, folder: str
) -> None:
    path = f"{folder}/file.pdf"
    storage = FakeStorage()
    storage.delete_fails = True
    async with session.begin():
        file_cleanup.add_pending_upload(session, path, datetime.now(UTC))

    removed = await file_cleanup.remove_files_now(session, storage, [path])

    assert not removed
    assert await rows_in(session, folder) == [path]


async def test_the_cleaner_runs_at_start_and_survives_a_failed_run(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    runs: list[int] = []

    async def stand_in_run(*_: object) -> None:
        runs.append(len(runs))
        if len(runs) == 1:
            raise RuntimeError("database asleep")

    monkeypatch.setattr(file_cleanup, "clean_once", stand_in_run)
    monkeypatch.setattr(file_cleanup, "SECONDS_PER_MINUTE", 0)

    cleaner = asyncio.create_task(
        file_cleanup.run_cleaner(None, FakeStorage(), interval_minutes=1)  # type: ignore[arg-type]
    )
    while len(runs) < 3:
        await asyncio.sleep(0)
    cleaner.cancel()

    assert runs == [0, 1, 2]
