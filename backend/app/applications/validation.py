"""The field rules of the Spec 3 validation table: name, email, consent (S3-B4).

Every broken rule is reported with its field and rule code, never the value.
"""

import re
import unicodedata
from dataclasses import dataclass

from app.core.constants import EMAIL_MAX_LENGTH, NAME_MAX_LENGTH, NAME_MIN_LENGTH
from app.core.errors import FieldError, ValidationFailedError
from app.core.latin_script import is_non_latin_letter

# Besides Latin letters (accented ones too), a name may have spaces, hyphens, both
# apostrophes, and periods (D-51). Anything else breaks the english_only rule.
NAME_PUNCTUATION = frozenset(" -'’.")
# A simple shape check: something@something.something, no spaces (S3-E23: a fake or
# mistyped address is still accepted).
EMAIL_SHAPE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
CONSENT_GIVEN = "true"


@dataclass(frozen=True)
class ApplicantDetails:
    name: str
    email: str


def validate_applicant(
    name: str | None, email: str | None, consent: str | None
) -> ApplicantDetails:
    trimmed_name = (name or "").strip()
    # Stored trimmed and lowercase, so letter case and spaces never make a second
    # application (S3-E11).
    normalized_email = (email or "").strip().lower()
    errors = [
        FieldError(field=field, rule=rule)
        for field, rule in (
            ("name", name_rule(trimmed_name)),
            ("email", email_rule(normalized_email)),
            ("consent", None if consent == CONSENT_GIVEN else "required"),
        )
        if rule is not None
    ]
    if errors:
        raise ValidationFailedError(errors)
    return ApplicantDetails(name=trimmed_name, email=normalized_email)


def name_rule(name: str) -> str | None:
    if not name:
        return "required"
    if not is_english_name(name):
        return "english_only"
    if len(name) < NAME_MIN_LENGTH:
        return "too_short"
    if len(name) > NAME_MAX_LENGTH:
        return "too_long"
    return None


def is_english_name(name: str) -> bool:
    # Composed form, so an "é" typed as "e" plus an accent mark counts as one letter.
    characters = unicodedata.normalize("NFC", name)
    return any(is_latin_letter(character) for character in characters) and all(
        is_latin_letter(character) or character in NAME_PUNCTUATION
        for character in characters
    )


def is_latin_letter(character: str) -> bool:
    return unicodedata.category(character).startswith("L") and not is_non_latin_letter(
        character
    )


def email_rule(email: str) -> str | None:
    if not email:
        return "required"
    if len(email) > EMAIL_MAX_LENGTH:
        return "too_long"
    if not EMAIL_SHAPE.match(email):
        return "invalid"
    return None
