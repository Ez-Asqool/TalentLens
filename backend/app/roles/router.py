"""Endpoints of Spec 2. Thin: parse the request, call the service, return a schema."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import CurrentUser, get_current_user
from app.core.db import get_session
from app.core.errors import NotFoundError
from app.integrations.storage import CvStorage, get_storage
from app.roles import service
from app.roles.schemas import (
    AcceptingApplicationsUpdate,
    RoleDeletedResponse,
    RoleDetailResponse,
    RoleInput,
    RoleListResponse,
    RoleUpdate,
)

router = APIRouter(prefix="/roles", tags=["roles"])

UserDependency = Annotated[CurrentUser, Depends(get_current_user)]
SessionDependency = Annotated[AsyncSession, Depends(get_session)]


def parse_role_id(role_id: str) -> UUID:
    # A malformed id is answered like a missing role, not with a validation error (S1-E8).
    try:
        return UUID(role_id)
    except ValueError:
        raise NotFoundError() from None


@router.get("")
async def list_roles(
    user: UserDependency, session: SessionDependency
) -> RoleListResponse:
    return RoleListResponse(roles=await service.list_roles(session, user.user_id))


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_role(
    role_input: RoleInput, user: UserDependency, session: SessionDependency
) -> RoleDetailResponse:
    return await service.create_role(session, user.user_id, role_input)


@router.get("/{role_id}")
async def get_role(
    role_id: str, user: UserDependency, session: SessionDependency
) -> RoleDetailResponse:
    return await service.get_role(session, user.user_id, parse_role_id(role_id))


@router.put("/{role_id}")
async def update_role(
    role_id: str,
    role_update: RoleUpdate,
    user: UserDependency,
    session: SessionDependency,
) -> RoleDetailResponse:
    return await service.update_role(
        session, user.user_id, parse_role_id(role_id), role_update
    )


@router.put("/{role_id}/accepting-applications")
async def set_accepting_applications(
    role_id: str,
    change: AcceptingApplicationsUpdate,
    user: UserDependency,
    session: SessionDependency,
) -> RoleDetailResponse:
    return await service.set_accepting_applications(
        session, user.user_id, parse_role_id(role_id), change.accepting_applications
    )


@router.post("/{role_id}/public-token")
async def regenerate_public_token(
    role_id: str, user: UserDependency, session: SessionDependency
) -> RoleDetailResponse:
    return await service.regenerate_public_token(
        session, user.user_id, parse_role_id(role_id)
    )


@router.delete("/{role_id}")
async def delete_role(
    role_id: str,
    user: UserDependency,
    session: SessionDependency,
    storage: Annotated[CvStorage, Depends(get_storage)],
) -> RoleDeletedResponse:
    deleted_candidates = await service.delete_role(
        session, storage, user.user_id, parse_role_id(role_id)
    )
    return RoleDeletedResponse(deleted_candidates=deleted_candidates)
