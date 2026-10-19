"""Role status, "N left", and the version comparison, tested without the database.

Spec 3 creates candidates, so until then these are the only tests that can use a
non-zero candidate count.
"""

from uuid import uuid4

import pytest

from app.core.constants import ROLE_NEARLY_FULL_REMAINING
from app.roles.models import Role
from app.roles.service import (
    applications_left_note,
    role_status,
    version_comparison_key,
)


def make_role(accepting: bool, max_applications: int) -> Role:
    return Role(
        id=uuid4(),
        user_id=uuid4(),
        title="Role",
        max_applications=max_applications,
        public_token="token",
        accepting_applications=accepting,
        current_version=1,
        edit_revision=1,
    )


@pytest.mark.parametrize(
    ("accepting", "count", "maximum", "expected"),
    [
        (True, 0, 50, "accepting"),
        (True, 49, 50, "accepting"),
        (True, 50, 50, "full"),
        # S2-B9, S2-E12: a maximum lowered below the count is Full, N >= max.
        (True, 60, 50, "full"),
        (False, 10, 50, "disabled"),
        # S2-AC10: disabled and full shows Disabled.
        (False, 50, 50, "disabled"),
    ],
)
def test_role_status(accepting: bool, count: int, maximum: int, expected: str) -> None:
    assert role_status(make_role(accepting, maximum), count) == expected


def test_applications_left_is_shown_only_for_accepting_roles_near_the_maximum() -> None:
    # S2-B1, S2-AC27
    maximum = 50
    near = maximum - ROLE_NEARLY_FULL_REMAINING
    accepting = make_role(True, maximum)

    assert applications_left_note(accepting, near) == ROLE_NEARLY_FULL_REMAINING
    assert applications_left_note(accepting, maximum - 1) == 1
    assert applications_left_note(accepting, near - 1) is None
    assert applications_left_note(accepting, maximum) is None  # Full
    assert applications_left_note(make_role(False, maximum), near) is None  # Disabled


def criteria(**overrides: object) -> dict[str, object]:
    base: dict[str, object] = {
        "required_skills": ["Python", "SQL"],
        "preferred_skills": ["Go", "Rust"],
        "minimum_years": 3,
        "custom_criteria": [
            {"name": "A", "description": "First."},
            {"name": "B", "description": "Second."},
        ],
    }
    return base | overrides


def test_skill_order_is_ignored_when_comparing_versions() -> None:
    # S2-B4, S2-E4
    reordered = criteria(
        required_skills=["SQL", "Python"], preferred_skills=["Rust", "Go"]
    )

    assert version_comparison_key("Text", criteria()) == version_comparison_key(
        "Text", reordered
    )


@pytest.mark.parametrize(
    "changed",
    [
        criteria(required_skills=["python", "SQL"]),  # letter case counts
        criteria(preferred_skills=["Go"]),
        criteria(minimum_years=None),
        criteria(
            custom_criteria=[
                {"name": "B", "description": "Second."},
                {"name": "A", "description": "First."},
            ]
        ),  # custom criteria order counts
    ],
)
def test_criteria_changes_are_detected(changed: dict[str, object]) -> None:
    assert version_comparison_key("Text", criteria()) != version_comparison_key(
        "Text", changed
    )


def test_description_change_is_detected() -> None:
    # S2-E5
    assert version_comparison_key("Old", criteria()) != version_comparison_key(
        "New", criteria()
    )
