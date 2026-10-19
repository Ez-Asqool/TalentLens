from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.auth import CurrentUser, get_current_user
from app.core.config import get_settings
from app.core.errors import register_error_handlers
from app.roles.router import router as roles_router

# Read once at start-up: a missing or invalid setting stops the app here.
settings = get_settings()

app = FastAPI(title="TalentLens API")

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
