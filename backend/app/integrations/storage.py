"""The private CV bucket in Supabase Storage (architecture.md section 6, D-32).

Plain HTTP calls to the Storage API with the backend's privileged key; no SDK. The
bucket is private and has no policies, so only this key can reach it. File paths are
generated here; nothing from the request is ever part of them (S3-B7, S3-E10).
"""

from collections.abc import Sequence
from functools import lru_cache
from typing import Protocol
from urllib.parse import quote
from uuid import UUID, uuid4

import httpx

from app.core.config import get_settings

PDF_CONTENT_TYPE = "application/pdf"
# The Storage API answers a missing object with HTTP 400 and this code in the body.
MISSING_OBJECT_STATUS = "404"


class StorageError(Exception):
    """The storage service could not be reached or refused the request. The message is
    a category only: no URL, key, or provider text."""


class StorageFileMissingError(StorageError):
    """The file is not in the bucket (S4-E4)."""


class CvStorage(Protocol):
    async def upload(self, path: str, content: bytes) -> None: ...

    async def delete(self, paths: Sequence[str]) -> None: ...

    async def create_signed_url(
        self, path: str, expires_in_seconds: int, download_name: str | None
    ) -> str: ...


def new_cv_path(folder: UUID) -> str:
    """`<folder>/<random uuid>.pdf`; the folder is the role id (section 6)."""
    return f"{folder}/{uuid4()}.pdf"


class SupabaseStorage:
    def __init__(
        self, base_url: str, service_key: str, bucket: str, timeout_seconds: float
    ) -> None:
        self.storage_url = f"{base_url}/storage/v1"
        self.objects_url = f"{self.storage_url}/object"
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

    async def create_signed_url(
        self, path: str, expires_in_seconds: int, download_name: str | None
    ) -> str:
        """A link to one file that expires (S4-B5, D-27). Without a download name the
        file opens in the browser; with one, it is sent as an attachment of that name."""
        response = await self.send(
            "POST",
            f"{self.objects_url}/sign/{self.bucket}/{path}",
            self.headers,
            json={"expiresIn": expires_in_seconds},
        )
        signed_path = response.json()["signedURL"]
        if download_name is not None:
            signed_path += f"&download={quote(download_name)}"
        return f"{self.storage_url}{signed_path}"

    async def send(
        self, method: str, url: str, headers: dict[str, str], **body: object
    ) -> httpx.Response:
        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                response = await client.request(method, url, headers=headers, **body)
        except httpx.HTTPError:
            raise StorageError("unreachable") from None
        if is_missing_object(response):
            raise StorageFileMissingError("missing")
        if response.is_error:
            raise StorageError(f"status {response.status_code}")
        return response


def is_missing_object(response: httpx.Response) -> bool:
    if response.status_code == httpx.codes.NOT_FOUND:
        return True
    if response.status_code != httpx.codes.BAD_REQUEST:
        return False
    try:
        return str(response.json().get("statusCode")) == MISSING_OBJECT_STATUS
    except ValueError:
        return False


@lru_cache
def get_storage() -> CvStorage:
    settings = get_settings()
    return SupabaseStorage(
        base_url=settings.supabase_url,
        service_key=settings.supabase_service_role_key,
        bucket=settings.supabase_storage_bucket,
        timeout_seconds=settings.storage_timeout_seconds,
    )
