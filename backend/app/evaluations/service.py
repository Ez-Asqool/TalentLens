"""The rules of Spec 5. Each public function is one transaction, committed here.

The worker calls the queue steps (stuck check, claim, the guarded writes) and the
router calls `re_evaluate`. No transaction stays open while the AI works: the claim
and the final write are two short transactions (architecture.md section 10).
"""

from dataclasses import dataclass
from uuid import UUID, uuid4

from sqlalchemy.ext.asyncio import AsyncSession

from app.candidates import service as candidates_service
from app.core.constants import (
    MAX_EVALUATIONS_PER_CANDIDATE,
    PROCESSING_STUCK_AFTER_MINUTES,
)
from app.core.errors import (
    EvaluationLimitReachedError,
    EvaluationRunningError,
    NotFoundError,
)
from app.evaluations import queries, queue
from app.evaluations.models import Evaluation
from app.evaluations.queries import CurrentVersion
from app.evaluations.queue import RoleScope
from app.integrations.ai.results import (
    AiEvaluation,
    AiFailure,
    CustomCriterionBrief,
    RoleBrief,
)

SECONDS_PER_MINUTE = 60
STUCK_SECONDS = PROCESSING_STUCK_AFTER_MINUTES * SECONDS_PER_MINUTE
PROCESSING = "processing"


@dataclass(frozen=True)
class EvaluationJob:
    """A claimed candidate with the criteria version read at claim time (S5-B2)."""

    candidate_id: UUID
    claim_token: UUID
    role_version_id: UUID
    role: RoleBrief
    cv_text: str


# --- Worker steps (architecture.md section 3) ------------------------------------


async def mark_stuck_candidates(
    session: AsyncSession, role_scope: RoleScope = None
) -> list[UUID]:
    async with session.begin():
        return await queue.mark_stuck(session, STUCK_SECONDS, role_scope=role_scope)


async def claim_next_job(
    session: AsyncSession, lease_seconds: int, role_scope: RoleScope = None
) -> EvaluationJob | None:
    async with session.begin():
        claimed = await queue.claim_next(
            session, uuid4(), STUCK_SECONDS, lease_seconds, role_scope=role_scope
        )
        if claimed is None:
            return None
        # The claimed row is locked until the commit, so its role still exists here.
        current = await queries.find_current_version(session, claimed.role_id)
    return EvaluationJob(
        candidate_id=claimed.id,
        claim_token=claimed.claim_token,
        role_version_id=current.id,
        role=role_brief(current),
        cv_text=claimed.cv_text,
    )


def role_brief(current: CurrentVersion) -> RoleBrief:
    criteria = current.criteria
    return RoleBrief(
        title=current.title,
        description=current.description,
        required_skills=tuple(criteria["required_skills"]),
        preferred_skills=tuple(criteria["preferred_skills"]),
        minimum_years=criteria["minimum_years"],
        custom_criteria=tuple(
            CustomCriterionBrief(name=item["name"], description=item["description"])
            for item in criteria["custom_criteria"]
        ),
    )


async def store_result(
    session: AsyncSession, job: EvaluationJob, result: AiEvaluation
) -> bool:
    """One new record and the status `evaluated`, in one transaction, only if the
    claim still holds; otherwise nothing is stored (S5-B7, S5-B18, S5-E11)."""
    async with session.begin():
        if not await queue.mark_evaluated(session, job.candidate_id, job.claim_token):
            return False
        answer = result.answer
        queries.add_evaluation(
            session,
            Evaluation(
                id=uuid4(),
                candidate_id=job.candidate_id,
                role_version_id=job.role_version_id,
                score=answer.score,
                summary=answer.summary,
                strengths=list(answer.strengths),
                gaps=list(answer.gaps),
                interview_focus=list(answer.interview_focus),
                estimated_years=answer.estimated_years,
                text_truncated=result.text_truncated,
                model=result.model,
                prompt_version=result.prompt_version,
            ),
        )
    return True


async def store_failure(
    session: AsyncSession, job: EvaluationJob, failure: AiFailure
) -> bool:
    """No record; the time and reason on the candidate, if the claim still holds
    (S5-B8, S5-B12)."""
    async with session.begin():
        return await queue.mark_failed(
            session, job.candidate_id, job.claim_token, failure.reason
        )


# --- Re-evaluate (S5-B11 to S5-B14, S5-B19) --------------------------------------


async def re_evaluate(
    session: AsyncSession, user_id: UUID, role_id: UUID, candidate_id: UUID
) -> None:
    """The candidate goes back to `processing` with the role's current version read
    when the worker claims it. The same Not found for another user's candidate."""
    async with session.begin():
        await candidates_service.find_owned_candidate(
            session, user_id, role_id, candidate_id
        )
        if await queue.request_re_evaluation(
            session, role_id, candidate_id, MAX_EVALUATIONS_PER_CANDIDATE
        ):
            return
        state = await queries.find_queue_state(session, role_id, candidate_id)
    if state is None:
        raise NotFoundError()
    if state.status == PROCESSING:
        raise EvaluationRunningError()
    raise EvaluationLimitReachedError()
