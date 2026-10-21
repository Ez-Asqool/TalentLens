"""All database access of the candidates feature (architecture.md section 10).

The role's ownership is checked first through `roles.service`; every query here then
filters on that role id, so a candidate of another user's role is never reached
(S4-B11). No function commits: the service owns the transaction.

The tables are named with only the columns used: `candidates` is created by Spec 3's
model and `evaluations` by Spec 5's, which this feature must not import
(architecture.md section 10).
"""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import (
    ColumnElement,
    DateTime,
    Integer,
    Select,
    Text,
    Uuid,
    case,
    column,
    delete,
    func,
    select,
    table,
    true,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.candidates.schemas import CandidateStatus, SortOrder
from app.candidates.validation import CandidateFilters

candidates_table = table(
    "candidates",
    column("id", Uuid),
    column("role_id", Uuid),
    column("name", Text),
    column("email", Text),
    column("status", Text),
    column("consent_at", DateTime(timezone=True)),
    column("consent_text_version", Text),
    column("cv_path", Text),
    column("cv_text", Text),
    column("created_at", DateTime(timezone=True)),
)
evaluations_table = table(
    "evaluations",
    column("id", Uuid),
    column("candidate_id", Uuid),
    column("score", Integer),
    column("estimated_years", Integer),
    column("created_at", DateTime(timezone=True)),
)
candidate = candidates_table.c
evaluation = evaluations_table.c


@dataclass(frozen=True)
class ScoreRange:
    minimum: int
    maximum: int


@dataclass(frozen=True)
class CandidateRow:
    id: UUID
    name: str
    email: str
    status: CandidateStatus
    created_at: datetime
    score: int | None
    estimated_years: int | None


@dataclass(frozen=True)
class CandidateRecord:
    id: UUID
    name: str
    email: str
    status: CandidateStatus
    created_at: datetime
    consent_at: datetime
    consent_text_version: str
    cv_path: str
    cv_text: str


# The latest evaluation of each candidate: newest created_at, ties by id
# (architecture.md section 5).
latest_evaluation = (
    select(evaluation.score, evaluation.estimated_years)
    .where(evaluation.candidate_id == candidate.id)
    .order_by(evaluation.created_at.desc(), evaluation.id.desc())
    .limit(1)
    .lateral("latest_evaluation")
)
# A score and years count only while the candidate is `evaluated`: a running
# re-evaluation (`processing`) has none, even with an earlier result (S4-B15).
is_evaluated = candidate.status == "evaluated"
usable_score = case((is_evaluated, latest_evaluation.c.score))
usable_years = case((is_evaluated, latest_evaluation.c.estimated_years))


def matching_candidates(
    role_id: UUID, filters: CandidateFilters, fit_range: ScoreRange | None
) -> Select[Any]:
    """All filters combine with AND. A comparison with an empty value is never true,
    so candidates without a score or years drop out while such a filter is active
    (S4-B14, S4-B15, S4-B21)."""
    conditions: list[ColumnElement[bool]] = [candidate.role_id == role_id]
    if filters.status is not None:
        conditions.append(candidate.status == filters.status)
    if fit_range is not None:
        conditions.append(usable_score.between(fit_range.minimum, fit_range.maximum))
    if filters.score_min is not None:
        conditions.append(usable_score >= filters.score_min)
    if filters.score_max is not None:
        conditions.append(usable_score <= filters.score_max)
    if filters.years_min is not None:
        conditions.append(usable_years >= filters.years_min)
    if filters.years_max is not None:
        conditions.append(usable_years <= filters.years_max)
    return (
        select(
            candidate.id,
            candidate.name,
            candidate.email,
            candidate.status,
            candidate.created_at,
            usable_score.label("score"),
            usable_years.label("estimated_years"),
        )
        .select_from(candidates_table.outerjoin(latest_evaluation, true()))
        .where(*conditions)
    )


def sort_columns(sort: SortOrder) -> list[ColumnElement[Any]]:
    """Newest first, or by score with unscored candidates last; equal values newest
    first, then by id, so pages never repeat or miss a candidate (S4-B20)."""
    newest = [candidate.created_at.desc(), candidate.id.desc()]
    if sort == "newest":
        return newest
    score_order = usable_score.desc() if sort == "score_desc" else usable_score.asc()
    return [usable_score.is_(None), score_order, *newest]


async def count_matching(
    session: AsyncSession,
    role_id: UUID,
    filters: CandidateFilters,
    fit_range: ScoreRange | None,
) -> int:
    matching = matching_candidates(role_id, filters, fit_range).subquery()
    statement = select(func.count()).select_from(matching)
    return (await session.execute(statement)).scalar_one()


async def list_page(
    session: AsyncSession,
    role_id: UUID,
    filters: CandidateFilters,
    fit_range: ScoreRange | None,
    sort: SortOrder,
    offset: int,
    limit: int,
) -> Sequence[CandidateRow]:
    statement = (
        matching_candidates(role_id, filters, fit_range)
        .order_by(*sort_columns(sort))
        .offset(offset)
        .limit(limit)
    )
    rows = (await session.execute(statement)).mappings().all()
    return [CandidateRow(**row) for row in rows]


async def find_candidate(
    session: AsyncSession, role_id: UUID, candidate_id: UUID
) -> CandidateRecord | None:
    statement = select(
        candidate.id,
        candidate.name,
        candidate.email,
        candidate.status,
        candidate.created_at,
        candidate.consent_at,
        candidate.consent_text_version,
        candidate.cv_path,
        candidate.cv_text,
    ).where(candidate.id == candidate_id, candidate.role_id == role_id)
    row = (await session.execute(statement)).mappings().one_or_none()
    return None if row is None else CandidateRecord(**row)


async def lock_candidate(
    session: AsyncSession, role_id: UUID, candidate_id: UUID
) -> bool:
    """Lock the row until the transaction ends, so two deletes take turns and the
    second finds nothing (S4-E3)."""
    statement = (
        select(candidate.id)
        .where(candidate.id == candidate_id, candidate.role_id == role_id)
        .with_for_update()
    )
    return (await session.execute(statement)).first() is not None


async def delete_candidate(
    session: AsyncSession, role_id: UUID, candidate_id: UUID
) -> bool:
    """The database cascade removes the candidate's evaluations (S4-B9)."""
    statement = (
        delete(candidates_table)
        .where(candidate.id == candidate_id, candidate.role_id == role_id)
        .returning(candidate.id)
    )
    return (await session.execute(statement)).first() is not None
