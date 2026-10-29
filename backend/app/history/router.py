"""Endpoints of Spec 6. Thin: parse the request, call the service, return a schema.
Every endpoint is a GET: History never changes data (S6-B14)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import CurrentUser, get_current_user
from app.core.db import get_session
from app.core.path_params import parse_id, parse_version_number
from app.history import service
from app.history.schemas import (
    CandidateEvaluationListResponse,
    EvaluationDetailResponse,
    VersionCandidatesQuery,
    VersionCandidatesResponse,
    VersionDetailResponse,
    VersionListResponse,
)

router = APIRouter(prefix="/roles/{role_id}", tags=["history"])

UserDependency = Annotated[CurrentUser, Depends(get_current_user)]
SessionDependency = Annotated[AsyncSession, Depends(get_session)]


@router.get("/versions")
async def list_versions(
    role_id: str, user: UserDependency, session: SessionDependency
) -> VersionListResponse:
    return await service.list_versions(session, user.user_id, parse_id(role_id))


@router.get("/versions/{version_number}")
async def get_version(
    role_id: str, version_number: str, user: UserDependency, session: SessionDependency
) -> VersionDetailResponse:
    return await service.get_version(
        session, user.user_id, parse_id(role_id), parse_version_number(version_number)
    )


@router.get("/versions/{version_number}/candidates")
async def list_version_candidates(
    role_id: str,
    version_number: str,
    query: Annotated[VersionCandidatesQuery, Query()],
    user: UserDependency,
    session: SessionDependency,
) -> VersionCandidatesResponse:
    return await service.list_version_candidates(
        session,
        user.user_id,
        parse_id(role_id),
        parse_version_number(version_number),
        query,
    )


@router.get("/candidates/{candidate_id}/evaluations")
async def list_candidate_evaluations(
    role_id: str, candidate_id: str, user: UserDependency, session: SessionDependency
) -> CandidateEvaluationListResponse:
    return await service.list_candidate_evaluations(
        session, user.user_id, parse_id(role_id), parse_id(candidate_id)
    )


@router.get("/candidates/{candidate_id}/evaluations/{evaluation_id}")
async def get_evaluation(
    role_id: str,
    candidate_id: str,
    evaluation_id: str,
    user: UserDependency,
    session: SessionDependency,
) -> EvaluationDetailResponse:
    return await service.get_evaluation(
        session,
        user.user_id,
        parse_id(role_id),
        parse_id(candidate_id),
        parse_id(evaluation_id),
    )
