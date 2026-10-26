"""The comparison endpoint of Spec 7 against the development database (D-48). Roles get
their versions through the Spec 2 edit endpoint; evaluations are seeded with SQL on
chosen versions (tests/history/history_requests.py). The counts come from the
constants, never from literals."""

from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.constants import MAX_COMPARE_CANDIDATES, MIN_COMPARE_CANDIDATES
from app.evaluations.models import Evaluation
from tests.history.history_requests import (
    SUMMARY,
    HistoryCandidate,
    VersionEvaluation,
    edit_role,
    on,
    seed_history,
)
from tests.history.test_history_api import snapshot
from tests.roles.role_requests import Headers, create_role

pytestmark = pytest.mark.anyio

NOT_FOUND = {"error": {"code": "not_found", "message": "Not found."}}
INTERNAL_FIELDS = ("model", "prompt_version", "test-model", "test-prompt")
COLUMN_FIELDS = {
    "candidate_id",
    "evaluation_id",
    "name",
    "email",
    "score",
    "fit_label",
    "estimated_years",
    "evaluated_at",
    "summary",
    "strengths",
    "gaps",
    "interview_focus",
    "newer_version",
}


def comparison_url(role_id: str, version: int | str) -> str:
    return f"/roles/{role_id}/versions/{version}/comparison"


async def compare(
    client: AsyncClient,
    headers: Headers,
    role_id: str,
    version: int | str,
    candidate_ids: list[UUID] | list[str],
) -> Response:
    return await client.get(
        comparison_url(role_id, version),
        params={"candidate_id": [str(item) for item in candidate_ids]},
        headers=headers,
    )


async def compared(
    client: AsyncClient,
    headers: Headers,
    role_id: str,
    version: int,
    candidate_ids: list[UUID],
) -> dict[str, Any]:
    response = await compare(client, headers, role_id, version, candidate_ids)
    assert response.status_code == 200, response.text
    return response.json()


def column_ids(body: dict[str, Any]) -> list[UUID]:
    return [UUID(column["candidate_id"]) for column in body["candidates"]]


def removed_ids(body: dict[str, Any]) -> list[UUID]:
    return [UUID(item["candidate_id"]) for item in body["removed"]]


async def set_evaluation_text(
    engine: AsyncEngine, candidate_id: UUID, **values: Any
) -> None:
    """Test-only: gives a seeded candidate's evaluations their own text."""
    async with engine.begin() as connection:
        await connection.execute(
            update(Evaluation)
            .where(Evaluation.candidate_id == candidate_id)
            .values(**values)
        )


async def role_with_two_versions(
    client: AsyncClient, headers: Headers
) -> dict[str, Any]:
    role = await create_role(client, headers)
    return await edit_role(client, headers, role, minimum_years=8)


# --- Columns (S7-B6, S7-B7) ---------------------------------------------------------


async def test_each_column_shows_that_versions_evaluation_in_selection_order(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await role_with_two_versions(database_client, auth_headers)
    # Re-evaluated on version 1 (S7-E3), then once more on version 2 (S7-B7).
    re_evaluated = HistoryCandidate(
        name="Tomás Herrera",
        evaluations=(
            VersionEvaluation(1, 40),
            VersionEvaluation(1, 62, years=6),
            VersionEvaluation(2, 91),
        ),
    )
    seeds = [re_evaluated, on(1, 88, years=9), on(1, 20)]
    assert MIN_COMPARE_CANDIDATES <= len(seeds) <= MAX_COMPARE_CANDIDATES
    re_evaluated_id, high_id, low_id = await seed_history(
        database_engine, role["id"], seeds
    )
    await set_evaluation_text(
        database_engine,
        high_id,
        summary="Led the payments platform.",
        strengths=["Python.", "PostgreSQL."],
        gaps=["No FastAPI."],
        interview_focus=["Ownership.", "Scaling."],
    )
    # Not the score order and not the seed order: the order of selection.
    selection = [low_id, re_evaluated_id, high_id]

    body = await compared(database_client, auth_headers, role["id"], 1, selection)

    # Header (S7-AC8): role title and criteria version.
    assert (body["role_title"], body["version_number"]) == (role["title"], 1)
    assert (body["status"], body["removed"]) == ("ready", [])
    # One column per candidate in selection order, nothing ranked (S7-AC6, S7-B8).
    assert column_ids(body) == selection
    low, re_evaluated_column, high = body["candidates"]
    # Exactly the dialog's fields (S7-AC7), no rank or best marker (S7-AC10).
    for column in body["candidates"]:
        assert set(column) == COLUMN_FIELDS
    assert high == {
        "candidate_id": str(high_id),
        "evaluation_id": high["evaluation_id"],
        "name": "Jane Doe",
        "email": high["email"],
        "score": 88,
        "fit_label": "strong",
        "estimated_years": 9,
        "evaluated_at": high["evaluated_at"],
        "summary": "Led the payments platform.",
        "strengths": ["Python.", "PostgreSQL."],
        "gaps": ["No FastAPI."],
        "interview_focus": ["Ownership.", "Scaling."],
        "newer_version": None,
    }
    # The latest evaluation of this version, not the overall latest (S7-E3), with the
    # newer version noted (S7-AC9).
    assert (
        re_evaluated_column["name"],
        re_evaluated_column["score"],
        re_evaluated_column["fit_label"],
        re_evaluated_column["estimated_years"],
        re_evaluated_column["newer_version"],
    ) == ("Tomás Herrera", 62, "possible", 6, 2)
    # Empty gaps and years are sent empty (S7-E9, S7-E10).
    assert (low["gaps"], low["estimated_years"], low["summary"]) == ([], None, SUMMARY)
    assert low["fit_label"] == "weak"
    # The link of each column opens that version's evaluation page (S7-B7).
    page = await database_client.get(
        f"/roles/{role['id']}/candidates/{re_evaluated_id}/evaluations/"
        f"{re_evaluated_column['evaluation_id']}",
        headers=auth_headers,
    )
    assert (page.json()["criteria_version"], page.json()["score"]) == (1, 62)


async def test_the_newer_versions_comparison_has_no_newer_note(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await role_with_two_versions(database_client, auth_headers)
    on_both = HistoryCandidate(
        evaluations=(VersionEvaluation(1, 40), VersionEvaluation(2, 91))
    )
    seeds = [on_both, on(2, 70)]
    assert MIN_COMPARE_CANDIDATES <= len(seeds) <= MAX_COMPARE_CANDIDATES
    ids = await seed_history(database_engine, role["id"], seeds)

    body = await compared(database_client, auth_headers, role["id"], 2, ids)

    assert body["version_number"] == 2
    assert [column["score"] for column in body["candidates"]] == [91, 70]
    assert [column["newer_version"] for column in body["candidates"]] == [None, None]


# --- The request rules (S7-B10, S7-AC14) --------------------------------------------


async def test_the_minimum_and_the_maximum_are_accepted(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    ids = await seed_history(
        database_engine,
        role["id"],
        [on(1, 50 + index) for index in range(MAX_COMPARE_CANDIDATES)],
    )
    for count in (MIN_COMPARE_CANDIDATES, MAX_COMPARE_CANDIDATES):
        body = await compared(database_client, auth_headers, role["id"], 1, ids[:count])
        assert (body["status"], column_ids(body)) == ("ready", ids[:count])


async def test_too_few_too_many_duplicate_and_malformed_ids_are_rejected(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    ids = await seed_history(
        database_engine,
        role["id"],
        [on(1, 50 + index) for index in range(MAX_COMPARE_CANDIDATES)],
    )
    extra = uuid4()
    cases: list[tuple[list[str], str]] = [
        ([], "too_few"),
        ([str(item) for item in ids[: MIN_COMPARE_CANDIDATES - 1]], "too_few"),
        ([str(item) for item in [*ids, extra]], "too_many"),
        ([str(ids[0]), str(ids[0]).upper()], "duplicate"),
        ([str(ids[0]), "not-an-id"], "invalid"),
    ]
    for candidate_ids, rule in cases:
        response = await compare(
            database_client, auth_headers, role["id"], 1, candidate_ids
        )
        assert response.status_code == 422, candidate_ids
        assert response.json() == {
            "error": {
                "code": "validation_failed",
                "message": "Some fields are not valid.",
                "fields": [{"field": "candidate_id", "rule": rule}],
            }
        }, candidate_ids


# --- Removed candidates (S7-B10, S7-AC12) -------------------------------------------


async def test_a_deleted_candidate_is_removed_and_the_rest_are_compared(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    ids = await seed_history(
        database_engine,
        role["id"],
        [on(1, 50 + index) for index in range(MIN_COMPARE_CANDIDATES + 1)],
    )
    deleted_id, *kept = ids
    response = await database_client.delete(
        f"/roles/{role['id']}/candidates/{deleted_id}", headers=auth_headers
    )
    assert response.status_code == 204

    body = await compared(database_client, auth_headers, role["id"], 1, ids)

    assert body["status"] == "ready"
    assert column_ids(body) == kept
    # The id only: nothing else of a removed candidate is sent.
    assert body["removed"] == [{"candidate_id": str(deleted_id)}]


async def test_too_few_left_gives_no_comparison(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    ids = await seed_history(
        database_engine,
        role["id"],
        [on(1, 50 + index) for index in range(MIN_COMPARE_CANDIDATES)],
    )
    deleted_id, *_ = ids
    response = await database_client.delete(
        f"/roles/{role['id']}/candidates/{deleted_id}", headers=auth_headers
    )
    assert response.status_code == 204

    body = await compared(database_client, auth_headers, role["id"], 1, ids)

    assert (body["status"], body["candidates"]) == ("too_few_left", [])
    assert removed_ids(body) == [deleted_id]
    assert (body["role_title"], body["version_number"]) == (role["title"], 1)


async def test_unknown_and_another_users_candidates_are_removed_alike(
    database_client: AsyncClient,
    auth_headers: Headers,
    other_auth_headers: Headers,
    database_engine: AsyncEngine,
) -> None:
    role = await create_role(database_client, auth_headers)
    other_role = await create_role(database_client, other_auth_headers)
    ids = await seed_history(
        database_engine,
        role["id"],
        [on(1, 50 + index) for index in range(MIN_COMPARE_CANDIDATES)],
    )
    [other_users_id] = await seed_history(
        database_engine, other_role["id"], [on(1, 99)]
    )
    never_existed = uuid4()
    selection = [*ids, other_users_id, never_existed]
    assert len(selection) <= MAX_COMPARE_CANDIDATES

    body = await compared(database_client, auth_headers, role["id"], 1, selection)

    # Another user's candidate looks exactly like one that does not exist, and none of
    # its data is sent (S7-AC13, S1-B6).
    assert column_ids(body) == ids
    assert body["removed"] == [
        {"candidate_id": str(other_users_id)},
        {"candidate_id": str(never_existed)},
    ]
    assert str(other_users_id) not in str(body["candidates"])


# --- Not found (S7-B11, S7-AC13) ----------------------------------------------------


async def test_another_users_role_and_unknown_versions_are_not_found(
    database_client: AsyncClient,
    auth_headers: Headers,
    other_auth_headers: Headers,
    database_engine: AsyncEngine,
) -> None:
    role = await create_role(database_client, auth_headers)
    ids = await seed_history(
        database_engine,
        role["id"],
        [on(1, 50 + index) for index in range(MIN_COMPARE_CANDIDATES)],
    )
    cases: list[tuple[str, int | str, Headers]] = [
        # The role in the address is another user's (S7-AC13).
        (role["id"], 1, other_auth_headers),
        # A missing role (S7-E12, a deleted role) and a malformed one.
        (str(uuid4()), 1, auth_headers),
        ("not-a-uuid", 1, auth_headers),
        # A version that does not exist or is not a number (S6-E9).
        (role["id"], 2, auth_headers),
        (role["id"], "abc", auth_headers),
        (role["id"], "0", auth_headers),
    ]
    for role_id, version, headers in cases:
        response = await compare(database_client, headers, role_id, version, ids)
        assert (response.status_code, response.json()) == (404, NOT_FOUND), (
            role_id,
            version,
        )
    response = await compare(database_client, {}, role["id"], 1, ids)
    assert response.status_code == 401


async def test_the_owners_candidate_from_another_role_or_version_is_not_found(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await role_with_two_versions(database_client, auth_headers)
    second_role = await create_role(database_client, auth_headers)
    ids = await seed_history(
        database_engine,
        role["id"],
        [on(1, 50 + index) for index in range(MIN_COMPARE_CANDIDATES - 1)]
        + [on(2, 80)],
    )
    *on_first, only_on_second = ids
    [from_second_role] = await seed_history(
        database_engine, second_role["id"], [on(1, 70)]
    )

    for wrong in (only_on_second, from_second_role):
        response = await compare(
            database_client, auth_headers, role["id"], 1, [*on_first, wrong]
        )
        # S7-AC13: rejected with Not found, no data.
        assert (response.status_code, response.json()) == (404, NOT_FOUND), wrong


# --- Read only (S7-B9, S7-AC17) -----------------------------------------------------


async def test_comparing_changes_nothing_and_never_shows_internal_fields(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await role_with_two_versions(database_client, auth_headers)
    # One candidate is being re-evaluated: comparing must not start or change it.
    re_evaluating = HistoryCandidate(
        status="processing", evaluations=(VersionEvaluation(1, 55),)
    )
    seeds = [re_evaluating, on(1, 80)]
    assert MIN_COMPARE_CANDIDATES <= len(seeds) <= MAX_COMPARE_CANDIDATES
    ids = await seed_history(database_engine, role["id"], seeds)
    before = await snapshot(database_engine, role["id"])

    response = await compare(database_client, auth_headers, role["id"], 1, ids)

    assert response.status_code == 200
    assert column_ids(response.json()) == ids
    assert await snapshot(database_engine, role["id"]) == before
    # S5-AC25: neither the model nor the prompt version is ever sent.
    for internal in INTERNAL_FIELDS:
        assert internal not in response.text
