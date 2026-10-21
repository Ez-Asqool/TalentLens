"""Candidates and evaluations written straight into the development database.

Faster than the public form (no PDF job), and the only way to have evaluations before
Spec 5 writes them. Test-only: the app's single writers of these tables stay
`applications/` and, later, `evaluations/`.
"""

from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import func, insert, select
from sqlalchemy.ext.asyncio import AsyncEngine

from app.applications.models import Candidate
from app.evaluations.models import Evaluation
from app.roles.models import RoleVersion
from tests.fake_storage import FakeStorage

# Seeded candidates applied one minute apart, the first one at this time.
SEED_START = datetime(2026, 1, 1, tzinfo=UTC)
CONSENT_TEXT_VERSION = "test-consent"
CV_TEXT = "Jane Doe. Backend engineer with eight years of Python and PostgreSQL."


@dataclass(frozen=True)
class SeedEvaluation:
    score: int
    years: int | None = None


@dataclass(frozen=True)
class SeedCandidate:
    """`evaluations` oldest first; the last one is the latest."""

    status: str = "evaluated"
    evaluations: tuple[SeedEvaluation, ...] = ()
    name: str = "Jane Doe"
    cv_text: str = CV_TEXT
    id: UUID = field(default_factory=uuid4)


def evaluated(score: int, years: int | None = None) -> SeedCandidate:
    return SeedCandidate(evaluations=(SeedEvaluation(score, years),))


async def seed_candidates(
    engine: AsyncEngine,
    role_id: str,
    seeds: list[SeedCandidate],
    storage: FakeStorage | None = None,
) -> list[UUID]:
    """Insert in one transaction; seeds[i] applied i minutes after SEED_START, so the
    last seed is the newest. Returns the ids in seed order."""
    candidate_rows = []
    evaluation_rows = []
    async with engine.begin() as connection:
        version_id = (
            await connection.execute(
                select(RoleVersion.id).where(RoleVersion.role_id == UUID(role_id))
            )
        ).scalar_one()
        for index, seed in enumerate(seeds):
            applied_at = SEED_START + timedelta(minutes=index)
            path = f"{role_id}/{uuid4()}.pdf"
            candidate_rows.append(candidate_row(seed, role_id, path, applied_at))
            evaluation_rows += [
                evaluation_row(seed.id, version_id, evaluation, applied_at, order)
                for order, evaluation in enumerate(seed.evaluations, start=1)
            ]
            if storage is not None:
                storage.files[path] = b"%PDF-test"
        await connection.execute(insert(Candidate), candidate_rows)
        if evaluation_rows:
            await connection.execute(insert(Evaluation), evaluation_rows)
    return [seed.id for seed in seeds]


def candidate_row(
    seed: SeedCandidate, role_id: str, path: str, applied_at: datetime
) -> dict[str, Any]:
    return {
        "id": seed.id,
        "role_id": UUID(role_id),
        "name": seed.name,
        "email": f"{seed.id}@example.com",
        "consent_at": applied_at,
        "consent_text_version": CONSENT_TEXT_VERSION,
        "cv_path": path,
        "cv_text": seed.cv_text,
        "status": seed.status,
        "created_at": applied_at,
    }


def evaluation_row(
    candidate_id: UUID,
    version_id: UUID,
    evaluation: SeedEvaluation,
    applied_at: datetime,
    order: int,
) -> dict[str, Any]:
    return {
        "id": uuid4(),
        "candidate_id": candidate_id,
        "role_version_id": version_id,
        "score": evaluation.score,
        "summary": "Summary.",
        "strengths": ["Strength."],
        "gaps": [],
        "interview_focus": ["Focus."],
        "estimated_years": evaluation.years,
        "text_truncated": False,
        "model": "test-model",
        "prompt_version": "test-prompt",
        "created_at": applied_at + timedelta(seconds=order),
    }


async def count_evaluations(engine: AsyncEngine, candidate_ids: list[UUID]) -> int:
    async with engine.connect() as connection:
        statement = select(func.count()).where(
            Evaluation.candidate_id.in_(candidate_ids)
        )
        return (await connection.execute(statement)).scalar_one()
