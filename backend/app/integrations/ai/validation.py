"""Every rule of S5-B5, checked on the AI's answer before anything is stored
(architecture.md section 8, "Validating the answer").

A broken rule raises InvalidAnswerError with a short category for the log; the answer
text is never part of it. Estimated years outside the rule are treated as empty, not
as invalid (S5-E4).
"""

import json
from typing import Any

from app.core.constants import (
    EVALUATION_ITEM_MAX_LENGTH,
    EVALUATION_LIST_MAX_ITEMS,
    EVALUATION_SUMMARY_MAX_LENGTH,
    MAX_EXPERIENCE_YEARS,
    MAX_SCORE,
    MIN_SCORE,
)
from app.core.latin_script import contains_non_latin_letter
from app.integrations.ai.results import ValidatedAnswer
from app.integrations.ai.schema import EVALUATION_SCHEMA

ANSWER_FIELDS = frozenset(EVALUATION_SCHEMA["properties"])
MIN_YEARS = 0


class InvalidAnswerError(Exception):
    def __init__(self, category: str) -> None:
        super().__init__(category)
        self.category = category


def validate_answer(raw_answer: str) -> ValidatedAnswer:
    answer = parsed_object(raw_answer)
    return ValidatedAnswer(
        score=valid_score(answer["score"]),
        summary=valid_text(answer["summary"], EVALUATION_SUMMARY_MAX_LENGTH, "summary"),
        strengths=valid_list(answer["strengths"], 1, "strengths"),
        gaps=valid_list(answer["gaps"], 0, "gaps"),
        interview_focus=valid_list(answer["interview_focus"], 1, "interview_focus"),
        estimated_years=usable_years(answer["estimated_years"]),
    )


def parsed_object(raw_answer: str) -> dict[str, Any]:
    try:
        answer = json.loads(raw_answer)
    except ValueError:
        raise InvalidAnswerError("not_json") from None
    if not isinstance(answer, dict) or set(answer) != ANSWER_FIELDS:
        raise InvalidAnswerError("wrong_shape")
    return answer


def whole_number_in_range(value: object, lowest: int, highest: int) -> int | None:
    # bool is an int in Python, and 85.0 or "85" are not whole numbers here (S5-E3).
    if isinstance(value, bool) or not isinstance(value, int):
        return None
    return value if lowest <= value <= highest else None


def valid_score(value: object) -> int:
    score = whole_number_in_range(value, MIN_SCORE, MAX_SCORE)
    if score is None:
        raise InvalidAnswerError("score")
    return score


def valid_text(value: object, max_length: int, field: str) -> str:
    """Trimmed, not empty, within the length, Latin letters only (S5-B5, S5-AC28)."""
    if not isinstance(value, str):
        raise InvalidAnswerError(field)
    text = value.strip()
    if not text or len(text) > max_length:
        raise InvalidAnswerError(field)
    if contains_non_latin_letter(text):
        raise InvalidAnswerError(f"{field}_not_english")
    return text


def valid_list(value: object, min_items: int, field: str) -> tuple[str, ...]:
    if not isinstance(value, list):
        raise InvalidAnswerError(field)
    if not min_items <= len(value) <= EVALUATION_LIST_MAX_ITEMS:
        raise InvalidAnswerError(f"{field}_count")
    return tuple(valid_text(item, EVALUATION_ITEM_MAX_LENGTH, field) for item in value)


def usable_years(value: object) -> int | None:
    return whole_number_in_range(value, MIN_YEARS, MAX_EXPERIENCE_YEARS)
