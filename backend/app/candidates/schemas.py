"""Request and response shapes of the candidate endpoints (Spec 4).

The list query is read as plain text, so every broken filter rule is reported by
`validation.py` with its own field and rule code (S4-B17).
"""

from dataclasses import dataclass
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict

CandidateStatus = Literal["processing", "evaluated", "failed"]
# Codes of "Strong match", "Possible match", "Weak match"; derived, never stored (D-22).
FitLabel = Literal["strong", "possible", "weak"]
SortOrder = Literal["newest", "score_desc", "score_asc"]
CvLinkPurpose = Literal["view", "download"]
# Codes of "AI service unavailable", "Could not produce a valid result", "Timed out"
# (S5-B8); the frontend shows the texts. Technical text never leaves the backend.
FailureReason = Literal["ai_unavailable", "invalid_result", "timed_out"]


@dataclass(frozen=True)
class ScoreRange:
    minimum: int
    maximum: int


class CandidateListQuery(BaseModel):
    """The filters, sort, and page as they arrive in the address (S4-B18)."""

    status: str | None = None
    fit: str | None = None
    score_min: str | None = None
    score_max: str | None = None
    years_min: str | None = None
    years_max: str | None = None
    sort: str | None = None
    page: str | None = None


class CandidateRowResponse(BaseModel):
    """One list row (S4-B2). Score, fit label, and years are empty unless the status
    is `evaluated` (S4-B15)."""

    id: UUID
    name: str
    email: str
    applied_at: datetime
    status: CandidateStatus
    score: int | None
    fit_label: FitLabel | None
    estimated_years: int | None


class CandidateListResponse(BaseModel):
    candidates: list[CandidateRowResponse]
    # The page shown: the last page when the asked one is beyond it (S4-E16).
    page: int
    page_count: int
    page_size: int
    # Candidates matching the filters (S4-B13).
    matching_count: int
    # Every candidate of the role, the count of the Spec 2 counter (S4-B3, S2-B16).
    total_count: int


class EvaluationResponse(BaseModel):
    """The latest evaluation (S5-B16): every field of the Spec 5 Output table except
    the model and the prompt version, which are never sent (S5-AC25)."""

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
    # The role has a newer criteria version than the one used; a title change never
    # counts, because the title is not part of a version (S5-AC21, S5-AC27).
    criteria_outdated: bool


class LastFailureResponse(BaseModel):
    """Stored until the next successful evaluation (S5-B8, S5-B12)."""

    reason: FailureReason
    failed_at: datetime


class CandidateDetailResponse(BaseModel):
    """The details page (S4-B4). The file name is built from the candidate's name,
    never from the uploaded file (architecture.md section 6)."""

    id: UUID
    role_title: str
    name: str
    email: str
    applied_at: datetime
    status: CandidateStatus
    consent_at: datetime
    consent_text_version: str
    cv_text: str
    cv_file_name: str
    # Spec 5. The latest evaluation is shown while a re-evaluation runs (S5-B12).
    evaluation: EvaluationResponse | None
    re_evaluation_running: bool
    evaluation_limit_reached: bool
    last_failure: LastFailureResponse | None


class CvLinkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    # "view" opens the PDF in the browser; "download" sends it as a named attachment.
    purpose: CvLinkPurpose


class CvLinkResponse(BaseModel):
    """A short-lived signed link; created on every request, never stored (S4-B23)."""

    url: str
    expires_at: datetime
