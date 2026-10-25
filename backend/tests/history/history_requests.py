"""Roles with several criteria versions, and candidates whose evaluations are written
straight into the development database on chosen versions (Spec 6 tests).

Test-only: the app's single writer of `evaluations` stays `evaluations/`.
"""

from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

from httpx import AsyncClient
from sqlalchemy import insert, select
from sqlalchemy.ext.asyncio import AsyncEngine

from app.applications.models import Candidate
from app.evaluations.models import Evaluation
from app.roles.models import RoleVersion
from tests.candidates.candidate_requests import SEED_START, SeedCandidate, candidate_row
from tests.roles.role_requests import Headers, edit_payload

SUMMARY = "Strong match on the required skills."


@dataclass(frozen=True)
class VersionEvaluation:
    version: int
    score: int
    years: int | None = None
    text_truncated: bool = False


@dataclass(frozen=True)
class HistoryCandidate:
    """`evaluations` oldest first; the last one is the candidate's latest."""

    evaluations: tuple[VersionEvaluation, ...] = ()
    status: str = "evaluated"
    name: str = "Jane Doe"
    failure_reason: str | None = None
    id: UUID = field(default_factory=uuid4)


def on(version: int, score: int, years: int | None = None) -> HistoryCandidate:
    """A candidate with one evaluation on `version`."""
    return HistoryCandidate(evaluations=(VersionEvaluation(version, score, years),))


async def edit_role(
    client: AsyncClient, headers: Headers, role: dict[str, Any], **changes: Any
) -> dict[str, Any]:
    response = await client.put(
        f"/roles/{role['id']}", json=edit_payload(role, **changes), headers=headers
    )
    assert response.status_code == 200, response.text
    return response.json()


async def seed_history(
    engine: AsyncEngine, role_id: str, seeds: list[HistoryCandidate]
) -> list[UUID]:
    """seeds[i] applied i minutes after SEED_START, and its evaluations follow one
    second apart, so a later seed always has the newer evaluations. Returns the ids in
    seed order."""
    candidate_rows = []
    evaluation_rows = []
    async with engine.begin() as connection:
        version_ids = dict(
            (
                await connection.execute(
                    select(RoleVersion.version_number, RoleVersion.id).where(
                        RoleVersion.role_id == UUID(role_id)
                    )
                )
            ).all()
        )
        for index, seed in enumerate(seeds):
            applied_at = SEED_START + timedelta(minutes=index)
            candidate_rows.append(history_candidate_row(seed, role_id, applied_at))
            evaluation_rows += [
                {
                    "id": uuid4(),
                    "candidate_id": seed.id,
                    "role_version_id": version_ids[item.version],
                    "score": item.score,
                    "summary": SUMMARY,
                    "strengths": ["Python."],
                    "gaps": [],
                    "interview_focus": ["System design."],
                    "estimated_years": item.years,
                    "text_truncated": item.text_truncated,
                    "model": "test-model",
                    "prompt_version": "test-prompt",
                    "created_at": applied_at + timedelta(seconds=order),
                }
                for order, item in enumerate(seed.evaluations, start=1)
            ]
        await connection.execute(insert(Candidate), candidate_rows)
        if evaluation_rows:
            await connection.execute(insert(Evaluation), evaluation_rows)
    return [seed.id for seed in seeds]


def history_candidate_row(
    seed: HistoryCandidate, role_id: str, applied_at: datetime
) -> dict[str, Any]:
    row = candidate_row(
        SeedCandidate(status=seed.status, name=seed.name, id=seed.id),
        role_id,
        f"{role_id}/{uuid4()}.pdf",
        applied_at,
    )
    # Every row names the same columns, as one multi-row insert needs.
    failed = seed.failure_reason is not None
    return row | {
        "failure_reason": seed.failure_reason,
        "failed_at": applied_at if failed else None,
    }
