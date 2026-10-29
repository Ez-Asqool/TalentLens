"""All database access of the History feature (architecture.md section 10). Reads only:
History owns no table and writes nothing (S6-B14).

The role's ownership is checked first through `roles.service`; every query here then
filters on that role id, so another user's versions and evaluations are never reached
(S6-B15). No function commits: the service owns the transaction.

The tables are named with only the columns read. `model` and `prompt_version` of
`evaluations` are deliberately not named, so no History read can select them (S5-AC25).
"""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import (
    Boolean,
    ColumnElement,
    DateTime,
    Integer,
    Select,
    Text,
    Uuid,
    column,
    func,
    select,
    table,
    true,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.asyncio import AsyncSession

from app.candidates.schemas import ScoreRange, SortOrder

role_versions_table = table(
    "role_versions",
    column("id", Uuid),
    column("role_id", Uuid),
    column("version_number", Integer),
    column("description", Text),
    column("criteria", JSONB),
    column("created_at", DateTime(timezone=True)),
)
candidates_table = table(
    "candidates",
    column("id", Uuid),
    column("role_id", Uuid),
    column("name", Text),
    column("email", Text),
)
evaluations_table = table(
    "evaluations",
    column("id", Uuid),
    column("candidate_id", Uuid),
    column("role_version_id", Uuid),
    column("score", Integer),
    column("summary", Text),
    column("strengths", JSONB),
    column("gaps", JSONB),
    column("interview_focus", JSONB),
    column("estimated_years", Integer),
    column("text_truncated", Boolean),
    column("created_at", DateTime(timezone=True)),
)
role_version = role_versions_table.c
candidate = candidates_table.c
evaluation = evaluations_table.c


@dataclass(frozen=True)
class VersionSummary:
    version_number: int
    created_at: datetime
    evaluated_candidate_count: int


@dataclass(frozen=True)
class VersionRecord:
    id: UUID
    version_number: int
    created_at: datetime
    description: str
    criteria: dict[str, Any]


@dataclass(frozen=True)
class EvaluationFilters:
    """Already validated by the Spec 4 rules; all combine with AND (S6-B7)."""

    fit_range: ScoreRange | None = None
    score_min: int | None = None
    score_max: int | None = None
    years_min: int | None = None
    years_max: int | None = None


@dataclass(frozen=True)
class VersionCandidateRow:
    candidate_id: UUID
    evaluation_id: UUID
    name: str
    email: str
    score: int
    estimated_years: int | None
    created_at: datetime
    latest_version: int


@dataclass(frozen=True)
class EvaluationSummary:
    id: UUID
    created_at: datetime
    score: int
    version_number: int


@dataclass(frozen=True)
class EvaluationRecord:
    id: UUID
    score: int
    summary: str
    strengths: list[str]
    gaps: list[str]
    interview_focus: list[str]
    estimated_years: int | None
    text_truncated: bool
    created_at: datetime
    version_number: int


def newest_first(table_columns: Any) -> list[ColumnElement[Any]]:
    """The order of "latest evaluation": newest created_at, ties by id
    (architecture.md section 5)."""
    return [table_columns.created_at.desc(), table_columns.id.desc()]


# --- Versions ----------------------------------------------------------------------


async def list_versions(
    session: AsyncSession, role_id: UUID
) -> Sequence[VersionSummary]:
    """Newest first, each with its number of different evaluated candidates (S6-B1)."""
    statement = (
        select(
            role_version.version_number,
            role_version.created_at,
            func.count(evaluation.candidate_id.distinct()).label(
                "evaluated_candidate_count"
            ),
        )
        .select_from(
            role_versions_table.outerjoin(
                evaluations_table, evaluation.role_version_id == role_version.id
            )
        )
        .where(role_version.role_id == role_id)
        .group_by(role_version.id, role_version.version_number, role_version.created_at)
        .order_by(role_version.version_number.desc())
    )
    rows = (await session.execute(statement)).mappings().all()
    return [VersionSummary(**row) for row in rows]


async def find_version(
    session: AsyncSession, role_id: UUID, version_number: int
) -> VersionRecord | None:
    statement = select(
        role_version.id,
        role_version.version_number,
        role_version.created_at,
        role_version.description,
        role_version.criteria,
    ).where(
        role_version.role_id == role_id, role_version.version_number == version_number
    )
    row = (await session.execute(statement)).mappings().one_or_none()
    return None if row is None else VersionRecord(**row)


async def count_evaluated_candidates(session: AsyncSession, version_id: UUID) -> int:
    statement = select(func.count(evaluation.candidate_id.distinct())).where(
        evaluation.role_version_id == version_id
    )
    return (await session.execute(statement)).scalar_one()


# --- Candidates of a version -------------------------------------------------------


def version_candidates(
    role_id: UUID, version_id: UUID, filters: EvaluationFilters
) -> tuple[Select[Any], Any]:
    """One row per candidate: their latest evaluation made with this version (S6-B5),
    with the version of their overall latest evaluation (S6-B6). The filters apply to
    the row's evaluation, whatever the candidate's current status (S6-B7, S6-E5).
    Returns the statement and its row columns, for sorting."""
    ranked = (
        select(
            evaluation.id.label("evaluation_id"),
            evaluation.candidate_id,
            evaluation.score,
            evaluation.estimated_years,
            evaluation.created_at,
            func.row_number()
            .over(
                partition_by=evaluation.candidate_id, order_by=newest_first(evaluation)
            )
            .label("rank"),
        )
        .where(evaluation.role_version_id == version_id)
        .subquery("version_evaluation")
    )
    overall = evaluations_table.alias("overall")
    overall_version = role_versions_table.alias("overall_version")
    latest_overall = (
        select(overall_version.c.version_number)
        .select_from(
            overall.join(
                overall_version, overall_version.c.id == overall.c.role_version_id
            )
        )
        .where(overall.c.candidate_id == ranked.c.candidate_id)
        .order_by(*newest_first(overall.c))
        .limit(1)
        .lateral("latest_overall")
    )
    row = ranked.c
    conditions: list[ColumnElement[bool]] = [
        row.rank == 1,
        candidate.role_id == role_id,
    ]
    if filters.fit_range is not None:
        conditions.append(
            row.score.between(filters.fit_range.minimum, filters.fit_range.maximum)
        )
    if filters.score_min is not None:
        conditions.append(row.score >= filters.score_min)
    if filters.score_max is not None:
        conditions.append(row.score <= filters.score_max)
    # A comparison with empty years is never true, so "Not estimated" drops out.
    if filters.years_min is not None:
        conditions.append(row.estimated_years >= filters.years_min)
    if filters.years_max is not None:
        conditions.append(row.estimated_years <= filters.years_max)
    statement = (
        select(
            row.candidate_id,
            row.evaluation_id,
            candidate.name,
            candidate.email,
            row.score,
            row.estimated_years,
            row.created_at,
            latest_overall.c.version_number.label("latest_version"),
        )
        .select_from(
            ranked.join(candidates_table, candidate.id == row.candidate_id).join(
                latest_overall, true()
            )
        )
        .where(*conditions)
    )
    return statement, row


def sort_columns(row: Any, sort: SortOrder) -> list[ColumnElement[Any]]:
    """Newest evaluation first, or by score; equal values newest evaluation first,
    then by id, so pages never repeat or miss a candidate (S6-B8)."""
    newest = [row.created_at.desc(), row.evaluation_id.desc()]
    if sort == "newest":
        return newest
    score_order = row.score.desc() if sort == "score_desc" else row.score.asc()
    return [score_order, *newest]


async def count_version_candidates(
    session: AsyncSession, role_id: UUID, version_id: UUID, filters: EvaluationFilters
) -> int:
    matching, _ = version_candidates(role_id, version_id, filters)
    statement = select(func.count()).select_from(matching.subquery())
    return (await session.execute(statement)).scalar_one()


async def list_version_candidates(
    session: AsyncSession,
    role_id: UUID,
    version_id: UUID,
    filters: EvaluationFilters,
    sort: SortOrder,
    offset: int,
    limit: int,
) -> Sequence[VersionCandidateRow]:
    matching, row = version_candidates(role_id, version_id, filters)
    statement = matching.order_by(*sort_columns(row, sort)).offset(offset).limit(limit)
    rows = (await session.execute(statement)).mappings().all()
    return [VersionCandidateRow(**found) for found in rows]


# --- Evaluations of one candidate --------------------------------------------------


async def list_candidate_evaluations(
    session: AsyncSession, candidate_id: UUID
) -> Sequence[EvaluationSummary]:
    """Newest first (S6-B11). Call it after the candidate was found in the owner's
    role. Failed attempts have no record, so they are never listed (S6-E6)."""
    statement = (
        select(
            evaluation.id,
            evaluation.created_at,
            evaluation.score,
            role_version.version_number,
        )
        .join(role_versions_table, role_version.id == evaluation.role_version_id)
        .where(evaluation.candidate_id == candidate_id)
        .order_by(*newest_first(evaluation))
    )
    rows = (await session.execute(statement)).mappings().all()
    return [EvaluationSummary(**row) for row in rows]


async def find_evaluation(
    session: AsyncSession, role_id: UUID, candidate_id: UUID, evaluation_id: UUID
) -> EvaluationRecord | None:
    """The evaluation only if it belongs to this candidate and to a version of this
    role; any other id gives None (S6-B15)."""
    statement = (
        select(
            evaluation.id,
            evaluation.score,
            evaluation.summary,
            evaluation.strengths,
            evaluation.gaps,
            evaluation.interview_focus,
            evaluation.estimated_years,
            evaluation.text_truncated,
            evaluation.created_at,
            role_version.version_number,
        )
        .join(role_versions_table, role_version.id == evaluation.role_version_id)
        .where(
            evaluation.id == evaluation_id,
            evaluation.candidate_id == candidate_id,
            role_version.role_id == role_id,
        )
    )
    row = (await session.execute(statement)).mappings().one_or_none()
    return None if row is None else EvaluationRecord(**row)


async def find_latest_evaluation_id(
    session: AsyncSession, candidate_id: UUID
) -> UUID | None:
    statement = (
        select(evaluation.id)
        .where(evaluation.candidate_id == candidate_id)
        .order_by(*newest_first(evaluation))
        .limit(1)
    )
    return (await session.execute(statement)).scalar_one_or_none()
