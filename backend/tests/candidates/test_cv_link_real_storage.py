"""Signed CV links against the real private bucket of the development project
(S4-B5, S4-B23, S4-AC6, S4-AC7, S4-E4, S3-AC16, D-53).

Checks what the browser needs to show the PDF in an embedded viewer: the view link
answers with the PDF inline and nothing that forbids framing; the download link
answers with an attachment. Links and keys are never printed; only header values and
status codes appear in a failure. Files are written under a test folder and removed
at the end.
"""

import asyncio
from collections.abc import AsyncIterator
from urllib.parse import quote
from uuid import uuid4

import httpx
import pytest
from conftest import RealStorageAccess
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.config import get_settings
from app.integrations.storage import (
    PDF_CONTENT_TYPE,
    StorageFileMissingError,
    SupabaseStorage,
    get_storage,
)
from app.main import app
from tests import pdfs
from tests.applications.application_requests import (
    create_open_role,
    stored_candidates,
    submit,
)
from tests.roles.role_requests import Headers

pytestmark = [pytest.mark.anyio, pytest.mark.slow]

LINK_SECONDS = 60
SHORT_LINK_SECONDS = 1
# Waits past the short link's expiry, with a margin for clock differences.
WAIT_PAST_EXPIRY_SECONDS = 4
DOWNLOAD_NAME = "CV - Jane Doe.pdf"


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


@pytest.fixture
async def stored_path(real_storage: SupabaseStorage) -> AsyncIterator[str]:
    path = f"test-{uuid4()}/{uuid4()}.pdf"
    await real_storage.upload(path, pdfs.english_pdf())
    yield path
    await real_storage.delete([path])


async def fetch(url: str) -> httpx.Response:
    async with httpx.AsyncClient(timeout=LINK_SECONDS) as client:
        return await client.get(url)


async def test_view_link_can_be_shown_in_a_frame(
    real_storage: SupabaseStorage, stored_path: str
) -> None:
    url = await real_storage.create_signed_url(stored_path, LINK_SECONDS, None)
    response = await fetch(url)

    assert response.status_code == 200, response.status_code
    assert response.content.startswith(b"%PDF-")
    content_type = response.headers.get("content-type", "")
    assert content_type.startswith(PDF_CONTENT_TYPE), content_type
    assert "x-frame-options" not in response.headers, response.headers.get(
        "x-frame-options"
    )
    policy = response.headers.get("content-security-policy", "")
    assert "frame-ancestors" not in policy, policy
    disposition = response.headers.get("content-disposition", "")
    assert not disposition.lower().startswith("attachment"), disposition


async def test_download_link_sends_an_attachment_with_the_name(
    real_storage: SupabaseStorage, stored_path: str
) -> None:
    url = await real_storage.create_signed_url(stored_path, LINK_SECONDS, DOWNLOAD_NAME)
    response = await fetch(url)

    assert response.status_code == 200, response.status_code
    disposition = response.headers.get("content-disposition", "")
    assert disposition.lower().startswith("attachment"), disposition
    # The name may come back plain or percent-encoded (RFC 5987).
    assert DOWNLOAD_NAME in disposition or quote(DOWNLOAD_NAME) in disposition, (
        disposition
    )


async def test_link_stops_working_after_it_expires(
    real_storage: SupabaseStorage, stored_path: str
) -> None:
    url = await real_storage.create_signed_url(stored_path, SHORT_LINK_SECONDS, None)
    await asyncio.sleep(WAIT_PAST_EXPIRY_SECONDS)
    response = await fetch(url)
    assert response.status_code >= 400, response.status_code


async def test_link_for_a_missing_file_is_refused(
    real_storage: SupabaseStorage,
) -> None:
    with pytest.raises(StorageFileMissingError):
        await real_storage.create_signed_url(
            f"test-{uuid4()}/{uuid4()}.pdf", LINK_SECONDS, None
        )


@pytest.fixture
async def real_client(
    database_client: AsyncClient, real_storage: SupabaseStorage
) -> AsyncIterator[AsyncClient]:
    app.dependency_overrides[get_storage] = lambda: real_storage
    yield database_client


async def test_owner_gets_the_original_pdf_and_nobody_else_gets_a_link(
    real_client: AsyncClient,
    real_storage: SupabaseStorage,
    auth_headers: Headers,
    other_auth_headers: Headers,
    database_engine: AsyncEngine,
) -> None:
    """S4-AC6, S3-AC16: through the app, against the real bucket."""
    role = await create_open_role(real_client, auth_headers)
    original = pdfs.english_pdf()
    try:
        applied = await submit(real_client, role["public_token"], cv=original)
        assert applied.status_code == 202, applied.status_code
        [candidate] = await stored_candidates(database_engine, role["id"])
        url = f"/roles/{role['id']}/candidates/{candidate.id}/cv-link"

        for purpose in ("view", "download"):
            link = await real_client.post(
                url, json={"purpose": purpose}, headers=auth_headers
            )
            assert link.status_code == 200, link.status_code
            response = await fetch(link.json()["url"])
            assert response.status_code == 200, response.status_code
            assert response.content == original

        refused = await real_client.post(
            url, json={"purpose": "view"}, headers=other_auth_headers
        )
        assert refused.status_code == 404
        assert "url" not in refused.text
    finally:
        await real_client.delete(f"/roles/{role['id']}", headers=auth_headers)
