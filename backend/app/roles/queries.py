"""All database access of the roles feature (architecture.md section 10).

Every recruiter-side query takes the user id and filters on it (S1-B6). No function
commits: the service owns the transaction.
"""

from collections.abc import Sequence
from typing import Any
from uuid import UUID

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.roles.models import Role, RoleVersion


def current_version_join() -> Any:
    return (RoleVersion.role_id == Role.id) & (
        RoleVersion.version_number == Role.current_version
    )


async def lock_role_creation_for_user(session: AsyncSession, user_id: UUID) -> None:
    """Make role creations of one user take turns until the transaction ends (S2-E15).

    Transaction-level lock: the pooler runs in transaction mode, so a session-level
    lock could stay on a pooled connection (D-48).
    """
    await session.execute(select(func.pg_advisory_xact_lock(advisory_key(user_id))))


def advisory_key(user_id: UUID) -> int:
    # The lock takes a signed 64-bit key: the first 8 bytes of the user id.
    return int.from_bytes(user_id.bytes[:8], byteorder="big", signed=True)


async def count_roles(session: AsyncSession, user_id: UUID) -> int:
    statement = select(func.count()).select_from(Role).where(Role.user_id == user_id)
    return (await session.execute(statement)).scalar_one()


async def list_roles(session: AsyncSession, user_id: UUID) -> Sequence[Role]:
    statement = (
        select(Role)
        .where(Role.user_id == user_id)
        .order_by(Role.created_at.desc(), Role.id)
    )
    return (await session.execute(statement)).scalars().all()


async def find_role_with_current_version(
    session: AsyncSession, user_id: UUID, role_id: UUID
) -> tuple[Role, RoleVersion] | None:
    statement = (
        select(Role, RoleVersion)
        .join(RoleVersion, current_version_join())
        .where(Role.id == role_id, Role.user_id == user_id)
    )
    row = (await session.execute(statement)).one_or_none()
    return None if row is None else (row[0], row[1])


async def lock_role(session: AsyncSession, user_id: UUID, role_id: UUID) -> Role | None:
    """Lock the user's role row until the transaction ends (S2-B12, S2-E20).

    The role is locked on its own, not joined to its version: a save that waited for
    the lock would otherwise re-check the join against the new current_version, find
    no row, and answer Not found instead of an edit conflict.
    """
    statement = (
        select(Role)
        .where(Role.id == role_id, Role.user_id == user_id)
        .with_for_update()
    )
    return (await session.execute(statement)).scalar_one_or_none()


async def find_version(
    session: AsyncSession, role_id: UUID, version_number: int
) -> RoleVersion:
    statement = select(RoleVersion).where(
        RoleVersion.role_id == role_id, RoleVersion.version_number == version_number
    )
    return (await session.execute(statement)).scalar_one()


async def count_candidates_by_role(
    session: AsyncSession, role_ids: Sequence[UUID]
) -> dict[UUID, int]:
    """Stored candidates per role, in any status (S2-B9, S2-B16).

    TODO(S3-B8): count the rows of `candidates` once Spec 3 creates that table. Until
    then no role can have a candidate, so the count is 0.
    """
    return {role_id: 0 for role_id in role_ids}


def add_role(session: AsyncSession, role: Role, first_version: RoleVersion) -> None:
    session.add_all([role, first_version])


def add_version(session: AsyncSession, version: RoleVersion) -> None:
    session.add(version)


async def update_edited_fields(
    session: AsyncSession,
    user_id: UUID,
    role_id: UUID,
    loaded_edit_revision: int,
    values: dict[str, Any],
) -> bool:
    """Apply an edit only if the revision is still the one the form loaded (S2-B12)."""
    statement = (
        update(Role)
        .where(
            Role.id == role_id,
            Role.user_id == user_id,
            Role.edit_revision == loaded_edit_revision,
        )
        .values(edit_revision=Role.edit_revision + 1, **values)
        .returning(Role.id)
    )
    return (await session.execute(statement)).first() is not None


async def update_link_settings(
    session: AsyncSession, user_id: UUID, role_id: UUID, values: dict[str, Any]
) -> bool:
    """Change the switch or the token. The edit revision is not touched (S2-B12)."""
    statement = (
        update(Role)
        .where(Role.id == role_id, Role.user_id == user_id)
        .values(**values)
        .returning(Role.id)
    )
    return (await session.execute(statement)).first() is not None


async def delete_role(session: AsyncSession, user_id: UUID, role_id: UUID) -> bool:
    """Delete the role; the database cascade removes its versions (S2-B10)."""
    statement = (
        delete(Role)
        .where(Role.id == role_id, Role.user_id == user_id)
        .returning(Role.id)
    )
    return (await session.execute(statement)).first() is not None
