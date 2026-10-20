"""All database access of the applications feature. No function commits: the service
owns the transaction. Public routes: there is no user id, the role is reached through
its public link."""

from uuid import UUID

from sqlalchemy import exists, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.applications.models import Candidate


async def email_has_applied(session: AsyncSession, role_id: UUID, email: str) -> bool:
    statement = select(
        exists().where(Candidate.role_id == role_id, Candidate.email == email)
    )
    return (await session.execute(statement)).scalar_one()


async def add_candidate(session: AsyncSession, candidate: Candidate) -> None:
    """Insert now, so a duplicate email fails here on the unique key (S3-B8)."""
    session.add(candidate)
    await session.flush()
