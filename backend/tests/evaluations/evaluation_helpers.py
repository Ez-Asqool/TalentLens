"""A fake evaluator and a worker limited to a test's own roles (D-54), plus direct
reads and writes of the queue columns that only tests make."""

from collections.abc import Awaitable, Callable
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from app.applications.models import Candidate
from app.evaluations.models import Evaluation
from app.evaluations.worker import Evaluate, Worker
from app.integrations.ai.results import (
    AiEvaluation,
    AiFailure,
    RoleBrief,
    ValidatedAnswer,
)

TEST_LEASE_SECONDS = 150
MAX_CONCURRENT = 4
POLL_SECONDS = 0.05


def ai_result(
    score: int = 80,
    years: int | None = 6,
    summary: str = "Solid backend experience.",
    text_truncated: bool = False,
) -> AiEvaluation:
    return AiEvaluation(
        answer=ValidatedAnswer(
            score=score,
            summary=summary,
            strengths=("Python.",),
            gaps=(),
            interview_focus=("System design.",),
            estimated_years=years,
        ),
        text_truncated=text_truncated,
        model="test-model",
        prompt_version="eval-v1/low",
    )


Result = AiEvaluation | AiFailure


class FakeEvaluator:
    """Gives the scripted results in order. `during` runs while the "AI" works, for
    the cases where something happens in the middle of an evaluation."""

    def __init__(
        self,
        *results: Result,
        during: Callable[[], Awaitable[None]] | None = None,
    ) -> None:
        self.results = list(results)
        self.during = during
        self.calls: list[tuple[RoleBrief, str]] = []

    async def evaluate(self, role: RoleBrief, cv_text: str, trace_id: str) -> Result:
        self.calls.append((role, cv_text))
        if self.during is not None:
            await self.during()
        return self.results.pop(0)


def scoped_worker(
    engine: AsyncEngine, role_ids: list[str], evaluate: Evaluate
) -> Worker:
    return Worker(
        session_factory=async_sessionmaker(engine, expire_on_commit=False),
        evaluate=evaluate,
        poll_interval_seconds=POLL_SECONDS,
        max_concurrent=MAX_CONCURRENT,
        lease_seconds=TEST_LEASE_SECONDS,
        role_scope=[UUID(role_id) for role_id in role_ids],
    )


async def run_worker_once(
    engine: AsyncEngine, role_ids: list[str], evaluate: Evaluate
) -> Worker:
    """One poll (stuck check and claims), then wait for the evaluations it started."""
    worker = scoped_worker(engine, role_ids, evaluate)
    await worker.poll_once()
    await worker.wait_until_idle()
    return worker


async def set_queue_columns(
    engine: AsyncEngine, candidate_id: UUID, **values: Any
) -> None:
    async with engine.begin() as connection:
        await connection.execute(
            update(Candidate).where(Candidate.id == candidate_id).values(**values)
        )


async def queue_columns(engine: AsyncEngine, candidate_id: UUID) -> Any:
    async with engine.connect() as connection:
        statement = select(
            Candidate.status,
            Candidate.failure_reason,
            Candidate.failed_at,
            Candidate.claim_token,
            Candidate.processing_started_at,
            Candidate.cv_text,
        ).where(Candidate.id == candidate_id)
        return (await connection.execute(statement)).one_or_none()


async def stored_evaluations(engine: AsyncEngine, candidate_id: UUID) -> list[Any]:
    """Oldest first, as plain rows (column names as attributes)."""
    async with engine.connect() as connection:
        statement = (
            select(Evaluation.__table__)
            .where(Evaluation.candidate_id == candidate_id)
            .order_by(Evaluation.created_at, Evaluation.id)
        )
        return list((await connection.execute(statement)).all())


async def database_now(engine: AsyncEngine) -> datetime:
    async with engine.connect() as connection:
        return (await connection.execute(select(func.now()))).scalar_one()
