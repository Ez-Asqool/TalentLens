"""The roles endpoints against the development database (Spec 2, D-48).

Every test works under its own random user ids, so real roles in the project are
never seen, counted, or changed. Requests are kept few: each one crosses the network.
"""

import asyncio
from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import select, text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.constants import (
    DEFAULT_MAX_APPLICATIONS,
    MAX_ROLES_PER_USER,
    ROLE_NEARLY_FULL_REMAINING,
)
from app.roles.models import Role, RoleVersion
from tests.roles.role_requests import Headers, create_role, edit_payload, role_payload

pytestmark = pytest.mark.anyio

ARABIC_TITLE = "مهندس برمجيات"
PUBLIC_TOKEN_LENGTH = 43


async def stored_versions(engine: AsyncEngine, role_id: str) -> list[dict[str, Any]]:
    statement = (
        select(
            RoleVersion.version_number, RoleVersion.description, RoleVersion.criteria
        )
        .where(RoleVersion.role_id == UUID(role_id))
        .order_by(RoleVersion.version_number)
    )
    async with engine.connect() as connection:
        rows = (await connection.execute(statement)).mappings().all()
    return [dict(row) for row in rows]


async def role_ids_with_token(engine: AsyncEngine, token: str) -> list[UUID]:
    async with engine.connect() as connection:
        result = await connection.execute(
            select(Role.id).where(Role.public_token == token)
        )
        return list(result.scalars())


async def save(
    client: AsyncClient, headers: Headers, role: dict[str, Any], **changes: Any
) -> Any:
    return await client.put(
        f"/roles/{role['id']}", json=edit_payload(role, **changes), headers=headers
    )


# --- Create and list -------------------------------------------------------------


async def test_new_role_starts_at_version_1_with_applications_disabled(
    database_client: AsyncClient, auth_headers: Headers
) -> None:
    # S2-AC1, S2-B2, S2-E1
    payload = role_payload(title="  Data Engineer  ", required_skills=[" SQL ", "dbt"])
    del payload["max_applications"]

    response = await database_client.post("/roles", json=payload, headers=auth_headers)

    assert response.status_code == 201
    role = response.json()
    assert role["title"] == "Data Engineer"
    assert role["required_skills"] == ["SQL", "dbt"]
    assert role["current_version"] == 1
    assert role["edit_revision"] == 1
    assert role["accepting_applications"] is False
    assert role["status"] == "disabled"
    assert role["candidate_count"] == 0
    assert role["max_applications"] == DEFAULT_MAX_APPLICATIONS
    assert len(role["public_token"]) == PUBLIC_TOKEN_LENGTH


async def test_dashboard_lists_own_roles_newest_first(
    database_client: AsyncClient, auth_headers: Headers, other_auth_headers: Headers
) -> None:
    # S2-AC9, S2-B1, S2-AC28, S2-B15
    empty = await database_client.get("/roles", headers=auth_headers)
    assert empty.json() == {"roles": []}

    first = await create_role(database_client, auth_headers, title="Designer")
    second = await create_role(database_client, auth_headers, title="DESIGNER")
    await create_role(database_client, other_auth_headers, title="Not mine")

    roles = (await database_client.get("/roles", headers=auth_headers)).json()["roles"]

    assert [role["id"] for role in roles] == [second["id"], first["id"]]
    assert roles[0] == {
        "id": second["id"],
        "title": "DESIGNER",
        "created_at": second["created_at"],
        "status": "disabled",
        "candidate_count": 0,
        "max_applications": 50,
        "applications_left": None,
        "public_token": second["public_token"],
    }


async def test_list_shows_each_roles_current_token_also_after_a_regenerate(
    database_client: AsyncClient, auth_headers: Headers
) -> None:
    # S2-B20, D-68: the list token is the one the role page shows
    kept = await create_role(database_client, auth_headers)
    regenerated = await create_role(database_client, auth_headers)
    old_token = regenerated["public_token"]

    new_token = (
        await database_client.post(
            f"/roles/{regenerated['id']}/public-token", headers=auth_headers
        )
    ).json()["public_token"]

    roles = (await database_client.get("/roles", headers=auth_headers)).json()["roles"]

    tokens = {role["id"]: role["public_token"] for role in roles}
    assert tokens == {kept["id"]: kept["public_token"], regenerated["id"]: new_token}
    assert new_token != old_token


async def test_list_never_shows_another_users_roles_or_tokens(
    database_client: AsyncClient, auth_headers: Headers, other_auth_headers: Headers
) -> None:
    # S1-B6, D-68: the token joins the list item, who can read it does not change
    mine = await create_role(database_client, auth_headers)
    theirs = await create_role(database_client, other_auth_headers)

    response = await database_client.get("/roles", headers=auth_headers)

    assert [role["id"] for role in response.json()["roles"]] == [mine["id"]]
    assert theirs["id"] not in response.text
    assert theirs["public_token"] not in response.text


async def test_applications_left_is_shown_for_an_accepting_role_near_its_maximum(
    database_client: AsyncClient, auth_headers: Headers
) -> None:
    # S2-AC27. With no candidates yet (Spec 3), "near the maximum" needs a small max.
    near = await create_role(
        database_client, auth_headers, max_applications=ROLE_NEARLY_FULL_REMAINING
    )
    roomy = await create_role(
        database_client, auth_headers, max_applications=ROLE_NEARLY_FULL_REMAINING + 1
    )
    for role in (near, roomy):
        await database_client.put(
            f"/roles/{role['id']}/accepting-applications",
            json={"accepting_applications": True},
            headers=auth_headers,
        )
    await create_role(
        database_client, auth_headers, max_applications=ROLE_NEARLY_FULL_REMAINING
    )  # stays disabled

    roles = (await database_client.get("/roles", headers=auth_headers)).json()["roles"]

    assert [role["applications_left"] for role in roles] == [
        None,
        None,
        ROLE_NEARLY_FULL_REMAINING,
    ]


async def test_role_limit_holds_under_simultaneous_creations_and_frees_on_delete(
    database_client: AsyncClient, auth_headers: Headers
) -> None:
    # S2-AC3, S2-B3, S2-E15, S2-E14
    roles = [
        await create_role(database_client, auth_headers)
        for _ in range(MAX_ROLES_PER_USER - 1)
    ]

    responses = await asyncio.gather(
        database_client.post("/roles", json=role_payload(), headers=auth_headers),
        database_client.post("/roles", json=role_payload(), headers=auth_headers),
    )

    assert sorted(response.status_code for response in responses) == [201, 409]
    blocked = next(response for response in responses if response.status_code == 409)
    assert blocked.json()["error"]["code"] == "role_limit_reached"
    listed = (await database_client.get("/roles", headers=auth_headers)).json()
    assert len(listed["roles"]) == MAX_ROLES_PER_USER

    await database_client.delete(f"/roles/{roles[0]['id']}", headers=auth_headers)
    await create_role(database_client, auth_headers)


async def test_invalid_role_is_rejected_with_field_rules_and_nothing_is_saved(
    database_client: AsyncClient, auth_headers: Headers
) -> None:
    # S2-AC2, S2-AC25, architecture.md section 4 (fields list)
    response = await database_client.post(
        "/roles",
        json=role_payload(title=ARABIC_TITLE, required_skills=[]),
        headers=auth_headers,
    )

    assert response.status_code == 422
    assert response.json() == {
        "error": {
            "code": "validation_failed",
            "message": "Some fields are not valid.",
            "fields": [
                {"field": "title", "rule": "english_only"},
                {"field": "required_skills", "rule": "too_few"},
            ],
        }
    }
    assert ARABIC_TITLE not in response.text
    listed = await database_client.get("/roles", headers=auth_headers)
    assert listed.json() == {"roles": []}


async def test_wrong_types_get_the_same_error_shape_without_the_input(
    client: AsyncClient, auth_headers: Headers
) -> None:
    payload = role_payload(title=12345, max_applications="7")
    del payload["description"]

    response = await client.post("/roles", json=payload, headers=auth_headers)

    assert response.status_code == 422
    body = response.json()
    assert "detail" not in body
    assert body["error"]["code"] == "validation_failed"
    assert {(item["field"], item["rule"]) for item in body["error"]["fields"]} == {
        ("title", "invalid"),
        ("description", "required"),
        ("max_applications", "invalid"),
    }
    assert "12345" not in response.text


# --- Edit and versions ------------------------------------------------------------


async def test_description_and_criteria_changes_create_versions_and_keep_old_ones(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S2-AC4, S2-E5, S2-B4, S2-AC8 (no evaluation exists to start)
    role = await create_role(database_client, auth_headers)

    described = await save(
        database_client,
        auth_headers,
        role,
        description="A new description of the backend role.",
    )
    assert described.status_code == 200
    assert described.json()["current_version"] == 2

    criteria_changed = await save(
        database_client, auth_headers, described.json(), minimum_years=None
    )
    assert criteria_changed.json()["current_version"] == 3
    assert criteria_changed.json()["minimum_years"] is None

    versions = await stored_versions(database_engine, role["id"])
    assert [version["version_number"] for version in versions] == [1, 2, 3]
    assert versions[0]["description"] == role["description"]
    assert versions[0]["criteria"]["minimum_years"] == role["minimum_years"]
    assert versions[1]["criteria"]["minimum_years"] == role["minimum_years"]


async def test_title_and_maximum_changes_create_no_version(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S2-AC5, S2-B9; S2-AC28, S2-E24 (the new title is another role's title)
    await create_role(database_client, auth_headers, title="Staff Engineer")
    role = await create_role(database_client, auth_headers)

    saved = await save(
        database_client, auth_headers, role, title="staff engineer", max_applications=1
    )

    assert saved.status_code == 200
    assert saved.json()["title"] == "staff engineer"
    assert saved.json()["max_applications"] == 1
    assert saved.json()["current_version"] == 1
    assert saved.json()["edit_revision"] == 2
    assert len(await stored_versions(database_engine, role["id"])) == 1


async def test_saving_without_changes_or_with_reordered_skills_changes_nothing(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S2-AC6, S2-AC7, S2-E4
    role = await create_role(
        database_client, auth_headers, required_skills=["Python", "SQL", "Go"]
    )

    unchanged = await save(database_client, auth_headers, role)
    reordered = await save(
        database_client,
        auth_headers,
        role,
        required_skills=[" Go ", "Python", "SQL"],
        title=f"  {role['title']} ",
    )

    for response in (unchanged, reordered):
        assert response.status_code == 200
        assert response.json()["current_version"] == 1
        assert response.json()["edit_revision"] == 1
    assert len(await stored_versions(database_engine, role["id"])) == 1


async def test_skill_letter_case_and_criterion_order_count_as_changes(
    database_client: AsyncClient, auth_headers: Headers
) -> None:
    # Owner decision on S2-B4 normalization (Stage A plan)
    criteria = [
        {"name": "A", "description": "First criterion."},
        {"name": "B", "description": "Second criterion."},
    ]
    role = await create_role(database_client, auth_headers, custom_criteria=criteria)

    recased = await save(
        database_client, auth_headers, role, required_skills=["python", "PostgreSQL"]
    )
    reordered = await save(
        database_client,
        auth_headers,
        recased.json(),
        custom_criteria=list(reversed(criteria)),
    )

    assert recased.json()["current_version"] == 2
    assert reordered.json()["current_version"] == 3


async def test_stale_edit_is_rejected_and_changes_nothing(
    database_client: AsyncClient, auth_headers: Headers
) -> None:
    # S2-AC22, S2-B12, S2-E7: two tabs, second save
    role = await create_role(database_client, auth_headers)
    await save(database_client, auth_headers, role, title="Saved in the first tab")

    second_tab = await save(
        database_client,
        auth_headers,
        role,
        description="Saved in the second tab, which loaded the old revision.",
    )

    assert second_tab.status_code == 409
    assert second_tab.json()["error"]["code"] == "edit_conflict"
    current = (
        await database_client.get(f"/roles/{role['id']}", headers=auth_headers)
    ).json()
    assert current["title"] == "Saved in the first tab"
    assert current["description"] == role["description"]
    assert current["current_version"] == 1


async def test_double_save_creates_one_version(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S2-E20: two identical saves at the same moment
    role = await create_role(database_client, auth_headers)
    payload = edit_payload(role, description="A changed description for the role.")

    responses = await asyncio.gather(
        database_client.put(f"/roles/{role['id']}", json=payload, headers=auth_headers),
        database_client.put(f"/roles/{role['id']}", json=payload, headers=auth_headers),
    )

    assert sorted(response.status_code for response in responses) == [200, 409]
    assert len(await stored_versions(database_engine, role["id"])) == 2


async def test_versions_cannot_be_updated_in_the_database(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # D-31: the trigger is the second line of defense
    role = await create_role(database_client, auth_headers)

    with pytest.raises(DBAPIError, match="immutable"):
        async with database_engine.begin() as connection:
            await connection.execute(
                text("UPDATE role_versions SET description = 'x' WHERE role_id = :id"),
                {"id": UUID(role["id"])},
            )


# --- Link controls ----------------------------------------------------------------


async def test_link_controls_change_state_without_versions_or_conflicts(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S2-B7, S2-B8, S2-AC5, S2-AC13 (token part), S2-AC23
    role = await create_role(database_client, auth_headers)
    old_token = role["public_token"]

    enabled = await database_client.put(
        f"/roles/{role['id']}/accepting-applications",
        json={"accepting_applications": True},
        headers=auth_headers,
    )
    assert enabled.json()["status"] == "accepting"

    regenerated = await database_client.post(
        f"/roles/{role['id']}/public-token", headers=auth_headers
    )
    new_token = regenerated.json()["public_token"]
    assert new_token != old_token
    assert len(new_token) == PUBLIC_TOKEN_LENGTH
    assert regenerated.json()["accepting_applications"] is True
    assert await role_ids_with_token(database_engine, old_token) == []
    assert await role_ids_with_token(database_engine, new_token) == [UUID(role["id"])]

    disabled = await database_client.put(
        f"/roles/{role['id']}/accepting-applications",
        json={"accepting_applications": False},
        headers=auth_headers,
    )
    assert disabled.json()["status"] == "disabled"
    assert disabled.json()["public_token"] == new_token
    assert disabled.json()["current_version"] == 1
    assert disabled.json()["edit_revision"] == 1

    # The edit form loaded before the three actions still saves.
    saved = await save(database_client, auth_headers, role, title="Still saves")
    assert saved.status_code == 200


# --- Delete -----------------------------------------------------------------------


async def test_delete_removes_the_role_and_its_versions(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S2-B10 (role and versions; candidates, evaluations, and files arrive in Spec 3)
    role = await create_role(database_client, auth_headers)
    await save(database_client, auth_headers, role, description="Second version text.")

    deleted = await database_client.delete(f"/roles/{role['id']}", headers=auth_headers)

    assert deleted.status_code == 200
    assert deleted.json() == {"deleted_candidates": 0}
    assert await stored_versions(database_engine, role["id"]) == []
    assert await role_ids_with_token(database_engine, role["public_token"]) == []
    again = await database_client.delete(f"/roles/{role['id']}", headers=auth_headers)
    assert again.status_code == 404


# --- Ownership --------------------------------------------------------------------


async def test_another_users_role_looks_exactly_like_a_missing_one(
    database_client: AsyncClient, auth_headers: Headers, other_auth_headers: Headers
) -> None:
    # S2-AC19, S2-B11, S1-AC10, S1-E8
    role = await create_role(database_client, auth_headers)
    targets = [role["id"], str(uuid4()), "not-a-uuid"]

    for target in targets:
        answers = [
            await database_client.get(f"/roles/{target}", headers=other_auth_headers),
            await database_client.put(
                f"/roles/{target}",
                json=edit_payload(role, title="Taken over"),
                headers=other_auth_headers,
            ),
            await database_client.put(
                f"/roles/{target}/accepting-applications",
                json={"accepting_applications": True},
                headers=other_auth_headers,
            ),
            await database_client.post(
                f"/roles/{target}/public-token", headers=other_auth_headers
            ),
            await database_client.delete(
                f"/roles/{target}", headers=other_auth_headers
            ),
        ]
        for answer in answers:
            assert answer.status_code == 404
            assert answer.json() == {
                "error": {"code": "not_found", "message": "Not found."}
            }

    unchanged = (
        await database_client.get(f"/roles/{role['id']}", headers=auth_headers)
    ).json()
    assert unchanged == role
