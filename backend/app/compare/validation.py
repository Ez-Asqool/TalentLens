"""The rule for the candidate ids of a comparison (S7-B10, S7-AC14).

The request must name MIN_COMPARE_CANDIDATES to MAX_COMPARE_CANDIDATES different
candidates. Rules are checked in this order and only the first broken one is reported,
on the field `candidate_id`: `too_few`, `too_many`, `duplicate`, `invalid` (a value that
is not an id). Checked before any database read.
"""

from typing import NoReturn
from uuid import UUID

from app.core.constants import MAX_COMPARE_CANDIDATES, MIN_COMPARE_CANDIDATES
from app.core.errors import FieldError, ValidationFailedError

CANDIDATE_ID_FIELD = "candidate_id"


def validate_candidate_ids(raw_ids: list[str]) -> list[UUID]:
    """The ids in the order they were sent, which is the selection order (S7-B6)."""
    if len(raw_ids) < MIN_COMPARE_CANDIDATES:
        raise_rule("too_few")
    if len(raw_ids) > MAX_COMPARE_CANDIDATES:
        raise_rule("too_many")
    parsed = [parse_candidate_id(value) for value in raw_ids]
    valid = [value for value in parsed if value is not None]
    # Compared as ids, so the same id in another letter case is a duplicate.
    if len(set(valid)) < len(valid):
        raise_rule("duplicate")
    if len(valid) < len(parsed):
        raise_rule("invalid")
    return valid


def parse_candidate_id(value: str) -> UUID | None:
    try:
        return UUID(value)
    except ValueError:
        return None


def raise_rule(rule: str) -> NoReturn:
    raise ValidationFailedError([FieldError(field=CANDIDATE_ID_FIELD, rule=rule)])
