"""Request and response shapes of the roles endpoints (Spec 2).

The request models check types only (strict: no "5" for 5, no true for 1). The rules
of the Spec 2 validation table are applied by `validation.py`, so every broken rule is
reported with its own field path and rule code.
"""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, StrictBool, StrictInt, StrictStr

from app.core.constants import DEFAULT_MAX_APPLICATIONS

RoleStatus = Literal["accepting", "disabled", "full"]


class RequestModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CustomCriterionInput(RequestModel):
    name: StrictStr
    description: StrictStr


class RoleInput(RequestModel):
    """The fields of the role form (S2 Input)."""

    title: StrictStr
    description: StrictStr
    required_skills: list[StrictStr]
    preferred_skills: list[StrictStr] = []
    minimum_years: StrictInt | None = None
    custom_criteria: list[CustomCriterionInput] = []
    max_applications: StrictInt = DEFAULT_MAX_APPLICATIONS


class RoleUpdate(RoleInput):
    # The edit form sends every field it shows, and the revision it loaded (S2-B12).
    max_applications: StrictInt
    edit_revision: StrictInt


class AcceptingApplicationsUpdate(RequestModel):
    accepting_applications: StrictBool


class CustomCriterion(BaseModel):
    name: str
    description: str


class RoleSummaryResponse(BaseModel):
    """One dashboard row (S2-B1)."""

    id: UUID
    title: str
    created_at: datetime
    status: RoleStatus
    candidate_count: int
    max_applications: int
    # Shown as "N left" only for an Accepting role close to its maximum; else null.
    applications_left: int | None
    # The dashboard's Copy link builds the public link from it (S2-B20, D-68).
    public_token: str


class RoleListResponse(BaseModel):
    roles: list[RoleSummaryResponse]


class RoleDetailResponse(BaseModel):
    """The role page and the edit form (S2 Output)."""

    id: UUID
    title: str
    description: str
    required_skills: list[str]
    preferred_skills: list[str]
    minimum_years: int | None
    custom_criteria: list[CustomCriterion]
    max_applications: int
    accepting_applications: bool
    status: RoleStatus
    candidate_count: int
    public_token: str
    current_version: int
    edit_revision: int
    created_at: datetime


class RoleDeletedResponse(BaseModel):
    deleted_candidates: int
