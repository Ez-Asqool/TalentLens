"""S7-B10, S7-AC14: the candidate id rules of a comparison, without the database. The
counts come from the constants, never from literals."""

from uuid import UUID, uuid4

import pytest

from app.compare.validation import validate_candidate_ids
from app.core.constants import MAX_COMPARE_CANDIDATES, MIN_COMPARE_CANDIDATES
from app.core.errors import ValidationFailedError


def new_ids(count: int) -> list[str]:
    return [str(uuid4()) for _ in range(count)]


def broken_rule(raw_ids: list[str]) -> str:
    with pytest.raises(ValidationFailedError) as raised:
        validate_candidate_ids(raw_ids)
    [field_error] = raised.value.fields
    assert field_error.field == "candidate_id"
    return field_error.rule


@pytest.mark.parametrize(
    "count", range(MIN_COMPARE_CANDIDATES, MAX_COMPARE_CANDIDATES + 1)
)
def test_every_allowed_count_keeps_the_ids_in_order(count: int) -> None:
    raw_ids = new_ids(count)
    assert validate_candidate_ids(raw_ids) == [UUID(value) for value in raw_ids]


@pytest.mark.parametrize("count", range(MIN_COMPARE_CANDIDATES))
def test_fewer_than_the_minimum_is_too_few(count: int) -> None:
    assert broken_rule(new_ids(count)) == "too_few"


def test_more_than_the_maximum_is_too_many() -> None:
    assert broken_rule(new_ids(MAX_COMPARE_CANDIDATES + 1)) == "too_many"


def test_the_same_id_twice_is_a_duplicate_also_in_another_letter_case() -> None:
    first, *others = new_ids(MIN_COMPARE_CANDIDATES)
    assert broken_rule([first, first, *others][:MAX_COMPARE_CANDIDATES]) == "duplicate"
    assert broken_rule([first.upper(), first, *others[1:]]) == "duplicate"


def test_a_value_that_is_not_an_id_is_invalid() -> None:
    for malformed in ("not-an-id", "", "1", f"{uuid4()}x"):
        assert broken_rule([malformed, *new_ids(MIN_COMPARE_CANDIDATES - 1)]) == (
            "invalid"
        )


def test_rules_are_checked_in_order_too_few_too_many_duplicate_invalid() -> None:
    first = str(uuid4())
    # Too few wins over a malformed value.
    assert broken_rule(["not-an-id"] * (MIN_COMPARE_CANDIDATES - 1)) == "too_few"
    # Too many wins over duplicates and malformed values.
    assert broken_rule([first] * (MAX_COMPARE_CANDIDATES + 1)) == "too_many"
    # Duplicate wins over a malformed value.
    duplicated = [first, first, "not-an-id"]
    assert MIN_COMPARE_CANDIDATES <= len(duplicated) <= MAX_COMPARE_CANDIDATES
    assert broken_rule(duplicated) == "duplicate"
