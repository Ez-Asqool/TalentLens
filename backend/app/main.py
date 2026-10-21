import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, suppress
from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.applications.router import router as applications_router
from app.candidates.router import router as candidates_router
from app.core import file_cleanup
from app.core.auth import CurrentUser, get_current_user
from app.core.config import get_settings
from app.core.db import get_session_factory
from app.core.errors import register_error_handlers
from app.integrations.language import get_language_detector
from app.integrations.storage import get_storage
from app.roles.router import router as roles_router

# Read once at start-up: a missing or invalid setting stops the app here.
settings = get_settings()


def turn_off_access_log() -> None:
    # The access log prints every client's IP address, which may not be logged (D-37,
    # NFR-11). The start command also passes --no-access-log; this holds without it.
    logging.getLogger("uvicorn.access").disabled = True


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    # Uvicorn sets up its logging before this runs, so the switch stays off.
    turn_off_access_log()
    # Built now, so the first application after a start does not wait (section 7).
    await asyncio.to_thread(get_language_detector)
    cleaner = asyncio.create_task(
        file_cleanup.run_cleaner(
            get_session_factory(), get_storage(), settings.file_cleanup_interval_minutes
        )
    )
    yield
    cleaner.cancel()
    with suppress(asyncio.CancelledError):
        await cleaner


turn_off_access_log()
app = FastAPI(title="TalentLens API", lifespan=lifespan)

# Only the frontend's own origin (NFR-18). No cookies: the token travels in the
# Authorization header. Methods are added as the specs need them.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
register_error_handlers(app)
app.include_router(roles_router)
app.include_router(applications_router)
app.include_router(candidates_router)


@app.get("/health")
async def health() -> dict[str, str]:
    # Does not touch the database: used for monitoring and the keep-warm ping
    # (architecture.md section 2).
    return {"status": "ok"}


@app.get("/me")
async def read_current_user(
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
) -> dict[str, str]:
    # The smallest recruiter-side endpoint: proves S1-AC9, S1-AC14, and S1-AC15.
    return {"user_id": str(current_user.user_id)}
