"""The private CV bucket in Supabase Storage (architecture.md section 6, D-32).

Plain HTTP calls to the Storage API with the backend's privileged key; no SDK. The
bucket is private and has no policies, so only this key can reach it. File paths are
generated here; nothing from the request is ever part of them (S3-B7, S3-E10).
"""

from collections.abc import Sequence
from functools import lru_cache
from typing import Protocol
from uuid import UUID, uuid4

import httpx

from app.core.config import get_settings

PDF_CONTENT_TYPE = "application/pdf"


class StorageError(Exception):
    """The storage service could not be reached or refused the request. The message is
    a category only: no URL, key, or provider text."""


class CvStorage(Protocol):
    async def upload(self, path: str, content: bytes) -> None: ...

    async def delete(self, paths: Sequence[str]) -> None: ...


def new_cv_path(folder: UUID) -> str:
    """`<folder>/<random uuid>.pdf`; the folder is the role id (section 6)."""
    return f"{folder}/{uuid4()}.pdf"


class SupabaseStorage:
    def __init__(
        self, base_url: str, service_key: str, bucket: str, timeout_seconds: float
    ) -> None:
        self.objects_url = f"{base_url}/storage/v1/object"
        self.bucket = bucket
        self.timeout_seconds = timeout_seconds
        self.headers = {"apikey": service_key, "Authorization": f"Bearer {service_key}"}

    async def upload(self, path: str, content: bytes) -> None:
        # x-upsert false: a generated path is new, so an existing file is never replaced.
        headers = self.headers | {"Content-Type": PDF_CONTENT_TYPE, "x-upsert": "false"}
        await self.send(
            "POST", f"{self.objects_url}/{self.bucket}/{path}", headers, content=content
        )

    async def delete(self, paths: Sequence[str]) -> None:
        """Remove the files; a file that is already gone counts as removed."""
        if not paths:
            return
        await self.send(
            "DELETE",
            f"{self.objects_url}/{self.bucket}",
            self.headers,
            json={"prefixes": list(paths)},
        )

    async def send(
        self, method: str, url: str, headers: dict[str, str], **body: object
    ) -> None:
        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                response = await client.request(method, url, headers=headers, **body)
        except httpx.HTTPError:
            raise StorageError("unreachable") from None
        if response.is_error:
            raise StorageError(f"status {response.status_code}")


@lru_cache
def get_storage() -> CvStorage:
    settings = get_settings()
    return SupabaseStorage(
        base_url=settings.supabase_url,
        service_key=settings.supabase_service_role_key,
        bucket=settings.supabase_storage_bucket,
        timeout_seconds=settings.storage_timeout_seconds,
    )
