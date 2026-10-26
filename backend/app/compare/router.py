"""The endpoint of Spec 7. Thin: parse the request, call the service, return a schema.
A GET: comparing never changes data (S7-B9)."""

import re
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.compare import service
from app.compare.schemas import ComparisonResponse
from app.core.auth import CurrentUser, get_current_user
from app.core.db import get_session
from app.core.errors import NotFoundError

router = APIRouter(prefix="/roles/{role_id}", tags=["compare"])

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
    missing version, as in History (S6-E9)."""
    # The length is checked before converting: Python refuses very long numbers.
    if (
        not VERSION_NUMBER.fullmatch(value)
        or len(value) > len(str(LARGEST_VERSION_NUMBER))
        or not FIRST_VERSION <= int(value) <= LARGEST_VERSION_NUMBER
    ):
        raise NotFoundError()
    return int(value)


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
