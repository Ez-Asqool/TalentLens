"""A stand-in for the CV bucket, for tests that need no real storage."""

from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass

from app.integrations.storage import StorageError, StorageFileMissingError

FAKE_LINK_BASE = "https://storage.test/sign"


@dataclass(frozen=True)
class SignedLinkRequest:
    path: str
    expires_in_seconds: int
    download_name: str | None


class FakeStorage:
    """Stands in for the bucket. `before_upload` lets a test change the world while a
    file is being uploaded (S3-E2)."""

    def __init__(self) -> None:
        self.files: dict[str, bytes] = {}
        self.upload_fails = False
        self.delete_fails = False
        self.link_fails = False
        self.before_upload: Callable[[], Awaitable[None]] | None = None
        self.link_requests: list[SignedLinkRequest] = []

    async def upload(self, path: str, content: bytes) -> None:
        if self.before_upload is not None:
            await self.before_upload()
        if self.upload_fails:
            raise StorageError("simulated")
        self.files[path] = content

    async def delete(self, paths: Sequence[str]) -> None:
        if self.delete_fails:
            raise StorageError("simulated")
        for path in paths:
            self.files.pop(path, None)

    async def create_signed_url(
        self, path: str, expires_in_seconds: int, download_name: str | None
    ) -> str:
        if self.link_fails:
            raise StorageError("simulated")
        if path not in self.files:
            raise StorageFileMissingError("missing")
        self.link_requests.append(
            SignedLinkRequest(path, expires_in_seconds, download_name)
        )
        return f"{FAKE_LINK_BASE}/{path}"
