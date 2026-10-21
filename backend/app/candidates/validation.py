"""The filter, sort, and page rules of the candidate list (S4-B14, S4-B17, S4-E16).

Every broken rule is reported with the name of its query field and a rule code:
`not_whole_number`, `out_of_range`, `min_above_max` (on the minimum field), and
`invalid` for an unknown status, fit label, or sort. A bad page is not an error: it
gives page 1.
"""

import re
import sys
from dataclasses import dataclass
from typing import cast, get_args

from app.candidates.schemas import (
    CandidateListQuery,
    CandidateStatus,
    FitLabel,
    SortOrder,
)
from app.core.constants import MAX_EXPERIENCE_YEARS, MAX_SCORE, MIN_SCORE
from app.core.errors import FieldError, ValidationFailedError

# The value of the "All" choice of the status and fit label selectors (S4-B14).
ALL = "all"
DEFAULT_SORT: SortOrder = "newest"
FIRST_PAGE = 1
MIN_YEARS = 0
# ASCII digits only: Python's \d also matches digits of other scripts.
WHOLE_NUMBER = re.compile(r"-?[0-9]+")
PAGE_NUMBER = re.compile(r"[0-9]+")


@dataclass(frozen=True)
class CandidateFilters:
    status: CandidateStatus | None = None
    fit_label: FitLabel | None = None
    score_min: int | None = None
    score_max: int | None = None
    years_min: int | None = None
    years_max: int | None = None


@dataclass(frozen=True)
class CandidateListRequest:
    filters: CandidateFilters
    sort: SortOrder
    page: int


def validate_list_query(query: CandidateListQuery) -> CandidateListRequest:
    errors: list[FieldError] = []
    status = choice(query.status, "status", get_args(CandidateStatus), errors)
    fit_label = choice(query.fit, "fit", get_args(FitLabel), errors)
    sort = choice(query.sort, "sort", get_args(SortOrder), errors) or DEFAULT_SORT
    score_min, score_max = number_range(
        query.score_min, query.score_max, "score", MIN_SCORE, MAX_SCORE, errors
    )
    years_min, years_max = number_range(
        query.years_min,
        query.years_max,
        "years",
        MIN_YEARS,
        MAX_EXPERIENCE_YEARS,
        errors,
    )
    if errors:
        raise ValidationFailedError(errors)
    filters = CandidateFilters(
        status=cast(CandidateStatus | None, status),
        fit_label=cast(FitLabel | None, fit_label),
        score_min=score_min,
        score_max=score_max,
        years_min=years_min,
        years_max=years_max,
    )
    return CandidateListRequest(
        filters=filters, sort=cast(SortOrder, sort), page=page_number(query.page)
    )


def choice(
    raw: str | None, field: str, allowed: tuple[str, ...], errors: list[FieldError]
) -> str | None:
    """One value of a fixed list; empty or "all" means no filter."""
    value = (raw or "").strip()
    if value in ("", ALL):
        return None
    if value not in allowed:
        errors.append(FieldError(field=field, rule="invalid"))
        return None
    return value


def number_range(
    raw_min: str | None,
    raw_max: str | None,
    name: str,
    lowest: int,
    highest: int,
    errors: list[FieldError],
) -> tuple[int | None, int | None]:
    minimum = whole_number(raw_min, f"{name}_min", lowest, highest, errors)
    maximum = whole_number(raw_max, f"{name}_max", lowest, highest, errors)
    if minimum is not None and maximum is not None and minimum > maximum:
        errors.append(FieldError(field=f"{name}_min", rule="min_above_max"))
    return minimum, maximum


def whole_number(
    raw: str | None,
    field: str,
    lowest: int,
    highest: int,
    errors: list[FieldError],
) -> int | None:
    value = (raw or "").strip()
    if value == "":
        return None
    if not WHOLE_NUMBER.fullmatch(value):
        errors.append(FieldError(field=field, rule="not_whole_number"))
        return None
    try:
        number = int(value)
    except ValueError:
        # Too many digits for Python to convert: far outside any range.
        number = None
    if number is None or not lowest <= number <= highest:
        errors.append(FieldError(field=field, rule="out_of_range"))
        return None
    return number


def page_number(raw: str | None) -> int:
    """A page that is not a whole number of at least 1 gives page 1; a page beyond
    the last is brought back to the last one by the service (S4-E16)."""
    value = (raw or "").strip()
    if not PAGE_NUMBER.fullmatch(value):
        return FIRST_PAGE
    try:
        return max(int(value), FIRST_PAGE)
    except ValueError:
        # Too many digits to convert: certainly beyond the last page.
        return sys.maxsize
