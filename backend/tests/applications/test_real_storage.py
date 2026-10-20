"""One application end to end against the real private bucket of the development
project (architecture.md section 6, S3-B7, S3-AC16, S2-AC18).

Uses the storage values that tests/conftest.py read from backend/.env through the
settings loader; they are never printed. Files are written only under this test's
role folder, and removed at the end whatever happens.
"""

from collections.abc import AsyncIterator

import httpx
import pytest
from conftest import RealStorageAccess
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.config import get_settings
from app.integrations.storage import SupabaseStorage, get_storage
from app.main import app
from tests.applications.application_requests import (
    cleanup_rows,
    create_open_role,
    stored_candidates,
    submit,
)
from tests.roles.role_requests import Headers

pytestmark = pytest.mark.anyio

LIST_LIMIT = 100


@pytest.fixture
def real_storage(real_storage_access: RealStorageAccess | None) -> SupabaseStorage:
    assert real_storage_access is not None, (
        "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are needed in backend/.env"
    )
    settings = get_settings()
    return SupabaseStorage(
        base_url=real_storage_access.base_url,
        service_key=real_storage_access.service_key,
        bucket=settings.supabase_storage_bucket,
        timeout_seconds=settings.storage_timeout_seconds,
    )


async def files_in_folder(storage: SupabaseStorage, folder: str) -> list[str]:
    async with httpx.AsyncClient(timeout=storage.timeout_seconds) as client:
        response = await client.post(
            f"{storage.objects_url}/list/{storage.bucket}",
            headers=storage.headers,
            json={"prefix": folder, "limit": LIST_LIMIT, "offset": 0},
        )
    response.raise_for_status()
    return [f"{folder}/{item['name']}" for item in response.json()]


@pytest.fixture
async def real_client(
    database_client: AsyncClient, real_storage: SupabaseStorage
) -> AsyncIterator[AsyncClient]:
    app.dependency_overrides[get_storage] = lambda: real_storage
    yield database_client


async def test_cv_is_stored_privately_and_removed_with_its_role(
    real_client: AsyncClient,
    real_storage: SupabaseStorage,
    auth_headers: Headers,
    database_engine: AsyncEngine,
) -> None:
    role = await create_open_role(real_client, auth_headers)
    folder = role["id"]
    try:
        response = await submit(real_client, role["public_token"])
        assert response.status_code == 202, response.text

        [candidate] = await stored_candidates(database_engine, role["id"])
        assert await files_in_folder(real_storage, folder) == [candidate.cv_path]
        # The bucket is private: no public address and no anonymous read (S3-AC16).
        async with httpx.AsyncClient(timeout=real_storage.timeout_seconds) as client:
            public = await client.get(
                f"{real_storage.objects_url}/public/{real_storage.bucket}/{candidate.cv_path}"
            )
            anonymous = await client.get(
                f"{real_storage.objects_url}/{real_storage.bucket}/{candidate.cv_path}"
            )
        assert public.status_code >= 400
        assert anonymous.status_code >= 400

        deleted = await real_client.delete(f"/roles/{role['id']}", headers=auth_headers)
        assert deleted.json() == {"deleted_candidates": 1}
        assert await files_in_folder(real_storage, folder) == []
        assert await cleanup_rows(database_engine, role["id"]) == 0
        # A file that is already gone counts as removed.
        await real_storage.delete([candidate.cv_path])
    finally:
        await real_storage.delete(await files_in_folder(real_storage, folder))
