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
