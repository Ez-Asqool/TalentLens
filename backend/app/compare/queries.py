"""All database access of the comparison (architecture.md section 10). Reads only:
the comparison owns no table and writes nothing (S7-B9).

The role's ownership is checked first through `history.service`; the evaluation reads
here then filter on that role id. The owner check of a missing id filters on the user
id itself (S7-B11). No function commits: the service owns the transaction.

The tables are named with only the columns read. `model` and `prompt_version` of
`evaluations` are deliberately not named, so no comparison can select them (S5-AC25).
"""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, Integer, Text, Uuid, column, func, select, table
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.asyncio import AsyncSession

roles_table = table("roles", column("id", Uuid), column("user_id", Uuid))
role_versions_table = table(
    "role_versions",
    column("id", Uuid),
    column("version_number", Integer),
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
    column("created_at", DateTime(timezone=True)),
)
role = roles_table.c
role_version = role_versions_table.c
candidate = candidates_table.c
evaluation = evaluations_table.c


@dataclass(frozen=True)
class ComparedEvaluation:
    candidate_id: UUID
    evaluation_id: UUID
    name: str
    email: str
    score: int
    summary: str
    strengths: list[str]
    gaps: list[str]
    interview_focus: list[str]
    estimated_years: int | None
    created_at: datetime
    latest_version: int


async def list_compared_evaluations(
    session: AsyncSession, role_id: UUID, version_id: UUID, candidate_ids: list[UUID]
) -> Sequence[ComparedEvaluation]:
    """For each of the ids that is a candidate of the role with an evaluation made
    with the version: the latest of those evaluations (S7-B6, S7-E3), with the version
    of the candidate's overall latest evaluation (S7-B7). Other ids give no row. The
    order of "latest" is newest created_at, ties by id (architecture.md section 5)."""
    ranked = (
        select(
            evaluation.id.label("evaluation_id"),
            evaluation.candidate_id,
            evaluation.score,
            evaluation.summary,
            evaluation.strengths,
            evaluation.gaps,
            evaluation.interview_focus,
            evaluation.estimated_years,
            evaluation.created_at,
            func.row_number()
            .over(
                partition_by=evaluation.candidate_id,
                order_by=[evaluation.created_at.desc(), evaluation.id.desc()],
            )
            .label("rank"),
        )
        .where(
            evaluation.role_version_id == version_id,
            evaluation.candidate_id.in_(candidate_ids),
        )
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
        .order_by(overall.c.created_at.desc(), overall.c.id.desc())
        .limit(1)
        .scalar_subquery()
    )
    row = ranked.c
    statement = (
        select(
            row.candidate_id,
            row.evaluation_id,
            candidate.name,
            candidate.email,
            row.score,
            row.summary,
            row.strengths,
            row.gaps,
            row.interview_focus,
            row.estimated_years,
            row.created_at,
            latest_overall.label("latest_version"),
        )
        .select_from(ranked.join(candidates_table, candidate.id == row.candidate_id))
        .where(row.rank == 1, candidate.role_id == role_id)
    )
    rows = (await session.execute(statement)).mappings().all()
    return [ComparedEvaluation(**found) for found in rows]


async def find_owned_candidate_ids(
    session: AsyncSession, user_id: UUID, candidate_ids: list[UUID]
) -> set[UUID]:
    """The ids that are candidates of any role of the user."""
    statement = (
        select(candidate.id)
        .join(roles_table, role.id == candidate.role_id)
        .where(role.user_id == user_id, candidate.id.in_(candidate_ids))
    )
    return set((await session.execute(statement)).scalars())
