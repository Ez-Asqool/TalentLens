"""A valid role form, with overrides per test, and the request that creates it."""

from typing import Any

from httpx import AsyncClient

Headers = dict[str, str]


def role_payload(**overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "title": "Senior Backend Engineer",
        "description": "Build and run the services behind our hiring product.",
        "required_skills": ["Python", "PostgreSQL"],
        "preferred_skills": ["FastAPI"],
        "minimum_years": 5,
        "custom_criteria": [
            {"name": "Ownership", "description": "Has owned a production system."}
        ],
        "max_applications": 50,
    }
    payload.update(overrides)
    return payload


def edit_payload(role: dict[str, Any], **overrides: Any) -> dict[str, Any]:
    """The edit form as loaded from `role`, with the fields a test changes."""
    payload = {
        field: role[field]
        for field in (
            "title",
            "description",
            "required_skills",
            "preferred_skills",
            "minimum_years",
            "custom_criteria",
            "max_applications",
            "edit_revision",
        )
    }
    payload.update(overrides)
    return payload


async def create_role(
    client: AsyncClient, headers: Headers, **overrides: Any
) -> dict[str, Any]:
    response = await client.post(
        "/roles", json=role_payload(**overrides), headers=headers
    )
    assert response.status_code == 201, response.text
    return response.json()
