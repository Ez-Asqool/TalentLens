"""The field rules of Spec 3 (validation table, S3-B4, S3-AC24, S3-E11, S3-E13, D-51).
No database."""

import pytest

from app.applications.validation import validate_applicant
from app.core.constants import EMAIL_MAX_LENGTH, NAME_MAX_LENGTH, NAME_MIN_LENGTH
from app.core.errors import ValidationFailedError

VALID_EMAIL = "jane@example.com"


def rules(name: str | None, email: str | None, consent: str | None) -> dict[str, str]:
    with pytest.raises(ValidationFailedError) as failure:
        validate_applicant(name, email, consent)
    return {item.field: item.rule for item in failure.value.fields}


@pytest.mark.parametrize(
    "name",
    [
        "José O'Brien-Smith",
        "Zoë Ångström",
        "Søren Müller",
        "Núñez Jr.",
        "D’Angelo",
        "Ana",
        "J.",
        "José",  # "é" typed as "e" plus a combining accent
    ],
)
def test_latin_names_are_accepted_and_trimmed(name: str) -> None:
    details = validate_applicant(f"  {name}  ", VALID_EMAIL, "true")

    assert details.name == name


@pytest.mark.parametrize(
    "name",
    [
        "جين دو",  # Arabic (S3-E13)
        "Иван Петров",  # Cyrillic
        "Jane2",
        "<b>Jane</b>",  # HTML in a name is rejected, not stored (S3-AC17, D-51)
        "Jane_Doe",
        "Jane & John",
        "--",  # no letter at all
        "Jane\tDoe",
    ],
)
def test_names_with_other_characters_break_the_english_rule(name: str) -> None:
    assert rules(name, VALID_EMAIL, "true") == {"name": "english_only"}


def test_name_length_limits() -> None:
    assert rules("", VALID_EMAIL, "true") == {"name": "required"}
    assert rules("   ", VALID_EMAIL, "true") == {"name": "required"}
    assert rules("J" * (NAME_MIN_LENGTH - 1), VALID_EMAIL, "true") == {
        "name": "too_short"
    }
    assert rules("J" * (NAME_MAX_LENGTH + 1), VALID_EMAIL, "true") == {
        "name": "too_long"
    }
    assert validate_applicant("J" * NAME_MAX_LENGTH, VALID_EMAIL, "true")


def test_email_is_trimmed_and_lowercased() -> None:
    details = validate_applicant("Jane Doe", "  Jane.Doe@Example.COM ", "true")

    assert details.email == "jane.doe@example.com"


def test_email_rules() -> None:
    assert rules("Jane", None, "true") == {"email": "required"}
    assert rules("Jane", "jane.example.com", "true") == {"email": "invalid"}
    assert rules("Jane", "jane@example", "true") == {"email": "invalid"}
    assert rules("Jane", "ja ne@example.com", "true") == {"email": "invalid"}
    too_long = "a" * (EMAIL_MAX_LENGTH - len("@example.com") + 1) + "@example.com"
    assert rules("Jane", too_long, "true") == {"email": "too_long"}


def test_a_fake_looking_email_is_accepted() -> None:
    # Email verification is out of scope (S3-E23).
    assert validate_applicant("Jane", "nobody@nowhere.invalid", "true")


@pytest.mark.parametrize("consent", [None, "", "false", "on", "TRUE"])
def test_consent_must_be_given(consent: str | None) -> None:
    assert rules("Jane", VALID_EMAIL, consent) == {"consent": "required"}


def test_every_broken_field_is_reported_without_values() -> None:
    with pytest.raises(ValidationFailedError) as failure:
        validate_applicant("جين", "not-an-email", None)

    assert [(item.field, item.rule) for item in failure.value.fields] == [
        ("name", "english_only"),
        ("email", "invalid"),
        ("consent", "required"),
    ]
