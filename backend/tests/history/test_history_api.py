"""The History endpoints of Spec 6 against the development database (D-48). Roles get
their versions through the Spec 2 edit endpoint; evaluations are seeded with SQL on
chosen versions (history_requests.py)."""

from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncEngine

from app.applications.models import Candidate
from app.core.constants import CANDIDATES_PAGE_SIZE
from app.evaluations.models import Evaluation
from app.roles.models import Role, RoleVersion
from tests.history.history_requests import (
    SUMMARY,
    HistoryCandidate,
    VersionEvaluation,
    edit_role,
    on,
    seed_history,
)
from tests.roles.role_requests import Headers, create_role, role_payload

pytestmark = pytest.mark.anyio

NOT_FOUND = {"error": {"code": "not_found", "message": "Not found."}}
INTERNAL_FIELDS = ("model", "prompt_version", "test-model", "test-prompt")


def versions_url(role_id: str) -> str:
    return f"/roles/{role_id}/versions"


def version_url(role_id: str, version: int | str) -> str:
    return f"{versions_url(role_id)}/{version}"


def version_candidates_url(role_id: str, version: int | str) -> str:
    return f"{version_url(role_id, version)}/candidates"


def evaluations_url(role_id: str, candidate_id: UUID | str) -> str:
    return f"/roles/{role_id}/candidates/{candidate_id}/evaluations"


def evaluation_url(
    role_id: str, candidate_id: UUID | str, evaluation_id: UUID | str
) -> str:
    return f"{evaluations_url(role_id, candidate_id)}/{evaluation_id}"


async def read(client: AsyncClient, headers: Headers, url: str, **query: Any) -> Any:
    response = await client.get(url, params=query, headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


async def version_rows(
    client: AsyncClient, headers: Headers, role_id: str, version: int, **query: Any
) -> dict[UUID, dict[str, Any]]:
    page = await read(
        client, headers, version_candidates_url(role_id, version), **query
    )
    return {UUID(row["candidate_id"]): row for row in page["candidates"]}


async def role_with_three_versions(
    client: AsyncClient, headers: Headers
) -> dict[str, Any]:
    """Version 1, a description change (2), then a criteria change (3)."""
    role = await create_role(client, headers)
    role = await edit_role(
        client, headers, role, description="Design and run our hiring services."
    )
    return await edit_role(client, headers, role, required_skills=["Python", "Go"])


# --- Versions list and version details (S6-B1 to S6-B3) ----------------------------


async def test_versions_list_newest_first_with_current_label_and_counts(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await role_with_three_versions(database_client, auth_headers)
    # Title and maximum only: no version (S6-AC3).
    role = await edit_role(
        database_client, auth_headers, role, title="Staff Engineer", max_applications=9
    )
    twice_on_one = HistoryCandidate(
        evaluations=(VersionEvaluation(1, 40), VersionEvaluation(1, 60))
    )
    one_then_two = HistoryCandidate(
        evaluations=(VersionEvaluation(1, 50), VersionEvaluation(2, 70))
    )
    first_still_running = HistoryCandidate(status="processing")
    await seed_history(
        database_engine,
        role["id"],
        [twice_on_one, one_then_two, on(3, 90), first_still_running],
    )

    listed = await read(database_client, auth_headers, versions_url(role["id"]))

    assert (listed["role_title"], listed["current_version"]) == ("Staff Engineer", 3)
    rows = listed["versions"]
    assert [row["version_number"] for row in rows] == [3, 2, 1]
    assert [row["is_current"] for row in rows] == [True, False, False]
    # Different candidates, not evaluations (S6-B1).
    assert [row["evaluated_candidate_count"] for row in rows] == [1, 1, 2]
    for row in rows:
        page = await read(
            database_client,
            auth_headers,
            version_candidates_url(role["id"], row["version_number"]),
        )
        # The count matches the version's list (S6-AC4).
        assert page["total_count"] == len(page["candidates"])
        assert page["total_count"] == row["evaluated_candidate_count"]


async def test_role_with_one_version_lists_it_as_current(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_history(database_engine, role["id"], [on(1, 80)])

    listed = await read(database_client, auth_headers, versions_url(role["id"]))
    [evaluation] = (
        await read(
            database_client, auth_headers, evaluations_url(role["id"], candidate_id)
        )
    )["evaluations"]
    shown = await read(
        database_client,
        auth_headers,
        evaluation_url(role["id"], candidate_id, evaluation["id"]),
    )
    rows = await version_rows(database_client, auth_headers, role["id"], 1)

    # S6-E1: one row, Current, and no older-version note anywhere.
    assert [
        (row["version_number"], row["is_current"]) for row in listed["versions"]
    ] == [(1, True)]
    assert shown["criteria_outdated"] is False
    assert rows[candidate_id]["newer_version"] is None


async def test_version_details_show_the_version_exactly_as_saved(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    original = role_payload()
    role = await role_with_three_versions(database_client, auth_headers)
    await seed_history(database_engine, role["id"], [on(1, 70), on(1, 75)])

    first = await read(database_client, auth_headers, version_url(role["id"], 1))
    current = await read(database_client, auth_headers, version_url(role["id"], 3))

    # Version 1 is unchanged after two later edits (S6-AC5).
    assert first["description"] == original["description"]
    assert first["required_skills"] == original["required_skills"]
    assert first["preferred_skills"] == original["preferred_skills"]
    assert first["minimum_years"] == original["minimum_years"]
    assert first["custom_criteria"] == original["custom_criteria"]
    assert (first["version_number"], first["is_current"]) == (1, False)
    assert first["evaluated_candidate_count"] == 2
    assert first["role_title"] == role["title"]
    assert "created_at" in first
    assert current["description"] == "Design and run our hiring services."
    assert current["required_skills"] == ["Python", "Go"]
    assert (current["is_current"], current["evaluated_candidate_count"]) == (True, 0)
    # Not part of a version (S6-B3).
    assert "max_applications" not in first
    assert "public_token" not in first


async def test_a_version_number_that_names_no_version_is_not_found(
    database_client: AsyncClient, auth_headers: Headers
) -> None:
    role = await create_role(database_client, auth_headers)
    # S6-E9: missing, not a number, not a whole number, not positive, too large for
    # the column, and digits of another script.
    for version in ("2", "0", "abc", "1.0", "-1", "99999999999", "١", "1 "):
        for url in (
            version_url(role["id"], version),
            version_candidates_url(role["id"], version),
        ):
            response = await database_client.get(url, headers=auth_headers)
            assert (response.status_code, response.json()) == (404, NOT_FOUND), url


# --- Candidates of a version (S6-B5 to S6-B9) --------------------------------------


async def test_each_version_lists_its_own_evaluation_of_a_candidate(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    role = await edit_role(
        database_client, auth_headers, role, required_skills=["Python", "Go"]
    )
    on_both = HistoryCandidate(
        evaluations=(
            VersionEvaluation(1, 40),
            VersionEvaluation(1, 60, years=4),
            VersionEvaluation(2, 85),
        )
    )
    only_first = on(1, 70)
    # A re-evaluation runs: the earlier evaluation stays in History (S6-E5).
    re_evaluating = HistoryCandidate(
        status="processing", evaluations=(VersionEvaluation(1, 55),)
    )
    # A failed re-evaluation adds no record (S6-E6).
    failed_retry = HistoryCandidate(
        evaluations=(VersionEvaluation(1, 65),), failure_reason="ai_unavailable"
    )
    # A first evaluation still runs: no evaluation, no row (S6-E4).
    first_running = HistoryCandidate(status="processing")
    ids = await seed_history(
        database_engine,
        role["id"],
        [on_both, only_first, re_evaluating, failed_retry, first_running],
    )
    on_both_id, only_first_id, re_evaluating_id, failed_retry_id, running_id = ids

    first = await version_rows(database_client, auth_headers, role["id"], 1)
    second = await version_rows(database_client, auth_headers, role["id"], 2)

    assert set(first) == {on_both_id, only_first_id, re_evaluating_id, failed_retry_id}
    assert set(second) == {on_both_id}
    # Once per version, the latest of that version, with each version's own score
    # (S6-AC8, S6-AC9).
    assert (first[on_both_id]["score"], first[on_both_id]["estimated_years"]) == (60, 4)
    assert second[on_both_id]["score"] == 85
    # The note names the version of the overall latest evaluation (S6-AC10).
    assert first[on_both_id]["newer_version"] == 2
    assert first[only_first_id]["newer_version"] is None
    assert second[on_both_id]["newer_version"] is None
    row = first[only_first_id]
    assert (row["score"], row["fit_label"], row["estimated_years"]) == (
        70,
        "possible",
        None,
    )
    assert {"name", "email", "evaluated_at", "evaluation_id"} <= row.keys()
    assert running_id not in first


async def test_a_version_nobody_was_evaluated_with_has_an_empty_list(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    await seed_history(database_engine, role["id"], [on(1, 80)])
    await edit_role(database_client, auth_headers, role, minimum_years=8)

    page = await read(
        database_client, auth_headers, version_candidates_url(role["id"], 2), page="3"
    )

    # S6-E2, S6-AC20.
    assert page["candidates"] == []
    assert (page["total_count"], page["matching_count"]) == (0, 0)
    assert (page["page"], page["page_count"]) == (1, 1)


async def test_filters_use_the_evaluation_shown_in_the_row(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    role = await edit_role(database_client, auth_headers, role, minimum_years=8)
    seeds = {
        "weak_49": on(1, 49, years=2),
        "possible_50": on(1, 50),
        "possible_74": on(1, 74, years=7),
        "strong_75": on(1, 75, years=5),
        "strong_90": on(1, 90, years=12),
        # Low on version 1, high on version 2: version 1's list uses the 30.
        "low_then_high": HistoryCandidate(
            evaluations=(VersionEvaluation(1, 30, years=3), VersionEvaluation(2, 95))
        ),
    }
    ids = await seed_history(database_engine, role["id"], list(seeds.values()))
    names = dict(zip(ids, seeds, strict=True))
    cases: list[tuple[dict[str, str], set[str]]] = [
        ({"fit": "weak"}, {"weak_49", "low_then_high"}),
        ({"fit": "possible"}, {"possible_50", "possible_74"}),
        ({"fit": "strong"}, {"strong_75", "strong_90"}),
        ({"score_min": "75"}, {"strong_75", "strong_90"}),
        ({"score_max": "50"}, {"weak_49", "possible_50", "low_then_high"}),
        # "Not estimated" drops out while a years filter is active.
        ({"years_min": "5"}, {"possible_74", "strong_75", "strong_90"}),
        ({"years_max": "5"}, {"weak_49", "strong_75", "low_then_high"}),
        ({"score_min": "70", "years_max": "7"}, {"possible_74", "strong_75"}),
        ({"fit": "strong", "score_max": "80"}, {"strong_75"}),
        ({"fit": "weak", "score_min": "60"}, set()),
        # Status does not apply here and is ignored (S6-B17).
        ({"status": "processing"}, set(seeds)),
        ({"status": "nonsense", "fit": "possible"}, {"possible_50", "possible_74"}),
    ]
    for query, expected in cases:
        page = await read(
            database_client,
            auth_headers,
            version_candidates_url(role["id"], 1),
            **query,
        )
        listed = {names[UUID(row["candidate_id"])] for row in page["candidates"]}
        assert listed == expected, query
        assert page["matching_count"] == len(expected), query
        assert page["total_count"] == len(seeds), query


async def test_invalid_filters_get_the_spec_4_errors(
    database_client: AsyncClient, auth_headers: Headers
) -> None:
    role = await create_role(database_client, auth_headers)
    response = await database_client.get(
        version_candidates_url(role["id"], 1),
        params={
            "fit": "best",
            "score_min": "4.5",
            "score_max": "120",
            "years_min": "9",
            "years_max": "3",
            "sort": "name",
        },
        headers=auth_headers,
    )
    assert response.status_code == 422
    body = response.json()["error"]
    assert body["code"] == "validation_failed"
    assert body["fields"] == [
        {"field": "fit", "rule": "invalid"},
        {"field": "sort", "rule": "invalid"},
        {"field": "score_min", "rule": "not_whole_number"},
        {"field": "score_max", "rule": "out_of_range"},
        {"field": "years_min", "rule": "min_above_max"},
    ]


async def test_sorts_and_pages_show_each_candidate_once(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    # Twelve candidates, later seeds evaluated later; scores repeat for the ties.
    scores = [60, 80, 60, 95, 10, 80, 45, 60, 70, 99, 20, 80]
    ids = await seed_history(
        database_engine, role["id"], [on(1, score) for score in scores]
    )
    newest = list(reversed(ids))
    by_score = sorted(zip(scores, range(len(ids)), ids), key=lambda item: item[:2])

    async def all_pages(sort: str | None) -> list[UUID]:
        listed: list[UUID] = []
        for page_number in (1, 2):
            query = {"page": str(page_number)} | (
                {} if sort is None else {"sort": sort}
            )
            page = await read(
                database_client,
                auth_headers,
                version_candidates_url(role["id"], 1),
                **query,
            )
            assert (page["page_count"], page["page_size"]) == (2, CANDIDATES_PAGE_SIZE)
            listed += [UUID(row["candidate_id"]) for row in page["candidates"]]
        return listed

    # Newest evaluation first by default (S6-B8); every candidate exactly once.
    assert await all_pages(None) == newest
    assert await all_pages("newest") == newest
    # Equal scores newest evaluation first.
    descending = [
        candidate_id
        for _, _, candidate_id in sorted(
            by_score, key=lambda item: (-item[0], -item[1])
        )
    ]
    ascending = [
        candidate_id
        for _, _, candidate_id in sorted(by_score, key=lambda item: (item[0], -item[1]))
    ]
    assert await all_pages("score_desc") == descending
    assert await all_pages("score_asc") == ascending
    # S6-E10: beyond the last page gives the last page; an invalid page gives page 1.
    beyond = await read(
        database_client, auth_headers, version_candidates_url(role["id"], 1), page="9"
    )
    assert beyond["page"] == 2
    assert len(beyond["candidates"]) == len(ids) - CANDIDATES_PAGE_SIZE
    invalid = await read(
        database_client, auth_headers, version_candidates_url(role["id"], 1), page="x"
    )
    assert invalid["page"] == 1


# --- Evaluations of one candidate (S6-B11 to S6-B13) -------------------------------


async def test_candidate_evaluations_newest_first_with_the_latest_marked(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    role = await edit_role(database_client, auth_headers, role, minimum_years=8)
    over_time = HistoryCandidate(
        evaluations=(
            VersionEvaluation(1, 40),
            VersionEvaluation(1, 55),
            VersionEvaluation(2, 81),
        ),
        # The last re-evaluation failed: no record (S6-E6).
        failure_reason="invalid_result",
    )
    candidate_id, running_id = await seed_history(
        database_engine, role["id"], [over_time, HistoryCandidate(status="processing")]
    )

    listed = (
        await read(
            database_client, auth_headers, evaluations_url(role["id"], candidate_id)
        )
    )["evaluations"]
    running = await read(
        database_client, auth_headers, evaluations_url(role["id"], running_id)
    )

    assert [(row["score"], row["criteria_version"]) for row in listed] == [
        (81, 2),
        (55, 1),
        (40, 1),
    ]
    assert [row["is_latest"] for row in listed] == [True, False, False]
    assert [row["fit_label"] for row in listed] == ["strong", "possible", "weak"]
    assert listed[0]["evaluated_at"] > listed[1]["evaluated_at"]
    assert running == {"evaluations": []}


async def test_evaluation_page_shows_the_full_result_and_its_notes(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    role = await edit_role(database_client, auth_headers, role, minimum_years=8)
    [candidate_id] = await seed_history(
        database_engine,
        role["id"],
        [
            HistoryCandidate(
                name="Daniel Okafor",
                evaluations=(
                    VersionEvaluation(1, 62, years=6, text_truncated=True),
                    VersionEvaluation(2, 77),
                ),
            )
        ],
    )
    latest, older = (
        await read(
            database_client, auth_headers, evaluations_url(role["id"], candidate_id)
        )
    )["evaluations"]

    old = await read(
        database_client,
        auth_headers,
        evaluation_url(role["id"], candidate_id, older["id"]),
    )
    new = await read(
        database_client,
        auth_headers,
        evaluation_url(role["id"], candidate_id, latest["id"]),
    )

    assert old == {
        "id": older["id"],
        "candidate_id": str(candidate_id),
        "candidate_name": "Daniel Okafor",
        "score": 62,
        "fit_label": "possible",
        "summary": SUMMARY,
        "strengths": ["Python."],
        "gaps": [],
        "interview_focus": ["System design."],
        "estimated_years": 6,
        "criteria_version": 1,
        "evaluated_at": older["evaluated_at"],
        "text_truncated": True,
        # S6-B13, S6-AC16, S6-AC21.
        "criteria_outdated": True,
        "is_latest": False,
    }
    assert (new["criteria_version"], new["criteria_outdated"]) == (2, False)
    assert (new["is_latest"], new["text_truncated"]) == (True, False)
    # A title change does not make an evaluation outdated (S5-AC27).
    await edit_role(database_client, auth_headers, role, title="Renamed")
    renamed = await read(
        database_client,
        auth_headers,
        evaluation_url(role["id"], candidate_id, latest["id"]),
    )
    assert renamed["criteria_outdated"] is False


# --- Ownership (S6-B15) ------------------------------------------------------------


async def test_another_users_history_looks_exactly_like_a_missing_one(
    database_client: AsyncClient,
    auth_headers: Headers,
    other_auth_headers: Headers,
    database_engine: AsyncEngine,
) -> None:
    role = await create_role(database_client, auth_headers)
    second_role = await create_role(database_client, auth_headers)
    candidate_id, other_candidate_id = await seed_history(
        database_engine, role["id"], [on(1, 70), on(1, 80)]
    )
    [evaluation] = (
        await read(
            database_client, auth_headers, evaluations_url(role["id"], candidate_id)
        )
    )["evaluations"]
    evaluation_id = evaluation["id"]
    every_endpoint = [
        versions_url(role["id"]),
        version_url(role["id"], 1),
        version_candidates_url(role["id"], 1),
        evaluations_url(role["id"], candidate_id),
        evaluation_url(role["id"], candidate_id, evaluation_id),
    ]

    async def assert_not_found(url: str, headers: Headers) -> None:
        response = await database_client.get(url, headers=headers)
        assert (response.status_code, response.json()) == (404, NOT_FOUND), url

    # Another user, on every endpoint (S6-AC17).
    for url in every_endpoint:
        await assert_not_found(url, other_auth_headers)
    # The same owner, but the wrong role for the candidate, or the wrong candidate for
    # the evaluation.
    for url in (
        evaluations_url(second_role["id"], candidate_id),
        evaluation_url(second_role["id"], candidate_id, evaluation_id),
        evaluation_url(role["id"], other_candidate_id, evaluation_id),
    ):
        await assert_not_found(url, auth_headers)
    # Missing and malformed ids.
    for url in (
        versions_url(str(uuid4())),
        version_url(str(uuid4()), 1),
        evaluations_url(role["id"], uuid4()),
        evaluation_url(role["id"], candidate_id, uuid4()),
        versions_url("not-a-uuid"),
        evaluations_url(role["id"], "not-a-uuid"),
        evaluation_url(role["id"], candidate_id, "not-a-uuid"),
    ):
        await assert_not_found(url, auth_headers)
    for url in every_endpoint:
        response = await database_client.get(url)
        assert response.status_code == 401, url


# --- Deleting and read only (S6-B14, S6-B16) ---------------------------------------


async def test_a_deleted_candidate_leaves_every_history_page(
    public_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(public_client, auth_headers)
    role = await edit_role(public_client, auth_headers, role, minimum_years=8)
    on_both = HistoryCandidate(
        evaluations=(VersionEvaluation(1, 50), VersionEvaluation(2, 90))
    )
    deleted_id, kept_id = await seed_history(
        database_engine, role["id"], [on_both, on(1, 70)]
    )
    [latest, _] = (
        await read(public_client, auth_headers, evaluations_url(role["id"], deleted_id))
    )["evaluations"]

    response = await public_client.delete(
        f"/roles/{role['id']}/candidates/{deleted_id}", headers=auth_headers
    )
    assert response.status_code == 204

    listed = await read(public_client, auth_headers, versions_url(role["id"]))
    assert [row["evaluated_candidate_count"] for row in listed["versions"]] == [0, 1]
    assert set(await version_rows(public_client, auth_headers, role["id"], 1)) == {
        kept_id
    }
    assert await version_rows(public_client, auth_headers, role["id"], 2) == {}
    for url in (
        evaluations_url(role["id"], deleted_id),
        evaluation_url(role["id"], deleted_id, latest["id"]),
    ):
        response = await public_client.get(url, headers=auth_headers)
        assert (response.status_code, response.json()) == (404, NOT_FOUND), url


async def snapshot(engine: AsyncEngine, role_id: str) -> list[Any]:
    """Every row of the role in the four tables."""
    async with engine.connect() as connection:
        role_uuid = UUID(role_id)
        statements = [
            select(Role.__table__).where(Role.id == role_uuid),
            select(RoleVersion.__table__)
            .where(RoleVersion.role_id == role_uuid)
            .order_by(RoleVersion.version_number),
            select(Candidate.__table__)
            .where(Candidate.role_id == role_uuid)
            .order_by(Candidate.id),
            select(Evaluation.__table__)
            .join(Candidate, Candidate.id == Evaluation.candidate_id)
            .where(Candidate.role_id == role_uuid)
            .order_by(Evaluation.id),
        ]
        return [list((await connection.execute(item)).all()) for item in statements]


async def test_history_reads_change_nothing_and_never_show_internal_fields(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    role = await edit_role(database_client, auth_headers, role, minimum_years=8)
    candidate_id, running_id = await seed_history(
        database_engine,
        role["id"],
        [
            HistoryCandidate(
                evaluations=(VersionEvaluation(1, 50), VersionEvaluation(2, 90))
            ),
            HistoryCandidate(status="processing"),
        ],
    )
    before = await snapshot(database_engine, role["id"])

    responses: list[Response] = []
    for url in (
        versions_url(role["id"]),
        version_url(role["id"], 1),
        version_url(role["id"], 2),
        version_candidates_url(role["id"], 1),
        version_candidates_url(role["id"], 2),
        evaluations_url(role["id"], candidate_id),
        evaluations_url(role["id"], running_id),
    ):
        responses.append(await database_client.get(url, headers=auth_headers))
    for item in responses[5].json()["evaluations"]:
        responses.append(
            await database_client.get(
                evaluation_url(role["id"], candidate_id, item["id"]),
                headers=auth_headers,
            )
        )

    assert all(response.status_code == 200 for response in responses)
    # S6-B14: no row was created, changed, or removed, and no evaluation started (the
    # processing candidate's queue columns are unchanged).
    assert await snapshot(database_engine, role["id"]) == before
    # S5-AC25, S6-AC15: neither the model nor the prompt version is ever sent.
    for response in responses:
        for internal in INTERNAL_FIELDS:
            assert internal not in response.text, response.url
