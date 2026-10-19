"""The Spec 2 validation table, tested without the database."""

from typing import Any

import pytest

from app.core.constants import (
    CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH,
    CUSTOM_CRITERION_NAME_MAX_LENGTH,
    DEFAULT_MAX_APPLICATIONS,
    MAX_APPLICATIONS_LIMIT,
    MAX_CUSTOM_CRITERIA,
    MAX_EXPERIENCE_YEARS,
    MAX_SKILLS_PER_LIST,
    ROLE_DESCRIPTION_MAX_LENGTH,
    ROLE_DESCRIPTION_MIN_LENGTH,
    ROLE_TITLE_MAX_LENGTH,
    ROLE_TITLE_MIN_LENGTH,
    SKILL_MAX_LENGTH,
)
from app.core.errors import FieldError, ValidationFailedError
from app.roles.schemas import RoleInput
from app.roles.validation import validate_role_input
from tests.roles.role_requests import role_payload

ARABIC = "مهندس"


def broken_rules(**overrides: Any) -> set[tuple[str, str]]:
    with pytest.raises(ValidationFailedError) as raised:
        validate_role_input(RoleInput(**role_payload(**overrides)))
    return {(item.field, item.rule) for item in raised.value.fields}


def test_valid_input_is_trimmed() -> None:
    # S2-E1
    content = validate_role_input(
        RoleInput(
            **role_payload(
                title="  Backend Engineer  ",
                required_skills=[" Python ", "SQL"],
                custom_criteria=[{"name": " Ownership ", "description": " Owns it "}],
            )
        )
    )

    assert content.title == "Backend Engineer"
    assert content.criteria.required_skills == ("Python", "SQL")
    assert content.criteria.custom_criteria[0].name == "Ownership"
    assert content.criteria.custom_criteria[0].description == "Owns it"


def test_maximum_applications_defaults_when_omitted() -> None:
    payload = role_payload()
    del payload["max_applications"]

    assert validate_role_input(RoleInput(**payload)).max_applications == (
        DEFAULT_MAX_APPLICATIONS
    )


def test_title_lengths_are_checked_after_trimming() -> None:
    assert broken_rules(title="   ") == {("title", "required")}
    short_title = " " + "a" * (ROLE_TITLE_MIN_LENGTH - 1) + " "
    assert broken_rules(title=short_title) == {("title", "too_short")}
    assert broken_rules(title="a" * (ROLE_TITLE_MAX_LENGTH + 1)) == {
        ("title", "too_long")
    }
    validate_role_input(RoleInput(**role_payload(title="a" * ROLE_TITLE_MAX_LENGTH)))


def test_description_lengths() -> None:
    short = "a" * (ROLE_DESCRIPTION_MIN_LENGTH - 1)
    assert broken_rules(description=short) == {("description", "too_short")}
    # S2-E17: a very long description is rejected above the limit.
    too_long = "a" * (ROLE_DESCRIPTION_MAX_LENGTH + 1)
    assert broken_rules(description=too_long) == {("description", "too_long")}


def test_at_least_one_required_skill() -> None:
    # S2-AC2
    assert broken_rules(required_skills=[]) == {("required_skills", "too_few")}


def test_skill_list_limits() -> None:
    too_many = [f"Skill {number}" for number in range(MAX_SKILLS_PER_LIST + 1)]
    assert broken_rules(required_skills=too_many) == {("required_skills", "too_many")}
    assert broken_rules(preferred_skills=too_many) == {("preferred_skills", "too_many")}
    assert broken_rules(required_skills=["Python", " "]) == {
        ("required_skills.1", "required")
    }
    assert broken_rules(required_skills=["a" * (SKILL_MAX_LENGTH + 1)]) == {
        ("required_skills.0", "too_long")
    }


def test_duplicate_skills_in_a_list_are_rejected_case_insensitively() -> None:
    # S2-AC20, S2-E2
    assert broken_rules(required_skills=["Python", " python "]) == {
        ("required_skills.1", "duplicate")
    }


def test_a_skill_cannot_be_in_both_lists() -> None:
    # S2-AC20, S2-E3: the preferred entry is the one reported
    assert broken_rules(required_skills=["Python"], preferred_skills=["PYTHON"]) == {
        ("preferred_skills.0", "in_both_lists")
    }


def test_minimum_years_range() -> None:
    assert broken_rules(minimum_years=-1) == {("minimum_years", "out_of_range")}
    assert broken_rules(minimum_years=MAX_EXPERIENCE_YEARS + 1) == {
        ("minimum_years", "out_of_range")
    }
    for years in (None, 0, MAX_EXPERIENCE_YEARS):
        validate_role_input(RoleInput(**role_payload(minimum_years=years)))


def test_maximum_applications_range() -> None:
    # S2-AC14
    assert broken_rules(max_applications=0) == {("max_applications", "out_of_range")}
    assert broken_rules(max_applications=MAX_APPLICATIONS_LIMIT + 1) == {
        ("max_applications", "out_of_range")
    }
    for maximum in (1, MAX_APPLICATIONS_LIMIT):
        validate_role_input(RoleInput(**role_payload(max_applications=maximum)))


def test_custom_criteria_rules() -> None:
    criterion = {"name": "Ownership", "description": "Owns production systems."}
    assert broken_rules(custom_criteria=[criterion] * (MAX_CUSTOM_CRITERIA + 1)) >= {
        ("custom_criteria", "too_many")
    }
    # S2-E18: a name without a description
    assert broken_rules(custom_criteria=[{"name": "Ownership", "description": ""}]) == {
        ("custom_criteria.0.description", "required")
    }
    assert broken_rules(custom_criteria=[{"name": " ", "description": "Owns it."}]) == {
        ("custom_criteria.0.name", "required")
    }
    long_name = "a" * (CUSTOM_CRITERION_NAME_MAX_LENGTH + 1)
    long_description = "a" * (CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH + 1)
    assert broken_rules(
        custom_criteria=[{"name": long_name, "description": long_description}]
    ) == {
        ("custom_criteria.0.name", "too_long"),
        ("custom_criteria.0.description", "too_long"),
    }


def test_duplicate_custom_criterion_names_are_rejected() -> None:
    # S2-AC21
    criteria = [
        {"name": "Ownership", "description": "First."},
        {"name": "OWNERSHIP ", "description": "Second."},
    ]
    assert broken_rules(custom_criteria=criteria) == {
        ("custom_criteria.1.name", "duplicate")
    }


@pytest.mark.parametrize(
    ("overrides", "field"),
    [
        ({"title": f"Engineer {ARABIC}"}, "title"),
        ({"description": f"An English description with {ARABIC}."}, "description"),
        ({"required_skills": [ARABIC]}, "required_skills.0"),
        ({"preferred_skills": ["Инженер"]}, "preferred_skills.0"),
        (
            {"custom_criteria": [{"name": "软件", "description": "English."}]},
            "custom_criteria.0.name",
        ),
        (
            {"custom_criteria": [{"name": "Team", "description": ARABIC}]},
            "custom_criteria.0.description",
        ),
    ],
)
def test_non_latin_letters_are_rejected_in_every_text_field(
    overrides: dict[str, Any], field: str
) -> None:
    # S2-AC25, S2-E22
    assert broken_rules(**overrides) == {(field, "english_only")}


def test_symbols_and_accented_latin_are_accepted() -> None:
    # S2-AC26, S2-E23
    validate_role_input(
        RoleInput(
            **role_payload(
                title="C# / .NET (5+ years)",
                description="Développeur senior pour notre équipe à Paris.",
                required_skills=["C# / .NET (5+ years)", "C++"],
            )
        )
    )


def test_all_broken_rules_are_reported_together() -> None:
    rules = broken_rules(title="", required_skills=[], max_applications=0)

    assert rules == {
        ("title", "required"),
        ("required_skills", "too_few"),
        ("max_applications", "out_of_range"),
    }


def test_field_errors_never_hold_the_submitted_value() -> None:
    with pytest.raises(ValidationFailedError) as raised:
        validate_role_input(RoleInput(**role_payload(title=ARABIC)))

    assert raised.value.fields == [FieldError("title", "english_only")]
