"""The worker loop inside the FastAPI process (D-29, architecture.md section 3).

On start and on every poll: the stuck check (the only places it runs, D-54), then
claims until MAX_CONCURRENT_EVALUATIONS evaluations run at once, oldest waiting
candidate first. Each claimed candidate is evaluated in its own task and finished with
the guarded write. On stop the worker claims nothing more and cancels what is running;
those claims expire after CLAIM_LEASE_SECONDS and the next start picks them up, inside
the stuck window (Shutdown rule).

The evaluator is passed in, so tests run the worker with a fake (D-54).
"""

import asyncio
import logging
from collections.abc import Awaitable, Callable
from contextlib import suppress

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.evaluations import service
from app.evaluations.queue import RoleScope
from app.evaluations.service import EvaluationJob
from app.integrations.ai.results import AiEvaluation, AiFailure, RoleBrief

logger = logging.getLogger(__name__)

# Role brief, CV text, and a trace id for the log; never the candidate's other data.
Evaluate = Callable[[RoleBrief, str, str], Awaitable[AiEvaluation | AiFailure]]


class Worker:
    def __init__(
        self,
        session_factory: async_sessionmaker[AsyncSession],
        evaluate: Evaluate,
        poll_interval_seconds: float,
        max_concurrent: int,
        lease_seconds: int,
        role_scope: RoleScope = None,
    ) -> None:
        self.session_factory = session_factory
        self.evaluate = evaluate
        self.poll_interval_seconds = poll_interval_seconds
        self.max_concurrent = max_concurrent
        self.lease_seconds = lease_seconds
        # Tests only (D-54): production never passes it.
        self.role_scope = role_scope
        self.running: set[asyncio.Task[None]] = set()
        self.loop_task: asyncio.Task[None] | None = None

    def start(self) -> None:
        self.loop_task = asyncio.create_task(self.run())

    async def stop(self) -> None:
        tasks = [task for task in (self.loop_task, *self.running) if task is not None]
        for task in tasks:
            task.cancel()
        for task in tasks:
            with suppress(asyncio.CancelledError):
                await task

    async def run(self) -> None:
        while True:
            try:
                await self.poll_once()
            except Exception as error:  # noqa: BLE001  (the loop must outlive any failure)
                logger.warning("worker: poll failed (%s)", type(error).__name__)
            await asyncio.sleep(self.poll_interval_seconds)

    async def poll_once(self) -> None:
        await self.mark_stuck()
        while len(self.running) < self.max_concurrent:
            job = await self.claim()
            if job is None:
                return
            task = asyncio.create_task(self.run_evaluation(job))
            self.running.add(task)
            task.add_done_callback(self.running.discard)

    async def wait_until_idle(self) -> None:
        """Wait for the running evaluations; used by tests."""
        while self.running:
            await asyncio.gather(*self.running)

    async def mark_stuck(self) -> None:
        async with self.session_factory() as session:
            stuck = await service.mark_stuck_candidates(
                session, role_scope=self.role_scope
            )
        for candidate_id in stuck:
            logger.info("worker: candidate %s timed_out", candidate_id)

    async def claim(self) -> EvaluationJob | None:
        async with self.session_factory() as session:
            return await service.claim_next_job(
                session, self.lease_seconds, role_scope=self.role_scope
            )

    async def run_evaluation(self, job: EvaluationJob) -> None:
        try:
            await self.evaluate_and_store(job)
        except Exception as error:  # noqa: BLE001  (one candidate must not stop the loop)
            # The claim stays; it expires after the lease and the candidate is tried
            # again, or marked "Timed out" by the stuck check (S5-B9).
            logger.warning(
                "worker: candidate %s stopped (%s)",
                job.candidate_id,
                type(error).__name__,
            )

    async def evaluate_and_store(self, job: EvaluationJob) -> None:
        result = await self.evaluate(
            job.role, job.cv_text, f"candidate {job.candidate_id}"
        )
        async with self.session_factory() as session:
            if isinstance(result, AiFailure):
                stored = await service.store_failure(session, job, result)
                outcome = result.reason
            else:
                stored = await service.store_result(session, job, result)
                outcome = "evaluated"
        # A deleted candidate, or one already marked "Timed out", keeps nothing
        # (S4-B10, S5-B18, S5-E11).
        logger.info(
            "worker: candidate %s %s",
            job.candidate_id,
            outcome if stored else "result discarded",
        )
