"""Endpoints of Spec 6. Thin: parse the request, call the service, return a schema.
Every endpoint is a GET: History never changes data (S6-B14)."""

import re
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import CurrentUser, get_current_user
from app.core.db import get_session
from app.core.errors import NotFoundError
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

# ASCII digits only: Python's \d also matches digits of other scripts.
VERSION_NUMBER = re.compile(r"[0-9]+")
FIRST_VERSION = 1
# The largest value of a Postgres `integer` column; a larger number names no version.
LARGEST_VERSION_NUMBER = 2**31 - 1


def parse_id(value: str) -> UUID:
    # A malformed id is answered like a missing resource (S1-E8).
    try:
        return UUID(value)
    except ValueError:
        raise NotFoundError() from None


def parse_version_number(value: str) -> int:
    """A version number that is not a whole number of at least 1 is answered like a
    missing version (S6-E9)."""
    # The length is checked before converting: Python refuses very long numbers.
    if (
        not VERSION_NUMBER.fullmatch(value)
        or len(value) > len(str(LARGEST_VERSION_NUMBER))
        or not FIRST_VERSION <= int(value) <= LARGEST_VERSION_NUMBER
    ):
        raise NotFoundError()
    return int(value)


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
