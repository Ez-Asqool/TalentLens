"""The rules of Spec 4. Each public function is one transaction, committed here.

Ownership: the role is found through `roles.service.get_owned_role`, which gives the
same Not found for a missing role and someone else's; the candidate is then looked up
inside that role, so a missing candidate and another user's look the same (S4-B11).
"""

import logging
import math
import unicodedata
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.candidates import queries
from app.candidates.queries import CandidateRecord, LatestEvaluation
from app.candidates.schemas import (
    CandidateDetailResponse,
    CandidateListQuery,
    CandidateListResponse,
    CandidateRowResponse,
    CvLinkPurpose,
    CvLinkResponse,
    EvaluationResponse,
    FitLabel,
    LastFailureResponse,
    ScoreRange,
)
from app.candidates.validation import CandidateListRequest, validate_list_query
from app.core import file_cleanup
from app.core.constants import (
    CANDIDATES_PAGE_SIZE,
    CV_LINK_EXPIRY_MINUTES,
    FIT_POSSIBLE_MIN_SCORE,
    FIT_STRONG_MIN_SCORE,
    MAX_EVALUATIONS_PER_CANDIDATE,
    MAX_SCORE,
    MIN_SCORE,
)
from app.core.errors import CvUnavailableError, NotFoundError, ServiceUnavailableError
from app.integrations.storage import CvStorage, StorageError, StorageFileMissingError
from app.roles import service as roles_service
from app.roles.models import Role

logger = logging.getLogger(__name__)

SECONDS_PER_MINUTE = 60
CV_FILE_PREFIX = "CV"
CV_FILE_EXTENSION = ".pdf"
# Latin letters that Unicode does not split into a base letter and an accent.
LETTERS_WITHOUT_DECOMPOSITION = str.maketrans(
    {
        "ß": "ss",
        "æ": "ae",
        "Æ": "AE",
        "œ": "oe",
        "Œ": "OE",
        "ø": "o",
        "Ø": "O",
        "ł": "l",
        "Ł": "L",
        "đ": "d",
        "Đ": "D",
        "ð": "d",
        "Ð": "D",
        "þ": "th",
        "Þ": "Th",
        "ı": "i",
    }
)


# --- Fit label (Spec 5 Output, D-22); public, so later specs use the same rule -------


def fit_label_for_score(score: int) -> FitLabel:
    if score >= FIT_STRONG_MIN_SCORE:
        return "strong"
    if score >= FIT_POSSIBLE_MIN_SCORE:
        return "possible"
    return "weak"


def score_range_for_fit_label(label: FitLabel) -> ScoreRange:
    """The fit label filter is a filter on the score (architecture.md section 5)."""
    if label == "strong":
        return ScoreRange(FIT_STRONG_MIN_SCORE, MAX_SCORE)
    if label == "possible":
        return ScoreRange(FIT_POSSIBLE_MIN_SCORE, FIT_STRONG_MIN_SCORE - 1)
    return ScoreRange(MIN_SCORE, FIT_POSSIBLE_MIN_SCORE - 1)


# --- List ----------------------------------------------------------------------------


def validate_evaluation_filters(
    *,
    fit: str | None,
    score_min: str | None,
    score_max: str | None,
    years_min: str | None,
    years_max: str | None,
    sort: str | None,
    page: str | None,
) -> CandidateListRequest:
    """The filter, sort, and page rules of the list without the status filter, with
    the same rule codes.
    Public: the candidates of a criteria version use them (S6-B7 to S6-B9)."""
    return validate_list_query(
        CandidateListQuery(
            fit=fit,
            score_min=score_min,
            score_max=score_max,
            years_min=years_min,
            years_max=years_max,
            sort=sort,
            page=page,
        )
    )


def page_count(matching_count: int) -> int:
    """At least one page, also when nothing matches."""
    return max(1, math.ceil(matching_count / CANDIDATES_PAGE_SIZE))


async def list_candidates(
    session: AsyncSession, user_id: UUID, role_id: UUID, query: CandidateListQuery
) -> CandidateListResponse:
    """One page of the role's candidates (S4-B1, S4-B13 to S4-B22). A page beyond the
    last gives the last page (S4-E16)."""
    request = validate_list_query(query)
    filters = request.filters
    fit_range = (
        None
        if filters.fit_label is None
        else score_range_for_fit_label(filters.fit_label)
    )
    async with session.begin():
        role, _ = await roles_service.get_owned_role(session, user_id, role_id)
        total_count = await roles_service.candidate_count(session, role.id)
        matching_count = await queries.count_matching(
            session, role.id, filters, fit_range
        )
        pages = page_count(matching_count)
        page = min(request.page, pages)
        rows = await queries.list_page(
            session,
            role.id,
            filters,
            fit_range,
            request.sort,
            offset=(page - 1) * CANDIDATES_PAGE_SIZE,
            limit=CANDIDATES_PAGE_SIZE,
        )
    return CandidateListResponse(
        candidates=[
            CandidateRowResponse(
                id=row.id,
                name=row.name,
                email=row.email,
                applied_at=row.created_at,
                status=row.status,
                score=row.score,
                fit_label=None if row.score is None else fit_label_for_score(row.score),
                estimated_years=row.estimated_years,
            )
            for row in rows
        ],
        page=page,
        page_count=pages,
        page_size=CANDIDATES_PAGE_SIZE,
        matching_count=matching_count,
        total_count=total_count,
    )


# --- Details and the CV link -----------------------------------------------------


def cv_file_name(candidate_name: str) -> str:
    """For example "CV - Jane Doe.pdf": accents folded to plain letters, and only letters, spaces,
    and hyphens kept, so the name is safe in a download header (architecture.md
    section 6)."""
    folded = unicodedata.normalize(
        "NFKD", candidate_name.translate(LETTERS_WITHOUT_DECOMPOSITION)
    )
    kept = "".join(
        character
        for character in folded
        if (character.isascii() and character.isalpha()) or character in " -"
    )
    words = " ".join(kept.split())
    if not words:
        return f"{CV_FILE_PREFIX}{CV_FILE_EXTENSION}"
    return f"{CV_FILE_PREFIX} - {words}{CV_FILE_EXTENSION}"


async def find_owned_candidate(
    session: AsyncSession, user_id: UUID, role_id: UUID, candidate_id: UUID
) -> tuple[Role, CandidateRecord]:
    """The role and the candidate, or Not found (S4-B11, S4-E2). Public: Spec 5 uses
    the same check."""
    role, _ = await roles_service.get_owned_role(session, user_id, role_id)
    found = await queries.find_candidate(session, role.id, candidate_id)
    if found is None:
        raise NotFoundError()
    return role, found


async def get_candidate(
    session: AsyncSession, user_id: UUID, role_id: UUID, candidate_id: UUID
) -> CandidateDetailResponse:
    async with session.begin():
        role, found = await find_owned_candidate(
            session, user_id, role_id, candidate_id
        )
        latest = await queries.find_latest_evaluation(session, found.id)
        evaluation_count = await queries.count_evaluations(session, found.id)
    return CandidateDetailResponse(
        id=found.id,
        role_title=role.title,
        name=found.name,
        email=found.email,
        applied_at=found.created_at,
        status=found.status,
        consent_at=found.consent_at,
        consent_text_version=found.consent_text_version,
        cv_text=found.cv_text,
        cv_file_name=cv_file_name(found.name),
        evaluation=None
        if latest is None
        else evaluation_response(latest, role.current_version),
        # A run with an earlier result is a re-evaluation (S5-B12).
        re_evaluation_running=found.status == "processing" and latest is not None,
        evaluation_limit_reached=evaluation_count >= MAX_EVALUATIONS_PER_CANDIDATE,
        last_failure=last_failure_response(found),
    )


def evaluation_response(
    latest: LatestEvaluation, current_version: int
) -> EvaluationResponse:
    return EvaluationResponse(
        score=latest.score,
        fit_label=fit_label_for_score(latest.score),
        summary=latest.summary,
        strengths=latest.strengths,
        gaps=latest.gaps,
        interview_focus=latest.interview_focus,
        estimated_years=latest.estimated_years,
        criteria_version=latest.version_number,
        evaluated_at=latest.created_at,
        text_truncated=latest.text_truncated,
        criteria_outdated=latest.version_number < current_version,
    )


def last_failure_response(found: CandidateRecord) -> LastFailureResponse | None:
    if found.failure_reason is None or found.failed_at is None:
        return None
    return LastFailureResponse(reason=found.failure_reason, failed_at=found.failed_at)


async def create_cv_link(
    session: AsyncSession,
    storage: CvStorage,
    user_id: UUID,
    role_id: UUID,
    candidate_id: UUID,
    purpose: CvLinkPurpose,
) -> CvLinkResponse:
    """A signed link valid for CV_LINK_EXPIRY_MINUTES, created after the ownership
    check on every request and never stored or logged (S4-B5, S4-B23, D-27)."""
    async with session.begin():
        _, found = await find_owned_candidate(session, user_id, role_id, candidate_id)
    lifetime = timedelta(minutes=CV_LINK_EXPIRY_MINUTES)
    # Taken before the link is made, so the link never outlives the stated time.
    expires_at = datetime.now(UTC) + lifetime
    download_name = cv_file_name(found.name) if purpose == "download" else None
    try:
        url = await storage.create_signed_url(
            found.cv_path, CV_LINK_EXPIRY_MINUTES * SECONDS_PER_MINUTE, download_name
        )
    except StorageFileMissingError:
        logger.warning("candidates: cv file missing, candidate %s", found.id)
        raise CvUnavailableError() from None
    except StorageError as error:
        logger.warning("candidates: cv link failed (%s), candidate %s", error, found.id)
        raise ServiceUnavailableError() from None
    return CvLinkResponse(url=url, expires_at=expires_at)


# --- Delete ----------------------------------------------------------------------


async def delete_candidate(
    session: AsyncSession,
    storage: CvStorage,
    user_id: UUID,
    role_id: UUID,
    candidate_id: UUID,
) -> None:
    """Delete the candidate in any status, with its evaluations (cascade), in one
    transaction; the CV path is copied into file_cleanup in the same transaction and
    the file is removed after the commit. A file that cannot be removed is left for
    the cleaner and is never reachable (S4-B8 to S4-B10, S4-E5).

    A running evaluation finds no row afterwards: its guarded final write changes
    nothing, and the evaluations foreign key refuses an insert (S4-B10, S5-B18)."""
    async with session.begin():
        role, _ = await roles_service.get_owned_role(session, user_id, role_id)
        if not await queries.lock_candidate(session, role.id, candidate_id):
            raise NotFoundError()
        paths = await file_cleanup.queue_candidate_file(session, candidate_id)
        await queries.delete_candidate(session, role.id, candidate_id)
    await file_cleanup.remove_files_now(session, storage, paths)
