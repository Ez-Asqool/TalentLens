"""A stand-in for the CV bucket, for tests that need no real storage."""

from collections.abc import Awaitable, Callable, Sequence

from app.integrations.storage import StorageError


class FakeStorage:
    """Stands in for the bucket. `before_upload` lets a test change the world while a
    file is being uploaded (S3-E2)."""

    def __init__(self) -> None:
        self.files: dict[str, bytes] = {}
        self.upload_fails = False
        self.delete_fails = False
        self.before_upload: Callable[[], Awaitable[None]] | None = None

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
