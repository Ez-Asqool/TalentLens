"""Response shapes of the comparison endpoint (Spec 7).

Read only (S7-B9). The columns follow the selection order and carry no rank, best
marker, or sort of any kind (S7-B8). No response contains the model or the prompt
version of an evaluation (S5-AC25).
"""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel

from app.candidates.schemas import FitLabel

# "too_few_left": fewer than MIN_COMPARE_CANDIDATES remain after the removals, so the
# popup shows a message instead of a comparison (S7-B10).
ComparisonStatus = Literal["ready", "too_few_left"]


class ComparisonColumnResponse(BaseModel):
    """One candidate: their latest evaluation made with the version (S7-B6, S7-E3)."""

    candidate_id: UUID
    # With candidate_id, the address of the evaluation page (S7-B7).
    evaluation_id: UUID
    name: str
    email: str
    score: int
    fit_label: FitLabel
    # An AI estimate; empty when it could not be determined (S7-E10).
    estimated_years: int | None
    evaluated_at: datetime
    summary: str
    strengths: list[str]
    # Empty when the AI found no gap (S7-E9).
    gaps: list[str]
    interview_focus: list[str]
    # The version of the candidate's overall latest evaluation when it is newer than
    # this one, for "Newer evaluation exists (version N)" (S7-B7); else empty.
    newer_version: int | None


class RemovedCandidateResponse(BaseModel):
    """A requested id that is none of the user's candidates any more: deleted, another
    user's, or never existed. Only the id, so nothing is revealed (S7-B10, S1-B6)."""

    candidate_id: UUID


class ComparisonResponse(BaseModel):
    role_title: str
    version_number: int
    status: ComparisonStatus
    # In the order of the request; empty when the status is "too_few_left".
    candidates: list[ComparisonColumnResponse]
    # In the order of the request.
    removed: list[RemovedCandidateResponse]
