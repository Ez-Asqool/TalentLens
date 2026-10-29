"""The endpoint of Spec 7. Thin: parse the request, call the service, return a schema.
A GET: comparing never changes data (S7-B9)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.compare import service
from app.compare.schemas import ComparisonResponse
from app.core.auth import CurrentUser, get_current_user
from app.core.db import get_session
from app.core.path_params import parse_id, parse_version_number

router = APIRouter(prefix="/roles/{role_id}", tags=["compare"])

UserDependency = Annotated[CurrentUser, Depends(get_current_user)]
SessionDependency = Annotated[AsyncSession, Depends(get_session)]


@router.get("/versions/{version_number}/comparison")
async def compare_candidates(
    role_id: str,
    version_number: str,
    user: UserDependency,
    session: SessionDependency,
    # Repeated, in selection order (S7-B6); the count rules are the service's.
    candidate_id: Annotated[list[str] | None, Query()] = None,
) -> ComparisonResponse:
    return await service.compare_candidates(
        session,
        user.user_id,
        parse_id(role_id),
        parse_version_number(version_number),
        candidate_id or [],
    )
