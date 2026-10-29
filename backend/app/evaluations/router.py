"""Endpoints of Spec 5. Thin: parse the request, call the service, return a schema."""

from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import CurrentUser, get_current_user
from app.core.db import get_session
from app.core.path_params import parse_id
from app.evaluations import service

router = APIRouter(prefix="/roles/{role_id}/candidates", tags=["evaluations"])

UserDependency = Annotated[CurrentUser, Depends(get_current_user)]
SessionDependency = Annotated[AsyncSession, Depends(get_session)]


@router.post("/{candidate_id}/re-evaluate", status_code=status.HTTP_202_ACCEPTED)
async def re_evaluate(
    role_id: str, candidate_id: str, user: UserDependency, session: SessionDependency
) -> Response:
    """Accepted: the worker evaluates the candidate in the background (S5-B11)."""
    await service.re_evaluate(
        session, user.user_id, parse_id(role_id), parse_id(candidate_id)
    )
    return Response(status_code=status.HTTP_202_ACCEPTED)
