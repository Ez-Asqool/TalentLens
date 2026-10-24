"""Every rule of S5-B5 on the AI's answer (architecture.md section 8): an invalid
answer is never stored (S5-AC4, S5-AC28); years outside the rule are empty (S5-E4)."""

import json
from typing import Any

import pytest

from app.core.constants import (
    EVALUATION_ITEM_MAX_LENGTH,
    EVALUATION_LIST_MAX_ITEMS,
    EVALUATION_SUMMARY_MAX_LENGTH,
    MAX_EXPERIENCE_YEARS,
    MAX_SCORE,
    MIN_SCORE,
)
from app.integrations.ai.results import ValidatedAnswer
from app.integrations.ai.validation import InvalidAnswerError, validate_answer
from tests.integrations.scripted_openai import valid_answer


def validated(**overrides: Any) -> ValidatedAnswer:
    return validate_answer(json.dumps(valid_answer(**overrides)))


def rejected(raw: str) -> str:
    with pytest.raises(InvalidAnswerError) as raised:
        validate_answer(raw)
    return raised.value.category


def rejected_with(**overrides: Any) -> str:
    return rejected(json.dumps(valid_answer(**overrides)))


def test_a_valid_answer_is_kept_as_received_but_trimmed() -> None:
    result = validated(summary="  Good fit.  ", gaps=[], strengths=[" A. "])
    assert result.summary == "Good fit."
    assert result.strengths == ("A.",)
    # No gaps is allowed (S5-E5).
    assert result.gaps == ()
    assert result.estimated_years == 8


@pytest.mark.parametrize("score", [MIN_SCORE, 49, 50, 74, 75, MAX_SCORE])
def test_whole_scores_in_range_pass(score: int) -> None:
    assert validated(score=score).score == score


@pytest.mark.parametrize(
    "score", [MIN_SCORE - 1, MAX_SCORE + 1, "85", 85.0, 85.5, True, None]
)
def test_score_out_of_range_or_not_a_whole_number_is_invalid(score: object) -> None:
    # A string score is S5-E3; out of range and non-integer are S5-AC4.
    assert rejected_with(score=score) == "score"


def test_not_json_is_invalid() -> None:
    assert rejected("The candidate is a strong match.") == "not_json"


@pytest.mark.parametrize(
    "raw",
    [
        json.dumps([valid_answer()]),
        json.dumps(
            {key: value for key, value in valid_answer().items() if key != "gaps"}
        ),
        json.dumps({**valid_answer(), "fit_label": "Strong match"}),
    ],
    ids=["list", "missing field", "extra field"],
)
def test_valid_json_with_the_wrong_shape_is_invalid(raw: str) -> None:
    # S5-E2, S5-AC4 (missing field).
    assert rejected(raw) == "wrong_shape"


def test_summary_rules() -> None:
    assert validated(summary="x" * EVALUATION_SUMMARY_MAX_LENGTH).summary
    assert rejected_with(summary="x" * (EVALUATION_SUMMARY_MAX_LENGTH + 1)) == "summary"
    assert rejected_with(summary="   ") == "summary"
    assert rejected_with(summary=7) == "summary"


@pytest.mark.parametrize("field", ["strengths", "interview_focus"])
def test_lists_that_need_one_item(field: str) -> None:
    assert rejected_with(**{field: []}) == f"{field}_count"


@pytest.mark.parametrize("field", ["strengths", "gaps", "interview_focus"])
def test_list_item_rules(field: str) -> None:
    full = ["Item."] * EVALUATION_LIST_MAX_ITEMS
    assert len(getattr(validated(**{field: full}), field)) == EVALUATION_LIST_MAX_ITEMS
    # Too many items (S5-AC4).
    assert rejected_with(**{field: [*full, "One more."]}) == f"{field}_count"
    longest = "x" * EVALUATION_ITEM_MAX_LENGTH
    assert validated(**{field: [longest]})
    assert rejected_with(**{field: [longest + "x"]}) == field
    assert rejected_with(**{field: [" "]}) == field
    assert rejected_with(**{field: [3]}) == field
    assert rejected_with(**{field: "Item."}) == field


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("summary", "مرشح قوي"),
        ("strengths", ["Strong Python, опыт работы."]),
        ("gaps", ["No 経験 with FastAPI."]),
        ("interview_focus", ["Ask about صفحات."]),
    ],
)
def test_non_latin_letters_in_any_text_field_are_invalid(
    field: str, value: object
) -> None:
    # S5-B5, S5-AC28.
    assert rejected_with(**{field: value}).endswith("_not_english")


def test_accented_latin_letters_and_symbols_pass() -> None:
    assert validated(summary="Café-ready résumé: C# / .NET (5+ years) <b>ok</b>.")


@pytest.mark.parametrize("years", [0, MAX_EXPERIENCE_YEARS])
def test_years_in_range_are_kept(years: int) -> None:
    assert validated(estimated_years=years).estimated_years == years


@pytest.mark.parametrize(
    "years", [None, -1, MAX_EXPERIENCE_YEARS + 1, 200, "8", 8.5, True]
)
def test_years_outside_the_rule_are_empty_and_the_answer_is_kept(
    years: object,
) -> None:
    # S5-E4: treated as empty, not invalid.
    result = validated(estimated_years=years)
    assert result.estimated_years is None
    assert result.score == 82
