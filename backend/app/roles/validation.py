"""The validation table of Spec 2: values are trimmed, then every rule is checked.

All broken rules are collected, each as a field path and a rule code, and raised
together as one validation error (architecture.md section 4).
"""

from dataclasses import dataclass

from app.core.constants import (
    CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH,
    CUSTOM_CRITERION_NAME_MAX_LENGTH,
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
from app.core.latin_script import contains_non_latin_letter
from app.roles.schemas import RoleInput

# Rule codes sent in the "fields" list of a validation error.
REQUIRED = "required"
TOO_SHORT = "too_short"
TOO_LONG = "too_long"
TOO_FEW = "too_few"
TOO_MANY = "too_many"
DUPLICATE = "duplicate"
IN_BOTH_LISTS = "in_both_lists"
ENGLISH_ONLY = "english_only"
OUT_OF_RANGE = "out_of_range"

MIN_REQUIRED_SKILLS = 1
MIN_PREFERRED_SKILLS = 0
# Skills and custom criteria have no minimum length beyond "not empty".
NOT_EMPTY_MIN_LENGTH = 1
MIN_APPLICATIONS = 1
MIN_EXPERIENCE_YEARS = 0


@dataclass(frozen=True)
class CustomCriterionContent:
    name: str
    description: str


@dataclass(frozen=True)
class CriteriaContent:
    """What a criteria version holds besides the description (S2 Input)."""

    required_skills: tuple[str, ...]
    preferred_skills: tuple[str, ...]
    minimum_years: int | None
    custom_criteria: tuple[CustomCriterionContent, ...]


@dataclass(frozen=True)
class RoleContent:
    """A role form after trimming and validation."""

    title: str
    description: str
    criteria: CriteriaContent
    max_applications: int


def validate_role_input(role_input: RoleInput) -> RoleContent:
    errors: list[FieldError] = []
    title = role_input.title.strip()
    description = role_input.description.strip()
    required_skills = tuple(skill.strip() for skill in role_input.required_skills)
    preferred_skills = tuple(skill.strip() for skill in role_input.preferred_skills)
    custom_criteria = tuple(
        CustomCriterionContent(item.name.strip(), item.description.strip())
        for item in role_input.custom_criteria
    )

    errors += text_errors("title", title, ROLE_TITLE_MIN_LENGTH, ROLE_TITLE_MAX_LENGTH)
    errors += text_errors(
        "description",
        description,
        ROLE_DESCRIPTION_MIN_LENGTH,
        ROLE_DESCRIPTION_MAX_LENGTH,
    )
    errors += skill_list_errors("required_skills", required_skills, MIN_REQUIRED_SKILLS)
    errors += skill_list_errors(
        "preferred_skills", preferred_skills, MIN_PREFERRED_SKILLS
    )
    errors += skills_in_both_lists_errors(required_skills, preferred_skills)
    errors += range_errors(
        "minimum_years",
        role_input.minimum_years,
        MIN_EXPERIENCE_YEARS,
        MAX_EXPERIENCE_YEARS,
    )
    errors += custom_criteria_errors(custom_criteria)
    errors += range_errors(
        "max_applications",
        role_input.max_applications,
        MIN_APPLICATIONS,
        MAX_APPLICATIONS_LIMIT,
    )
    if errors:
        raise ValidationFailedError(errors)

    return RoleContent(
        title=title,
        description=description,
        criteria=CriteriaContent(
            required_skills=required_skills,
            preferred_skills=preferred_skills,
            minimum_years=role_input.minimum_years,
            custom_criteria=custom_criteria,
        ),
        max_applications=role_input.max_applications,
    )


def text_errors(
    field: str, value: str, min_length: int, max_length: int
) -> list[FieldError]:
    """Required, length, and English only (S2-B14) for one trimmed text."""
    if not value:
        return [FieldError(field, REQUIRED)]
    errors = []
    if len(value) < min_length:
        errors.append(FieldError(field, TOO_SHORT))
    if len(value) > max_length:
        errors.append(FieldError(field, TOO_LONG))
    if contains_non_latin_letter(value):
        errors.append(FieldError(field, ENGLISH_ONLY))
    return errors


def skill_list_errors(
    field: str, skills: tuple[str, ...], min_count: int
) -> list[FieldError]:
    errors = []
    if len(skills) < min_count:
        errors.append(FieldError(field, TOO_FEW))
    if len(skills) > MAX_SKILLS_PER_LIST:
        errors.append(FieldError(field, TOO_MANY))
    seen: set[str] = set()
    for position, skill in enumerate(skills):
        item = f"{field}.{position}"
        errors += text_errors(item, skill, NOT_EMPTY_MIN_LENGTH, SKILL_MAX_LENGTH)
        key = skill.casefold()
        if skill and key in seen:
            errors.append(FieldError(item, DUPLICATE))
        seen.add(key)
    return errors


def skills_in_both_lists_errors(
    required_skills: tuple[str, ...], preferred_skills: tuple[str, ...]
) -> list[FieldError]:
    """A skill may be in only one list; the preferred entry is the one reported (S2-E3)."""
    required_keys = {skill.casefold() for skill in required_skills}
    return [
        FieldError(f"preferred_skills.{position}", IN_BOTH_LISTS)
        for position, skill in enumerate(preferred_skills)
        if skill and skill.casefold() in required_keys
    ]


def range_errors(
    field: str, value: int | None, minimum: int, maximum: int
) -> list[FieldError]:
    if value is None or minimum <= value <= maximum:
        return []
    return [FieldError(field, OUT_OF_RANGE)]


def custom_criteria_errors(
    criteria: tuple[CustomCriterionContent, ...],
) -> list[FieldError]:
    errors = []
    if len(criteria) > MAX_CUSTOM_CRITERIA:
        errors.append(FieldError("custom_criteria", TOO_MANY))
    seen_names: set[str] = set()
    for position, criterion in enumerate(criteria):
        item = f"custom_criteria.{position}"
        errors += text_errors(
            f"{item}.name",
            criterion.name,
            NOT_EMPTY_MIN_LENGTH,
            CUSTOM_CRITERION_NAME_MAX_LENGTH,
        )
        errors += text_errors(
            f"{item}.description",
            criterion.description,
            NOT_EMPTY_MIN_LENGTH,
            CUSTOM_CRITERION_DESCRIPTION_MAX_LENGTH,
        )
        key = criterion.name.casefold()
        if criterion.name and key in seen_names:
            errors.append(FieldError(f"{item}.name", DUPLICATE))
        seen_names.add(key)
    return errors
