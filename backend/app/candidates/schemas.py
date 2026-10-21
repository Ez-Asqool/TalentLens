"""Request and response shapes of the candidate endpoints (Spec 4).

The list query is read as plain text, so every broken filter rule is reported by
`validation.py` with its own field and rule code (S4-B17).
"""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict

CandidateStatus = Literal["processing", "evaluated", "failed"]
# Codes of "Strong match", "Possible match", "Weak match"; derived, never stored (D-22).
FitLabel = Literal["strong", "possible", "weak"]
SortOrder = Literal["newest", "score_desc", "score_asc"]
CvLinkPurpose = Literal["view", "download"]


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


class CvLinkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    # "view" opens the PDF in the browser; "download" sends it as a named attachment.
    purpose: CvLinkPurpose


class CvLinkResponse(BaseModel):
    """A short-lived signed link; created on every request, never stored (S4-B23)."""

    url: str
    expires_at: datetime
