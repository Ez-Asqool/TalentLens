"""Rules of the candidate list that need no database: filter validation (S4-B17),
the page number (S4-E16), the fit label (D-22), and the download file name."""

import sys

import pytest

from app.candidates.cv_file_name import cv_file_name
from app.candidates.schemas import CandidateListQuery, ScoreRange
from app.candidates.service import (
    fit_label_for_score,
    page_count,
    score_range_for_fit_label,
)
from app.candidates.validation import CandidateFilters, validate_list_query
from app.core.constants import (
    CANDIDATES_PAGE_SIZE,
    FIT_POSSIBLE_MIN_SCORE,
    FIT_STRONG_MIN_SCORE,
    MAX_EXPERIENCE_YEARS,
    MAX_SCORE,
    MIN_SCORE,
)
from app.core.errors import FieldError, ValidationFailedError


def broken_rules(**query: str) -> list[FieldError]:
    with pytest.raises(ValidationFailedError) as raised:
        validate_list_query(CandidateListQuery(**query))
    return raised.value.fields


def test_no_query_lists_everything_newest_first_on_page_one() -> None:
    request = validate_list_query(CandidateListQuery())
    assert request.filters == CandidateFilters()
    assert request.sort == "newest"
    assert request.page == 1


def test_every_filter_and_sort_is_read() -> None:
    request = validate_list_query(
        CandidateListQuery(
            status="evaluated",
            fit="possible",
            score_min=" 50 ",
            score_max="74",
            years_min="0",
            years_max=str(MAX_EXPERIENCE_YEARS),
            sort="score_asc",
            page="3",
        )
    )
    assert request.filters == CandidateFilters(
        status="evaluated",
        fit_label="possible",
        score_min=50,
        score_max=74,
        years_min=0,
        years_max=MAX_EXPERIENCE_YEARS,
    )
    assert request.sort == "score_asc"
    assert request.page == 3


@pytest.mark.parametrize("value", ["", "all", " all "])
def test_all_and_empty_mean_no_filter(value: str) -> None:
    request = validate_list_query(CandidateListQuery(status=value, fit=value))
    assert request.filters == CandidateFilters()


@pytest.mark.parametrize(
    "value", ["4.5", "abc", "1e2", "5 5", "+5", "٥", "--1", "0x10"]
)
def test_a_number_that_is_not_whole_is_rejected(value: str) -> None:
    assert broken_rules(score_min=value) == [
        FieldError(field="score_min", rule="not_whole_number")
    ]


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("score_min", str(MIN_SCORE - 1)),
        ("score_max", str(MAX_SCORE + 1)),
        ("years_min", "-1"),
        ("years_max", str(MAX_EXPERIENCE_YEARS + 1)),
        ("score_max", "9" * 5000),
    ],
)
def test_a_number_out_of_range_is_rejected(field: str, value: str) -> None:
    assert broken_rules(**{field: value}) == [
        FieldError(field=field, rule="out_of_range")
    ]


def test_range_limits_themselves_are_accepted() -> None:
    request = validate_list_query(
        CandidateListQuery(
            score_min=str(MIN_SCORE),
            score_max=str(MAX_SCORE),
            years_min="0",
            years_max=str(MAX_EXPERIENCE_YEARS),
        )
    )
    assert request.filters.score_max == MAX_SCORE
    assert request.filters.years_max == MAX_EXPERIENCE_YEARS


def test_minimum_above_maximum_is_reported_on_the_minimum() -> None:
    assert broken_rules(
        score_min="80", score_max="60", years_min="10", years_max="5"
    ) == [
        FieldError(field="score_min", rule="min_above_max"),
        FieldError(field="years_min", rule="min_above_max"),
    ]


def test_equal_minimum_and_maximum_are_accepted() -> None:
    request = validate_list_query(CandidateListQuery(score_min="60", score_max="60"))
    assert request.filters.score_min == request.filters.score_max == 60


def test_unknown_choices_are_rejected_together_with_number_errors() -> None:
    assert broken_rules(status="hired", fit="best", sort="name", years_min="x") == [
        FieldError(field="status", rule="invalid"),
        FieldError(field="fit", rule="invalid"),
        FieldError(field="sort", rule="invalid"),
        FieldError(field="years_min", rule="not_whole_number"),
    ]


@pytest.mark.parametrize("value", ["", "0", "-2", "abc", "1.5", "٣"])
def test_an_invalid_page_gives_page_one(value: str) -> None:
    assert validate_list_query(CandidateListQuery(page=value)).page == 1


def test_a_page_too_large_to_convert_counts_as_beyond_the_last() -> None:
    assert validate_list_query(CandidateListQuery(page="9" * 5000)).page == sys.maxsize


def test_page_count_is_at_least_one() -> None:
    assert page_count(0) == 1
    assert page_count(CANDIDATES_PAGE_SIZE) == 1
    assert page_count(CANDIDATES_PAGE_SIZE + 1) == 2


@pytest.mark.parametrize(
    ("score", "label"),
    [
        (MIN_SCORE, "weak"),
        (FIT_POSSIBLE_MIN_SCORE - 1, "weak"),
        (FIT_POSSIBLE_MIN_SCORE, "possible"),
        (FIT_STRONG_MIN_SCORE - 1, "possible"),
        (FIT_STRONG_MIN_SCORE, "strong"),
        (MAX_SCORE, "strong"),
    ],
)
def test_fit_label_at_the_boundaries(score: int, label: str) -> None:
    assert fit_label_for_score(score) == label


def test_fit_label_filter_ranges_cover_every_score_once() -> None:
    assert score_range_for_fit_label("weak") == ScoreRange(
        MIN_SCORE, FIT_POSSIBLE_MIN_SCORE - 1
    )
    assert score_range_for_fit_label("possible") == ScoreRange(
        FIT_POSSIBLE_MIN_SCORE, FIT_STRONG_MIN_SCORE - 1
    )
    assert score_range_for_fit_label("strong") == ScoreRange(
        FIT_STRONG_MIN_SCORE, MAX_SCORE
    )


@pytest.mark.parametrize(
    ("name", "file_name"),
    [
        ("Jane Doe", "CV - Jane Doe.pdf"),
        ("José O'Brien-Smith", "CV - Jose OBrien-Smith.pdf"),
        ("Łucja Wiśniewska", "CV - Lucja Wisniewska.pdf"),
        ("Søren   Æbelø", "CV - Soren AEbelo.pdf"),
        ("J. R. R. Tolkien", "CV - J R R Tolkien.pdf"),
        ("Zoë D’Arcy", "CV - Zoe DArcy.pdf"),
        ("...", "CV.pdf"),
    ],
)
def test_cv_file_name_is_built_from_the_name(name: str, file_name: str) -> None:
    assert cv_file_name(name) == file_name
