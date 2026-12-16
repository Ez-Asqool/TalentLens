"""The rules of Spec 3, in the order of architecture.md section 9:

1. rate limit (before the body is read)     5. CV checks
2. honeypot                                 6. duplicate email, quick check
3. role lookup (closed page)                7. store the CV file
4. field validation                         8. final atomic step, then the answer

Every database step is a short transaction of its own, committed here; no transaction
stays open while the PDF is read or the file is uploaded. The evaluation is not
started here: the candidate waits as `processing` (S3-B9; the queue is Spec 5).
"""

import asyncio
import logging
from datetime import UTC, datetime, timedelta
from enum import Enum, auto
from uuid import UUID, uuid4

from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.applications import queries
from app.applications.form_reading import ApplicationForm
from app.applications.models import Candidate
from app.applications.rate_limit import RateLimiter
from app.applications.schemas import PublicRoleResponse
from app.applications.validation import ApplicantDetails, validate_applicant
from app.core import file_cleanup
from app.core.config import get_settings
from app.core.constants import (
    MAX_CV_PAGES,
    MAX_CV_SIZE_BYTES,
    MIN_ENGLISH_CONFIDENCE,
    MIN_EXTRACTED_TEXT_LENGTH,
    PDF_PROCESSING_TIMEOUT_SECONDS,
)
from app.core.errors import (
    CvError,
    CvMissingError,
    CvNotEnglishError,
    CvNotPdfError,
    CvProtectedOrDamagedError,
    CvTooLargeError,
    CvTooLittleTextError,
    CvTooManyFilesError,
    CvTooManyPagesError,
    CvUnreadableError,
    FieldError,
    InternalError,
    RateLimitedError,
    RoleClosedError,
    ServiceUnavailableError,
    ValidationFailedError,
)
from app.integrations.language import LanguageCheckError, english_confidence
from app.integrations.pdf_reader import PdfProblem, PdfRejectedError, read_pdf
from app.integrations.storage import CvStorage, StorageError, new_cv_path
from app.roles import service as roles_service
from app.roles.service import PublicRole

logger = logging.getLogger(__name__)

# The consent text the form shows; change this whenever that text changes (Terms,
# "Consent text version"). Owned by the backend: the request never sets it.
CONSENT_TEXT_VERSION = "2026-10-21"
# The hidden field people never see or fill (S3-B2). The name must stay neutral, with
# no word that autofill recognizes (url, website, company, address, phone, name, email,
# comment): browser autofill or a password manager filled the old name "website" for
# real candidates in production (D-91). Same name as HONEYPOT_FIELD in the frontend.
HONEYPOT_FIELD = "tl_ref_7"

CV_ERRORS: dict[PdfProblem, type[CvError]] = {
    PdfProblem.NOT_PDF: CvNotPdfError,
    PdfProblem.PROTECTED_OR_DAMAGED: CvProtectedOrDamagedError,
    PdfProblem.TOO_MANY_PAGES: CvTooManyPagesError,
    PdfProblem.TIMED_OUT: CvUnreadableError,
    PdfProblem.UNREADABLE: CvUnreadableError,
}


class FinalOutcome(Enum):
    STORED = auto()
    CLOSED = auto()
    DUPLICATE = auto()


def check_rate_limit(limiter: RateLimiter, address: str) -> None:
    """Every attempt counts, also the ones rejected later and honeypot hits (S3-B1)."""
    if not limiter.allow(address):
        raise RateLimitedError()


async def get_public_role(session: AsyncSession, token: str) -> PublicRoleResponse:
    role = await find_open_role(session, token)
    return PublicRoleResponse(title=role.title, description=role.description)


async def submit_application(
    session: AsyncSession, storage: CvStorage, token: str, form: ApplicationForm
) -> None:
    """Returns normally for every answer that looks like a success; raises the error
    of the first failing step otherwise."""
    if form.fields.get(HONEYPOT_FIELD, "").strip():
        # Fixed text only: no address, token, or field value (D-37, D-91).
        logger.info("application: honeypot filled, application discarded")
        return
    role = await find_open_role(session, token)
    if form.too_large:
        raise CvTooLargeError()
    applicant = validate_fields(form)
    cv_text = await check_cv(form)
    if await email_has_applied(session, role.id, applicant.email):
        return
    path = await store_cv(session, storage, role.id, form.cv or b"")
    await save_candidate(session, storage, token, role.id, applicant, path, cv_text)


async def find_open_role(session: AsyncSession, token: str) -> PublicRole:
    async with session.begin():
        role = await roles_service.find_accepting_role(session, token)
    if role is None:
        raise RoleClosedError()
    return role


def validate_fields(form: ApplicationForm) -> ApplicantDetails:
    if form.malformed:
        raise ValidationFailedError([FieldError(field="body", rule="invalid")])
    return validate_applicant(
        form.fields.get("name"), form.fields.get("email"), form.fields.get("consent")
    )


async def check_cv(form: ApplicationForm) -> str:
    """The CV checks of S3-B5 in the order of architecture.md section 7; returns the
    cleaned text."""
    if form.cv is None:
        raise CvMissingError()
    if form.file_count > 1:
        raise CvTooManyFilesError()
    if len(form.cv) > MAX_CV_SIZE_BYTES:
        raise CvTooLargeError()
    try:
        pdf = await read_pdf(form.cv, MAX_CV_PAGES, PDF_PROCESSING_TIMEOUT_SECONDS)
    except PdfRejectedError as rejection:
        raise CV_ERRORS[rejection.problem]() from None
    if len(pdf.text) < MIN_EXTRACTED_TEXT_LENGTH:
        raise CvTooLittleTextError()
    await check_english(pdf.text)
    return pdf.text


async def check_english(text: str) -> None:
    try:
        confidence = await asyncio.to_thread(english_confidence, text)
    except LanguageCheckError:
        # Never an acceptance, and not the candidate's fault (S3-E26, D-51).
        logger.warning("application: language check failed")
        raise InternalError() from None
    if confidence < MIN_ENGLISH_CONFIDENCE:
        raise CvNotEnglishError()


async def email_has_applied(session: AsyncSession, role_id: UUID, email: str) -> bool:
    """A shortcut only; the unique key in the final step is the guarantee (section 9)."""
    async with session.begin():
        return await queries.email_has_applied(session, role_id, email)


async def store_cv(
    session: AsyncSession, storage: CvStorage, role_id: UUID, content: bytes
) -> str:
    """Upload under a generated path. The cleanup row comes first, so a file left by a
    crash before the final step is removed later (architecture.md section 6)."""
    path = new_cv_path(role_id)
    grace = timedelta(minutes=get_settings().upload_grace_minutes)
    async with session.begin():
        file_cleanup.add_pending_upload(session, path, datetime.now(UTC) + grace)
    try:
        await storage.upload(path, content)
    except StorageError as error:
        logger.warning("application: upload failed (%s), role %s", error, role_id)
        raise ServiceUnavailableError() from None
    return path


async def save_candidate(
    session: AsyncSession,
    storage: CvStorage,
    token: str,
    role_id: UUID,
    applicant: ApplicantDetails,
    path: str,
    cv_text: str,
) -> None:
    """S3-B8: one transaction that locks the role, re-checks the link and the email,
    and inserts. Anything but a stored candidate removes the file at once."""
    try:
        outcome = await insert_candidate(
            session, token, role_id, applicant, path, cv_text
        )
    except IntegrityError:
        # The unique key on (role_id, email): a duplicate looks like a success.
        outcome = FinalOutcome.DUPLICATE
    except SQLAlchemyError as error:
        # S3-E16: no candidate, so the file goes; the candidate is asked to retry.
        logger.warning(
            "application: insert failed (%s), role %s", type(error).__name__, role_id
        )
        await file_cleanup.remove_files_now(session, storage, [path])
        raise InternalError() from None
    if outcome is FinalOutcome.STORED:
        return
    await file_cleanup.remove_files_now(session, storage, [path])
    if outcome is FinalOutcome.CLOSED:
        raise RoleClosedError()


async def insert_candidate(
    session: AsyncSession,
    token: str,
    role_id: UUID,
    applicant: ApplicantDetails,
    path: str,
    cv_text: str,
) -> FinalOutcome:
    async with session.begin():
        if not await roles_service.lock_accepting_role(session, role_id, token):
            return FinalOutcome.CLOSED
        if await queries.email_has_applied(session, role_id, applicant.email):
            return FinalOutcome.DUPLICATE
        await queries.add_candidate(
            session,
            Candidate(
                id=uuid4(),
                role_id=role_id,
                name=applicant.name,
                email=applicant.email,
                consent_at=datetime.now(UTC),
                consent_text_version=CONSENT_TEXT_VERSION,
                cv_path=path,
                cv_text=cv_text,
            ),
        )
        await file_cleanup.forget(session, [path])
    return FinalOutcome.STORED
