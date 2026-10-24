"""Error responses. Every error body has the shape {"error": {"code", "message"}} (D-44).

A validation error adds an optional "fields" list of {"field", "rule"} items: the path
of the field and the code of the broken rule, never the submitted value
(architecture.md section 4). Messages are generic: no internal details, stack traces,
or provider text (NFR-26).
"""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, ClassVar

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.constants import (
    MAX_CV_PAGES,
    MAX_CV_SIZE_MB,
    MAX_EVALUATIONS_PER_CANDIDATE,
)


@dataclass(frozen=True)
class FieldError:
    field: str
    rule: str


class ApiError(Exception):
    status_code: ClassVar[int]
    code: ClassVar[str]
    message: ClassVar[str]
    headers: ClassVar[dict[str, str] | None] = None

    def __init__(self, fields: Sequence[FieldError] = ()) -> None:
        super().__init__(self.code)
        self.fields = list(fields)


class NotAuthenticatedError(ApiError):
    """Missing, expired, tampered, or invalid token (S1-B9)."""

    status_code = status.HTTP_401_UNAUTHORIZED
    code = "not_authenticated"
    message = "Not authenticated."
    headers: ClassVar[dict[str, str] | None] = {"WWW-Authenticate": "Bearer"}


class ServiceUnavailableError(ApiError):
    """A service we depend on cannot be reached and there is nothing to fall back on."""

    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    code = "service_unavailable"
    message = "The service is temporarily unavailable. Please try again later."


class NotFoundError(ApiError):
    """A resource that does not exist, or that belongs to someone else (S1-B6)."""

    status_code = status.HTTP_404_NOT_FOUND
    code = "not_found"
    message = "Not found."


class ValidationFailedError(ApiError):
    """One or more fields break a rule of the spec; `fields` says which."""

    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT
    code = "validation_failed"
    message = "Some fields are not valid."


class EditConflictError(ApiError):
    """The edited fields changed since the form was loaded (S2-B12)."""

    status_code = status.HTTP_409_CONFLICT
    code = "edit_conflict"
    message = "This role changed since you opened it. Reload to continue."


class RoleLimitReachedError(ApiError):
    """The user already has the maximum number of roles (S2-B3)."""

    status_code = status.HTTP_409_CONFLICT
    code = "role_limit_reached"
    message = "You have reached the maximum number of roles."


INTERNAL_ERROR_CODE = "internal_error"
INTERNAL_ERROR_MESSAGE = "Something went wrong. Please try again."


class InternalError(ApiError):
    """A known failure with nothing to tell the user but the generic message (NFR-26)."""

    status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
    code = INTERNAL_ERROR_CODE
    message = INTERNAL_ERROR_MESSAGE


# --- Spec 3: the public application form --------------------------------------------


class RateLimitedError(ApiError):
    """Too many application attempts from one address in the last hour (S3-B1)."""

    status_code = status.HTTP_429_TOO_MANY_REQUESTS
    code = "rate_limited"
    message = "Too many attempts. Try again later."


class RoleClosedError(ApiError):
    """The closed page: unknown or old token, deleted, disabled, or full role. One body
    for every case, with no role title (specs Terms, S3-B3)."""

    status_code = status.HTTP_404_NOT_FOUND
    code = "role_closed"
    message = "This role is not accepting applications."


class CvError(ApiError):
    """A problem with the CV file; each has its own code so the form can show the
    matching message (S3-B5). No message names the file."""

    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT


class CvMissingError(CvError):
    code = "cv_missing"
    message = "Choose your CV as a PDF."


class CvTooManyFilesError(CvError):
    code = "cv_too_many_files"
    message = "Only one file is allowed. Please upload a single PDF."


class CvTooLargeError(CvError):
    status_code = status.HTTP_413_CONTENT_TOO_LARGE
    code = "cv_too_large"
    message = (
        f"Your CV is larger than {MAX_CV_SIZE_MB} MB. "
        f"Please choose a PDF of {MAX_CV_SIZE_MB} MB or less."
    )


class CvNotPdfError(CvError):
    code = "cv_not_pdf"
    message = "This file isn’t a PDF. Please choose your CV as a PDF file."


class CvProtectedOrDamagedError(CvError):
    code = "cv_protected_or_damaged"
    message = (
        "This PDF couldn’t be opened. It may be password-protected or damaged. "
        "Please upload a PDF without a password."
    )


class CvTooManyPagesError(CvError):
    code = "cv_too_many_pages"
    message = (
        f"Your CV has more than {MAX_CV_PAGES} pages. "
        f"Please upload a PDF of {MAX_CV_PAGES} pages or fewer."
    )


class CvTooLittleTextError(CvError):
    code = "cv_too_little_text"
    message = (
        "This PDF doesn’t have enough readable text. It may be a scan or a photo. "
        "Please upload a text-based PDF, for example one saved from a word processor."
    )


class CvUnreadableError(CvError):
    """Processing did not finish within PDF_PROCESSING_TIMEOUT_SECONDS (S3-E8)."""

    code = "cv_unreadable"
    message = (
        "Your CV could not be read. Please submit again, or upload a simpler "
        "version of the PDF."
    )


class CvNotEnglishError(CvError):
    code = "cv_not_english"
    message = "Only English CVs are accepted. Please upload your CV in English."


# --- Spec 4: candidates (recruiter view) ---------------------------------------------


class CvUnavailableError(ApiError):
    """The candidate exists and is the user's, but the CV file is not in storage
    (S4-E4). Only reached after the ownership check, so it reveals nothing."""

    status_code = status.HTTP_404_NOT_FOUND
    code = "cv_unavailable"
    message = "The CV file is unavailable."


# --- Spec 5: evaluation ----------------------------------------------------------------


class EvaluationRunningError(ApiError):
    """Re-evaluate while the candidate is `processing` (S5-B13). The double click lands
    here and starts nothing (S5-AC17)."""

    status_code = status.HTTP_409_CONFLICT
    code = "evaluation_running"
    message = "An evaluation is already running for this candidate."


class EvaluationLimitReachedError(ApiError):
    """The candidate has MAX_EVALUATIONS_PER_CANDIDATE successful evaluations (S5-B14)."""

    status_code = status.HTTP_409_CONFLICT
    code = "evaluation_limit_reached"
    message = (
        f"This candidate has reached the limit of {MAX_EVALUATIONS_PER_CANDIDATE} "
        "evaluations."
    )


# FastAPI's error type for a missing value; every other type is reported as "invalid".
MISSING_VALUE_TYPE = "missing"


def error_body(
    code: str, message: str, fields: Sequence[FieldError] = ()
) -> dict[str, Any]:
    error: dict[str, Any] = {"code": code, "message": message}
    if fields:
        error["fields"] = [{"field": item.field, "rule": item.rule} for item in fields]
    return {"error": error}


async def handle_api_error(request: Request, error: ApiError) -> JSONResponse:
    return JSONResponse(
        status_code=error.status_code,
        content=error_body(error.code, error.message, error.fields),
        headers=error.headers,
    )


def field_errors_from_request(error: RequestValidationError) -> list[FieldError]:
    """FastAPI's request errors as field paths and rules, without the input values."""
    field_errors = []
    for detail in error.errors():
        # The first location item is where the value came from ("body", "path", ...).
        path = ".".join(str(part) for part in detail["loc"][1:])
        rule = "required" if detail["type"] == MISSING_VALUE_TYPE else "invalid"
        field_errors.append(FieldError(field=path or "body", rule=rule))
    return field_errors


async def handle_request_validation_error(
    request: Request, error: RequestValidationError
) -> JSONResponse:
    # Replaces FastAPI's default {"detail": ...} body, which repeats the input.
    return await handle_api_error(
        request, ValidationFailedError(field_errors_from_request(error))
    )


async def handle_unexpected_error(request: Request, error: Exception) -> JSONResponse:
    # Starlette re-raises the exception after this response is sent, so the server
    # still logs it; logging it here as well would duplicate it.
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=error_body(INTERNAL_ERROR_CODE, INTERNAL_ERROR_MESSAGE),
    )


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(ApiError, handle_api_error)
    app.add_exception_handler(RequestValidationError, handle_request_validation_error)
    app.add_exception_handler(Exception, handle_unexpected_error)
