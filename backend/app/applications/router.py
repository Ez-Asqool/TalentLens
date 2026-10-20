"""Public endpoints of Spec 3. No login: the token of an Authorization header is never
read, so a broken one cannot block an application (S1-B5)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.applications import service
from app.applications.form_reading import read_application_form
from app.applications.rate_limit import RateLimiter, client_address, get_rate_limiter
from app.applications.schemas import ApplicationReceivedResponse, PublicRoleResponse
from app.core.config import get_settings
from app.core.db import get_session
from app.integrations.storage import CvStorage, get_storage

router = APIRouter(prefix="/public/roles", tags=["applications"])

SessionDependency = Annotated[AsyncSession, Depends(get_session)]


@router.get("/{token}")
async def get_public_role(token: str, session: SessionDependency) -> PublicRoleResponse:
    return await service.get_public_role(session, token)


@router.post("/{token}/applications", status_code=status.HTTP_202_ACCEPTED)
async def submit_application(
    token: str,
    request: Request,
    session: SessionDependency,
    storage: Annotated[CvStorage, Depends(get_storage)],
    limiter: Annotated[RateLimiter, Depends(get_rate_limiter)],
) -> ApplicationReceivedResponse:
    settings = get_settings()
    # The limit is checked before any of the body is read (S3-B1).
    service.check_rate_limit(
        limiter, client_address(request, settings.forwarded_proxy_hops)
    )
    form = await read_application_form(request, settings.application_fields_max_bytes)
    await service.submit_application(session, storage, token, form)
    return ApplicationReceivedResponse()
