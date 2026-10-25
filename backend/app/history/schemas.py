"""Request and response shapes of the History endpoints (Spec 6).

History is read only (S6-B14): every endpoint is a GET. No response contains the
model or the prompt version of an evaluation (S5-AC25, S6-AC15).
"""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.candidates.schemas import FitLabel


class VersionSummaryResponse(BaseModel):
    """One row of the versions list (S6-B1)."""

    version_number: int
    created_at: datetime
    # The latest version of the role.
    is_current: bool
    # Different candidates with at least one stored evaluation made with it.
    evaluated_candidate_count: int


class VersionListResponse(BaseModel):
    role_title: str
    current_version: int
    # Newest first, every version, no pagination (S6-E13).
    versions: list[VersionSummaryResponse]


class CustomCriterionResponse(BaseModel):
    name: str
    description: str


class VersionDetailResponse(BaseModel):
    """The version exactly as saved (S6-B2, S6-B3). The role title is context only:
    it is not part of a version."""

    role_title: str
    version_number: int
    created_at: datetime
    is_current: bool
    evaluated_candidate_count: int
    description: str
    required_skills: list[str]
    preferred_skills: list[str]
    minimum_years: int | None
    custom_criteria: list[CustomCriterionResponse]


class VersionCandidatesQuery(BaseModel):
    """The filters, sort, and page of the Spec 4 list as they arrive in the address,
    without the status filter (S6-B7 to S6-B9). A sent `status` is ignored (S6-B17)."""

    fit: str | None = None
    score_min: str | None = None
    score_max: str | None = None
    years_min: str | None = None
    years_max: str | None = None
    sort: str | None = None
    page: str | None = None


class VersionCandidateRowResponse(BaseModel):
    """The candidate's latest evaluation made with this version (S6-B5)."""

    candidate_id: UUID
    evaluation_id: UUID
    name: str
    email: str
    score: int
    fit_label: FitLabel
    # An AI estimate; empty when it could not be determined (S4-B16).
    estimated_years: int | None
    evaluated_at: datetime
    # The version of the candidate's overall latest evaluation when it is newer than
    # this one, for "Newer evaluation exists (version N)" (S6-B6); else empty.
    newer_version: int | None


class VersionCandidatesResponse(BaseModel):
    candidates: list[VersionCandidateRowResponse]
    # The page shown: the last page when the asked one is beyond it (S6-E10).
    page: int
    page_count: int
    page_size: int
    matching_count: int
    # Every candidate evaluated with this version, the count of the versions list.
    total_count: int


class CandidateEvaluationResponse(BaseModel):
    """One row of the candidate's Evaluations section (S6-B11)."""

    id: UUID
    evaluated_at: datetime
    score: int
    fit_label: FitLabel
    criteria_version: int
    is_latest: bool


class CandidateEvaluationListResponse(BaseModel):
    # Newest first; at most MAX_EVALUATIONS_PER_CANDIDATE, so no pagination.
    evaluations: list[CandidateEvaluationResponse]


class EvaluationDetailResponse(BaseModel):
    """The evaluation page (S6-B12, S6-B13): the full stored result of Spec 5 and its
    metadata."""

    id: UUID
    candidate_id: UUID
    candidate_name: str
    score: int
    fit_label: FitLabel
    summary: str
    strengths: list[str]
    gaps: list[str]
    interview_focus: list[str]
    estimated_years: int | None
    criteria_version: int
    evaluated_at: datetime
    text_truncated: bool
    # The role has a newer criteria version than the one used.
    criteria_outdated: bool
    # The candidate's newest evaluation.
    is_latest: bool
