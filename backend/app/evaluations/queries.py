"""Database access of the evaluations feature, apart from the queue columns
(`queue.py`). No function commits: the service owns the transaction.

The tables of earlier features are named with only the columns read, without
importing their models (architecture.md section 10).
"""

from dataclasses import dataclass
from typing import Any
from uuid import UUID

from sqlalchemy import Integer, Text, Uuid, column, func, select, table
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.asyncio import AsyncSession

from app.evaluations.models import Evaluation

roles_table = table(
    "roles",
    column("id", Uuid),
    column("title", Text),
    column("current_version", Integer),
)
role_versions_table = table(
    "role_versions",
    column("id", Uuid),
    column("role_id", Uuid),
    column("version_number", Integer),
    column("description", Text),
    column("criteria", JSONB),
)
candidates_table = table(
    "candidates",
    column("id", Uuid),
    column("role_id", Uuid),
    column("status", Text),
)
role = roles_table.c
version = role_versions_table.c
candidate = candidates_table.c


@dataclass(frozen=True)
class CurrentVersion:
    id: UUID
    title: str
    description: str
    criteria: dict[str, Any]


@dataclass(frozen=True)
class QueueState:
    status: str
    evaluation_count: int


async def find_current_version(session: AsyncSession, role_id: UUID) -> CurrentVersion:
    """The role's current criteria version, read at claim time (S5-B2)."""
    statement = (
        select(version.id, role.title, version.description, version.criteria)
        .select_from(
            roles_table.join(
                role_versions_table,
                (version.role_id == role.id)
                & (version.version_number == role.current_version),
            )
        )
        .where(role.id == role_id)
    )
    return CurrentVersion(**(await session.execute(statement)).mappings().one())


def add_evaluation(session: AsyncSession, evaluation: Evaluation) -> None:
    session.add(evaluation)


async def find_queue_state(
    session: AsyncSession, role_id: UUID, candidate_id: UUID
) -> QueueState | None:
    """Why a re-evaluate request changed nothing: still running, or at the limit."""
    evaluation_count = (
        select(func.count())
        .where(Evaluation.candidate_id == candidate.id)
        .scalar_subquery()
    )
    statement = select(
        candidate.status, evaluation_count.label("evaluation_count")
    ).where(candidate.id == candidate_id, candidate.role_id == role_id)
    row = (await session.execute(statement)).mappings().one_or_none()
    return None if row is None else QueueState(**row)
