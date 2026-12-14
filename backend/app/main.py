import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, suppress
from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.applications.router import router as applications_router
from app.candidates.router import router as candidates_router
from app.compare.router import router as compare_router
from app.core import file_cleanup
from app.core.auth import CurrentUser, get_current_user
from app.core.config import get_settings
from app.core.db import get_session_factory
from app.core.errors import register_error_handlers
from app.evaluations.router import router as evaluations_router
from app.evaluations.worker import Worker
from app.history.router import router as history_router
from app.integrations.ai.client import get_evaluator
from app.integrations.language import get_language_detector
from app.integrations.storage import get_storage
from app.roles.router import router as roles_router

# Read once at start-up: a missing or invalid setting stops the app here.
settings = get_settings()


def turn_off_access_log() -> None:
    # The access log prints every client's IP address, which may not be logged (D-37,
    # NFR-11). The start command also passes --no-access-log; this holds without it.
    logging.getLogger("uvicorn.access").disabled = True


def configure_app_logging() -> None:
    # Uvicorn configures only its own loggers; without a handler the app's INFO lines
    # (worker outcomes, AI token counts, NFR-27, D-36) would never be printed.
    app_logger = logging.getLogger("app")
    app_logger.setLevel(logging.INFO)
    if not app_logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(levelname)s %(name)s: %(message)s"))
        app_logger.addHandler(handler)


def start_worker() -> Worker:
    """The evaluation worker (architecture.md section 3). Never given a role scope:
    that is for tests only (D-54)."""
    worker = Worker(
        session_factory=get_session_factory(),
        evaluate=get_evaluator().evaluate,
        poll_interval_seconds=settings.worker_poll_interval_seconds,
        max_concurrent=settings.max_concurrent_evaluations,
        lease_seconds=settings.claim_lease_seconds,
    )
    worker.start()
    return worker


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    # Uvicorn sets up its logging before this runs, so the switch stays off.
    turn_off_access_log()
    # Built now, so the first application after a start does not wait (section 7).
    await asyncio.to_thread(get_language_detector)
    # Its own task, independent of WORKER_ENABLED (architecture.md section 6).
    cleaner = asyncio.create_task(
        file_cleanup.run_cleaner(
            get_session_factory(), get_storage(), settings.file_cleanup_interval_minutes
        )
    )
    worker = start_worker() if settings.worker_enabled else None
    yield
    if worker is not None:
        await worker.stop()
    cleaner.cancel()
    with suppress(asyncio.CancelledError):
        await cleaner


turn_off_access_log()
configure_app_logging()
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
app.include_router(evaluations_router)
app.include_router(history_router)
app.include_router(compare_router)


@app.get("/health")
# HEAD too, which many uptime monitors send (D-90). Its own route, left out of the
# OpenAPI schema: one route with both methods gives a duplicate operation id there.
@app.head("/health", include_in_schema=False)
async def health() -> dict[str, str]:
    # Does not touch the database: used for monitoring and the keep-warm ping
    # (architecture.md section 2, D-90).
    return {"status": "ok"}


@app.get("/me")
async def read_current_user(
    current_user: Annotated[CurrentUser, Depends(get_current_user)],
) -> dict[str, str]:
    # The smallest recruiter-side endpoint: proves S1-AC9, S1-AC14, and S1-AC15.
    return {"user_id": str(current_user.user_id)}
