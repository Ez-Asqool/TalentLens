"""The queue columns of `candidates` (status, processing_started_at, claim, failure).

The `processing` status is the queue (D-29, architecture.md section 3). This file is
the only writer of these columns, and every statement is explicit SQL (D-39). No
function commits: the service owns the transaction.

`role_scope` limits the claim and the stuck check to some roles. It exists for the
tests only, so they never touch rows created by hand in the development project
(D-48, D-54). Production code never passes it; a test checks that.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.ai.results import AiFailureReason

RoleScope = Sequence[UUID] | None


@dataclass(frozen=True)
class ClaimedCandidate:
    id: UUID
    role_id: UUID
    cv_text: str
    claim_token: UUID


def scope_parameters(role_scope: RoleScope) -> dict[str, Any]:
    return {"scoped": role_scope is not None, "role_ids": list(role_scope or ())}


# After a failure: `evaluated` if an earlier successful evaluation exists, otherwise
# `failed` (S5-B12, D-25).
STATUS_AFTER_FAILURE = """
    CASE WHEN EXISTS (SELECT 1 FROM evaluations AS e WHERE e.candidate_id = c.id)
         THEN 'evaluated' ELSE 'failed' END
"""

# S5-B9: a candidate `processing` longer than the stuck window since it started
# waiting is marked "Timed out". Clearing the claim makes a late result fail its
# guarded write (S5-E11).
MARK_STUCK = text(
    f"""
    UPDATE candidates AS c
    SET status = {STATUS_AFTER_FAILURE},
        failed_at = now(),
        failure_reason = 'timed_out',
        claim_token = NULL,
        claimed_at = NULL
    WHERE c.status = 'processing'
      AND c.processing_started_at
          <= now() - CAST(:stuck_seconds AS integer) * interval '1 second'
      AND (NOT CAST(:scoped AS boolean)
           OR c.role_id = ANY(CAST(:role_ids AS uuid[])))
    RETURNING c.id
    """
)


async def mark_stuck(
    session: AsyncSession, stuck_seconds: int, role_scope: RoleScope = None
) -> list[UUID]:
    result = await session.execute(
        MARK_STUCK, {"stuck_seconds": stuck_seconds, **scope_parameters(role_scope)}
    )
    return list(result.scalars())


# The oldest waiting candidate inside the stuck window that nobody holds: never
# claimed, or claimed longer than the lease ago (abandoned). SKIP LOCKED lets two
# workers never take the same row (section 3, steps 2 and the Lease rule).
CLAIM_NEXT = text(
    """
    UPDATE candidates AS c
    SET claim_token = :claim_token, claimed_at = now()
    WHERE c.id = (
        SELECT w.id FROM candidates AS w
        WHERE w.status = 'processing'
          AND w.processing_started_at
              > now() - CAST(:stuck_seconds AS integer) * interval '1 second'
          AND (w.claim_token IS NULL
               OR w.claimed_at
                  <= now() - CAST(:lease_seconds AS integer) * interval '1 second')
          AND (NOT CAST(:scoped AS boolean)
               OR w.role_id = ANY(CAST(:role_ids AS uuid[])))
        ORDER BY w.processing_started_at, w.id
        LIMIT 1
        FOR UPDATE SKIP LOCKED
    )
    RETURNING c.id, c.role_id, c.cv_text, c.claim_token
    """
)


async def claim_next(
    session: AsyncSession,
    claim_token: UUID,
    stuck_seconds: int,
    lease_seconds: int,
    role_scope: RoleScope = None,
) -> ClaimedCandidate | None:
    result = await session.execute(
        CLAIM_NEXT,
        {
            "claim_token": claim_token,
            "stuck_seconds": stuck_seconds,
            "lease_seconds": lease_seconds,
            **scope_parameters(role_scope),
        },
    )
    row = result.mappings().one_or_none()
    return None if row is None else ClaimedCandidate(**row)


# The guarded final write (section 3, step 5): only while the candidate exists, is
# still `processing`, and still carries this claim. Failure fields are cleared, so a
# failure note shows only until the next successful evaluation (S5-B12).
MARK_EVALUATED = text(
    """
    UPDATE candidates AS c
    SET status = 'evaluated',
        claim_token = NULL,
        claimed_at = NULL,
        failed_at = NULL,
        failure_reason = NULL
    WHERE c.id = :candidate_id
      AND c.status = 'processing'
      AND c.claim_token = :claim_token
    RETURNING c.id
    """
)


async def mark_evaluated(
    session: AsyncSession, candidate_id: UUID, claim_token: UUID
) -> bool:
    result = await session.execute(
        MARK_EVALUATED, {"candidate_id": candidate_id, "claim_token": claim_token}
    )
    return result.first() is not None


# The same guard for a failure (section 3, step 6). Only the time and the reason
# category are stored (S5-B8, D-25).
MARK_FAILED = text(
    f"""
    UPDATE candidates AS c
    SET status = {STATUS_AFTER_FAILURE},
        failed_at = now(),
        failure_reason = :reason,
        claim_token = NULL,
        claimed_at = NULL
    WHERE c.id = :candidate_id
      AND c.status = 'processing'
      AND c.claim_token = :claim_token
    RETURNING c.id
    """
)


async def mark_failed(
    session: AsyncSession,
    candidate_id: UUID,
    claim_token: UUID,
    reason: AiFailureReason,
) -> bool:
    result = await session.execute(
        MARK_FAILED,
        {"candidate_id": candidate_id, "claim_token": claim_token, "reason": reason},
    )
    return result.first() is not None


# One conditional update (section 3, "Re-evaluate request"): only from `evaluated` or
# `failed`, and below the limit of successful evaluations. A second click waits for
# the row lock, then finds `processing` and changes nothing (S5-B13, S5-B14, S5-AC17).
REQUEST_RE_EVALUATION = text(
    """
    UPDATE candidates AS c
    SET status = 'processing',
        processing_started_at = now(),
        claim_token = NULL,
        claimed_at = NULL
    WHERE c.id = :candidate_id
      AND c.role_id = :role_id
      AND c.status IN ('evaluated', 'failed')
      AND (SELECT count(*) FROM evaluations AS e WHERE e.candidate_id = c.id)
          < :max_evaluations
    RETURNING c.id
    """
)


async def request_re_evaluation(
    session: AsyncSession, role_id: UUID, candidate_id: UUID, max_evaluations: int
) -> bool:
    result = await session.execute(
        REQUEST_RE_EVALUATION,
        {
            "candidate_id": candidate_id,
            "role_id": role_id,
            "max_evaluations": max_evaluations,
        },
    )
    return result.first() is not None
