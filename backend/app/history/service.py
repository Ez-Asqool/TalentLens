"""The rules of Spec 6. Each public function is one read-only transaction.

History never changes data and never starts an evaluation (S6-B14). Ownership: the
role is found through `roles.service.get_owned_role`, and a candidate through
`candidates.service.find_owned_candidate`, so a missing resource and another user's
give the same Not found (S6-B15).
"""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.candidates import service as candidates_service
from app.core.constants import CANDIDATES_PAGE_SIZE
from app.core.errors import NotFoundError
from app.history import queries
from app.history.queries import EvaluationFilters, VersionRecord
from app.history.schemas import (
    CandidateEvaluationListResponse,
    CandidateEvaluationResponse,
    CustomCriterionResponse,
    EvaluationDetailResponse,
    VersionCandidateRowResponse,
    VersionCandidatesQuery,
    VersionCandidatesResponse,
    VersionDetailResponse,
    VersionListResponse,
    VersionSummaryResponse,
)
from app.roles import service as roles_service
from app.roles.models import Role

# --- Versions (S6-B1 to S6-B3) -----------------------------------------------------


async def list_versions(
    session: AsyncSession, user_id: UUID, role_id: UUID
) -> VersionListResponse:
    async with session.begin():
        role, _ = await roles_service.get_owned_role(session, user_id, role_id)
        versions = await queries.list_versions(session, role.id)
    return VersionListResponse(
        role_title=role.title,
        current_version=role.current_version,
        versions=[
            VersionSummaryResponse(
                version_number=version.version_number,
                created_at=version.created_at,
                is_current=version.version_number == role.current_version,
                evaluated_candidate_count=version.evaluated_candidate_count,
            )
            for version in versions
        ],
    )


async def find_owned_version(
    session: AsyncSession, user_id: UUID, role_id: UUID, version_number: int
) -> tuple[Role, VersionRecord]:
    """The role and one of its versions, or Not found (S6-B15, S6-E9)."""
    role, _ = await roles_service.get_owned_role(session, user_id, role_id)
    version = await queries.find_version(session, role.id, version_number)
    if version is None:
        raise NotFoundError()
    return role, version


async def get_version(
    session: AsyncSession, user_id: UUID, role_id: UUID, version_number: int
) -> VersionDetailResponse:
    async with session.begin():
        role, version = await find_owned_version(
            session, user_id, role_id, version_number
        )
        evaluated_count = await queries.count_evaluated_candidates(session, version.id)
    criteria = version.criteria
    return VersionDetailResponse(
        role_title=role.title,
        version_number=version.version_number,
        created_at=version.created_at,
        is_current=version.version_number == role.current_version,
        evaluated_candidate_count=evaluated_count,
        description=version.description,
        required_skills=criteria["required_skills"],
        preferred_skills=criteria["preferred_skills"],
        minimum_years=criteria["minimum_years"],
        custom_criteria=[
            CustomCriterionResponse(**item) for item in criteria["custom_criteria"]
        ],
    )


# --- Candidates of a version (S6-B5 to S6-B9) --------------------------------------


async def list_version_candidates(
    session: AsyncSession,
    user_id: UUID,
    role_id: UUID,
    version_number: int,
    query: VersionCandidatesQuery,
) -> VersionCandidatesResponse:
    """One page of the candidates evaluated with the version. The Spec 4 rules and
    rule codes, without the status filter; a sent status is ignored (S6-B17). A page
    beyond the last gives the last page (S6-E10)."""
    request = candidates_service.validate_evaluation_filters(
        fit=query.fit,
        score_min=query.score_min,
        score_max=query.score_max,
        years_min=query.years_min,
        years_max=query.years_max,
        sort=query.sort,
        page=query.page,
    )
    filters = evaluation_filters(request)
    async with session.begin():
        role, version = await find_owned_version(
            session, user_id, role_id, version_number
        )
        total_count = await queries.count_evaluated_candidates(session, version.id)
        matching_count = await queries.count_version_candidates(
            session, role.id, version.id, filters
        )
        pages = candidates_service.page_count(matching_count)
        page = min(request.page, pages)
        rows = await queries.list_version_candidates(
            session,
            role.id,
            version.id,
            filters,
            request.sort,
            offset=(page - 1) * CANDIDATES_PAGE_SIZE,
            limit=CANDIDATES_PAGE_SIZE,
        )
    return VersionCandidatesResponse(
        candidates=[
            VersionCandidateRowResponse(
                candidate_id=row.candidate_id,
                evaluation_id=row.evaluation_id,
                name=row.name,
                email=row.email,
                score=row.score,
                fit_label=candidates_service.fit_label_for_score(row.score),
                estimated_years=row.estimated_years,
                evaluated_at=row.created_at,
                newer_version=row.latest_version
                if row.latest_version > version.version_number
                else None,
            )
            for row in rows
        ],
        page=page,
        page_count=pages,
        page_size=CANDIDATES_PAGE_SIZE,
        matching_count=matching_count,
        total_count=total_count,
    )


def evaluation_filters(
    request: candidates_service.CandidateListRequest,
) -> EvaluationFilters:
    """The fit label filter is a filter on the score (architecture.md section 5)."""
    filters = request.filters
    fit_range = None
    if filters.fit_label is not None:
        score_range = candidates_service.score_range_for_fit_label(filters.fit_label)
        fit_range = (score_range.minimum, score_range.maximum)
    return EvaluationFilters(
        fit_range=fit_range,
        score_min=filters.score_min,
        score_max=filters.score_max,
        years_min=filters.years_min,
        years_max=filters.years_max,
    )


# --- Evaluations of one candidate (S6-B11 to S6-B13) -------------------------------


async def list_candidate_evaluations(
    session: AsyncSession, user_id: UUID, role_id: UUID, candidate_id: UUID
) -> CandidateEvaluationListResponse:
    async with session.begin():
        _, found = await candidates_service.find_owned_candidate(
            session, user_id, role_id, candidate_id
        )
        evaluations = await queries.list_candidate_evaluations(session, found.id)
    return CandidateEvaluationListResponse(
        evaluations=[
            CandidateEvaluationResponse(
                id=item.id,
                evaluated_at=item.created_at,
                score=item.score,
                fit_label=candidates_service.fit_label_for_score(item.score),
                criteria_version=item.version_number,
                # Newest first, so the first row is the latest.
                is_latest=index == 0,
            )
            for index, item in enumerate(evaluations)
        ]
    )


async def get_evaluation(
    session: AsyncSession,
    user_id: UUID,
    role_id: UUID,
    candidate_id: UUID,
    evaluation_id: UUID,
) -> EvaluationDetailResponse:
    async with session.begin():
        role, found = await candidates_service.find_owned_candidate(
            session, user_id, role_id, candidate_id
        )
        stored = await queries.find_evaluation(
            session, role.id, found.id, evaluation_id
        )
        if stored is None:
            raise NotFoundError()
        latest_id = await queries.find_latest_evaluation_id(session, found.id)
    return EvaluationDetailResponse(
        id=stored.id,
        candidate_id=found.id,
        candidate_name=found.name,
        score=stored.score,
        fit_label=candidates_service.fit_label_for_score(stored.score),
        summary=stored.summary,
        strengths=stored.strengths,
        gaps=stored.gaps,
        interview_focus=stored.interview_focus,
        estimated_years=stored.estimated_years,
        criteria_version=stored.version_number,
        evaluated_at=stored.created_at,
        text_truncated=stored.text_truncated,
        # A title change never counts: the title is not part of a version (S5-AC27).
        criteria_outdated=stored.version_number < role.current_version,
        is_latest=stored.id == latest_id,
    )
