"""Endpoints of Spec 4. Thin: parse the request, call the service, return a schema."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.candidates import service
from app.candidates.schemas import (
    CandidateDetailResponse,
    CandidateListQuery,
    CandidateListResponse,
    CvLinkRequest,
    CvLinkResponse,
)
from app.core.auth import CurrentUser, get_current_user
from app.core.db import get_session
from app.core.errors import NotFoundError
from app.integrations.storage import CvStorage, get_storage

router = APIRouter(prefix="/roles/{role_id}/candidates", tags=["candidates"])

UserDependency = Annotated[CurrentUser, Depends(get_current_user)]
SessionDependency = Annotated[AsyncSession, Depends(get_session)]
StorageDependency = Annotated[CvStorage, Depends(get_storage)]


def parse_id(value: str) -> UUID:
    # A malformed id is answered like a missing resource (S1-E8).
    try:
        return UUID(value)
    except ValueError:
        raise NotFoundError() from None


@router.get("")
async def list_candidates(
    role_id: str,
    query: Annotated[CandidateListQuery, Query()],
    user: UserDependency,
    session: SessionDependency,
) -> CandidateListResponse:
    return await service.list_candidates(
        session, user.user_id, parse_id(role_id), query
    )


@router.get("/{candidate_id}")
async def get_candidate(
    role_id: str, candidate_id: str, user: UserDependency, session: SessionDependency
) -> CandidateDetailResponse:
    return await service.get_candidate(
        session, user.user_id, parse_id(role_id), parse_id(candidate_id)
    )


@router.post("/{candidate_id}/cv-link")
async def create_cv_link(
    role_id: str,
    candidate_id: str,
    link_request: CvLinkRequest,
    user: UserDependency,
    session: SessionDependency,
    storage: StorageDependency,
) -> CvLinkResponse:
    return await service.create_cv_link(
        session,
        storage,
        user.user_id,
        parse_id(role_id),
        parse_id(candidate_id),
        link_request.purpose,
    )


@router.delete("/{candidate_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_candidate(
    role_id: str,
    candidate_id: str,
    user: UserDependency,
    session: SessionDependency,
    storage: StorageDependency,
) -> Response:
    await service.delete_candidate(
        session, storage, user.user_id, parse_id(role_id), parse_id(candidate_id)
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
