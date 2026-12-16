"""Building public application requests, and reading what they stored."""

import random
from typing import Any
from uuid import UUID

from httpx import AsyncClient, Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncEngine

from app.applications.models import Candidate
from app.core.file_cleanup import FileCleanup
from tests import pdfs
from tests.roles.role_requests import Headers, create_role

RECEIVED = {"status": "received"}
CLOSED = {
    "error": {
        "code": "role_closed",
        "message": "This role is not accepting applications.",
    }
}
DEFAULT_FILE_NAME = "cv.pdf"


async def create_open_role(
    client: AsyncClient, headers: Headers, **overrides: Any
) -> dict[str, Any]:
    role = await create_role(client, headers, **overrides)
    response = await client.put(
        f"/roles/{role['id']}/accepting-applications",
        json={"accepting_applications": True},
        headers=headers,
    )
    assert response.status_code == 200, response.text
    return response.json()


async def submit(
    client: AsyncClient,
    token: str,
    *,
    name: str | None = "Jane Doe",
    email: str | None = "jane@example.com",
    consent: str | None = "true",
    honeypot: str = "",
    cv: bytes | None = None,
    file_name: str = DEFAULT_FILE_NAME,
    extra_files: int = 0,
    extra_fields: dict[str, str] | None = None,
    headers: Headers | None = None,
) -> Response:
    """A multipart form like the page sends: text fields first, then the file. Without
    `cv`, a valid English PDF is sent; pass b"" with file_name "" for no file.
    `extra_fields` adds text fields the page does not send. Each
    request comes from a new random address unless `headers` sets one, so only the
    rate limit test meets the limit."""
    # The honeypot name is written out, not imported, so a change of the backend
    # constant fails these tests and is not missed in the frontend (D-91).
    fields = {"name": name, "email": email, "consent": consent, "tl_ref_7": honeypot}
    data = {key: value for key, value in fields.items() if value is not None}
    data.update(extra_fields or {})
    content = pdfs.english_pdf() if cv is None else cv
    files = [("cv", (file_name, content, "application/pdf"))]
    files += [
        ("cv", (f"extra-{index}.pdf", content, "application/pdf"))
        for index in range(extra_files)
    ]
    return await client.post(
        f"/public/roles/{token}/applications",
        data=data,
        files=files,
        headers={"X-Forwarded-For": random_address(), **(headers or {})},
    )


def random_address() -> str:
    # From 198.18.0.0/15, the range reserved for benchmarking: never a real visitor.
    return f"198.18.{random.randrange(256)}.{random.randrange(256)}"


async def stored_candidates(engine: AsyncEngine, role_id: str) -> list[Any]:
    """The candidate rows of a role, as plain rows (column names as attributes)."""
    async with engine.connect() as connection:
        rows = await connection.execute(
            select(Candidate).where(Candidate.role_id == UUID(role_id))
        )
        return list(rows.all())


async def cleanup_rows(engine: AsyncEngine, role_id: str) -> int:
    async with engine.connect() as connection:
        statement = select(func.count()).where(
            FileCleanup.path.startswith(f"{role_id}/")
        )
        return (await connection.execute(statement)).scalar_one()
