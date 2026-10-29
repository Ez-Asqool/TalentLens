"""The rules of Spec 7. One read-only transaction per comparison.

The comparison never changes data and never starts an evaluation (S7-B9). The ids are
checked again on every request (S7-B10). Ownership (S7-B11, option C of the Spec 7
plan, where "another user's role" in S7-AC13 is the role in the address):
- a role or version that is missing or not the user's gives Not found, through
  `history.service.find_owned_version`;
- an id that is one of the user's candidates but has no evaluation made with this
  version (another role, or another version only) gives Not found;
- an id that is none of the user's candidates (deleted, another user's, never existed)
  is removed from the comparison and reported by id only, so a deleted id and another
  user's look the same (S7-AC12, S1-B6).
"""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.candidates import service as candidates_service
from app.compare import queries
from app.compare.queries import ComparedEvaluation
from app.compare.schemas import (
    ComparisonColumnResponse,
    ComparisonResponse,
    ComparisonStatus,
    RemovedCandidateResponse,
)
from app.compare.validation import validate_candidate_ids
from app.core.constants import MIN_COMPARE_CANDIDATES
from app.core.errors import NotFoundError
from app.history import service as history_service


async def compare_candidates(
    session: AsyncSession,
    user_id: UUID,
    role_id: UUID,
    version_number: int,
    raw_candidate_ids: list[str],
) -> ComparisonResponse:
    candidate_ids = validate_candidate_ids(raw_candidate_ids)
    async with session.begin():
        role, version = await history_service.find_owned_version(
            session, user_id, role_id, version_number
        )
        compared_evaluations = await queries.list_compared_evaluations(
            session, role.id, version.id, candidate_ids
        )
        found = {compared.candidate_id: compared for compared in compared_evaluations}
        missing = [
            candidate_id for candidate_id in candidate_ids if candidate_id not in found
        ]
        if missing and await queries.find_owned_candidate_ids(
            session, user_id, missing
        ):
            raise NotFoundError()
    # Selection order, never a ranking (S7-B6, S7-B8).
    columns = [
        found[candidate_id] for candidate_id in candidate_ids if candidate_id in found
    ]
    status: ComparisonStatus
    if len(columns) < MIN_COMPARE_CANDIDATES:
        # A message instead of a comparison (S7-B10).
        columns = []
        status = "too_few_left"
    else:
        status = "ready"
    return ComparisonResponse(
        role_title=role.title,
        version_number=version.version_number,
        status=status,
        candidates=[
            column_response(compared, version.version_number) for compared in columns
        ],
        removed=[
            RemovedCandidateResponse(candidate_id=candidate_id)
            for candidate_id in missing
        ],
    )


def column_response(
    compared: ComparedEvaluation, version_number: int
) -> ComparisonColumnResponse:
    return ComparisonColumnResponse(
        candidate_id=compared.candidate_id,
        evaluation_id=compared.evaluation_id,
        name=compared.name,
        email=compared.email,
        score=compared.score,
        fit_label=candidates_service.fit_label_for_score(compared.score),
        estimated_years=compared.estimated_years,
        evaluated_at=compared.created_at,
        summary=compared.summary,
        strengths=compared.strengths,
        gaps=compared.gaps,
        interview_focus=compared.interview_focus,
        newer_version=compared.latest_version
        if compared.latest_version > version_number
        else None,
    )
