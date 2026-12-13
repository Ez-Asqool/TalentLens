"""The candidate endpoints of Spec 4 against the development database (D-48), with
the CV bucket replaced by a fake. Candidates and evaluations are seeded with SQL
(candidate_requests.py), so no test waits for a PDF job, except the one that applies
through the public form after a delete (S2-AC17, S3-AC12)."""

from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import func, insert, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.constants import CANDIDATES_PAGE_SIZE, CV_LINK_EXPIRY_MINUTES
from app.core.file_cleanup import FileCleanup
from app.evaluations.models import Evaluation
from app.roles.models import RoleVersion
from tests.applications.application_requests import (
    RECEIVED,
    cleanup_rows,
    create_open_role,
    submit,
)
from tests.candidates.candidate_requests import (
    SeedCandidate,
    SeedEvaluation,
    count_evaluations,
    evaluated,
    evaluation_row,
    seed_candidates,
)
from tests.fake_storage import FakeStorage
from tests.roles.role_requests import Headers, create_role

pytestmark = pytest.mark.anyio

NOT_FOUND = {"error": {"code": "not_found", "message": "Not found."}}
SECONDS_PER_MINUTE = 60


def candidates_url(role_id: str) -> str:
    return f"/roles/{role_id}/candidates"


def candidate_url(role_id: str, candidate_id: UUID | str) -> str:
    return f"{candidates_url(role_id)}/{candidate_id}"


async def list_page(
    client: AsyncClient, headers: Headers, role_id: str, **query: Any
) -> dict[str, Any]:
    response = await client.get(candidates_url(role_id), params=query, headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


def listed_ids(page: dict[str, Any]) -> list[UUID]:
    return [UUID(row["id"]) for row in page["candidates"]]


# --- List ----------------------------------------------------------------------


async def test_list_shows_only_the_roles_candidates_newest_first(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    other_role = await create_role(database_client, auth_headers)
    ids = await seed_candidates(
        database_engine,
        role["id"],
        [SeedCandidate(status="processing"), evaluated(80, 6), SeedCandidate("failed")],
    )
    await seed_candidates(database_engine, other_role["id"], [evaluated(90)])

    page = await list_page(database_client, auth_headers, role["id"])

    assert listed_ids(page) == list(reversed(ids))
    failed, scored, processing = page["candidates"]
    assert scored["score"] == 80
    assert scored["fit_label"] == "strong"
    assert scored["estimated_years"] == 6
    assert {"name", "email", "applied_at", "status"} <= scored.keys()
    for unscored in (failed, processing):
        assert (unscored["score"], unscored["fit_label"]) == (None, None)
    assert page["total_count"] == page["matching_count"] == 3
    assert (page["page"], page["page_count"], page["page_size"]) == (
        1,
        1,
        CANDIDATES_PAGE_SIZE,
    )
    # The same count as the role page counter (S4-B3, S2-B16).
    role_page = await database_client.get(f"/roles/{role['id']}", headers=auth_headers)
    assert role_page.json()["candidate_count"] == 3


async def test_role_without_candidates_lists_nothing(
    database_client: AsyncClient, auth_headers: Headers
) -> None:
    role = await create_role(database_client, auth_headers)
    page = await list_page(database_client, auth_headers, role["id"], page="4")
    assert page["candidates"] == []
    assert (page["page"], page["page_count"], page["total_count"]) == (1, 1, 0)


async def test_another_users_resources_look_exactly_like_missing_ones(
    public_client: AsyncClient,
    auth_headers: Headers,
    other_auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    role = await create_role(public_client, auth_headers)
    [candidate_id] = await seed_candidates(
        database_engine, role["id"], [evaluated(70)], storage
    )
    other_role = await create_role(public_client, other_auth_headers)
    targets = [
        ("GET", candidates_url(role["id"]), None),
        ("GET", candidate_url(role["id"], candidate_id), None),
        (
            "POST",
            f"{candidate_url(role['id'], candidate_id)}/cv-link",
            {"purpose": "view"},
        ),
        ("DELETE", candidate_url(role["id"], candidate_id), None),
        # The candidate reached through a role of the other user.
        ("GET", candidate_url(other_role["id"], candidate_id), None),
    ]
    for method, url, body in targets:
        response = await public_client.request(
            method, url, json=body, headers=other_auth_headers
        )
        assert (response.status_code, response.json()) == (404, NOT_FOUND), url
    for url in (
        candidates_url(str(uuid4())),
        candidate_url(role["id"], uuid4()),
        candidate_url(role["id"], "not-a-uuid"),
        candidate_url("not-a-uuid", candidate_id),
    ):
        response = await public_client.get(url, headers=auth_headers)
        assert (response.status_code, response.json()) == (404, NOT_FOUND), url
    assert storage.link_requests == []
    # Nothing was deleted by the other user.
    owner_view = await public_client.get(
        candidate_url(role["id"], candidate_id), headers=auth_headers
    )
    assert owner_view.status_code == 200


async def test_endpoints_need_a_session(database_client: AsyncClient) -> None:
    response = await database_client.get(candidates_url(str(uuid4())))
    assert response.status_code == 401


async def test_every_sort_pages_through_each_candidate_exactly_once(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    """S4-AC15, S4-AC25, S4-AC26, S4-AC27: full pages with no candidate missing or
    repeated, both score orders, unscored candidates last, equal scores newest first."""
    role = await create_role(database_client, auth_headers)
    scores = [50, 50, 90, 10, 50, 75, 75, 30, 60, 50, 90, 20, 40, 75, 50]
    seeds = [evaluated(score) for score in scores]
    for _ in range(3):
        seeds += [SeedCandidate("processing"), SeedCandidate("failed")]
    ids = await seed_candidates(database_engine, role["id"], seeds)
    newest_first = list(reversed(ids))
    total = len(ids)

    for sort in ("newest", "score_desc", "score_asc"):
        seen: list[UUID] = []
        for number in range(1, 4):
            page = await list_page(
                database_client, auth_headers, role["id"], sort=sort, page=number
            )
            assert page["page"] == number
            assert page["page_count"] == 3
            assert page["matching_count"] == total
            seen += listed_ids(page)
        assert len(seen) == total == len(set(seen)), sort
        if sort == "newest":
            assert seen == newest_first
        else:
            assert seen == expected_score_order(newest_first, ids, scores, sort)

    beyond = await list_page(database_client, auth_headers, role["id"], page="99")
    assert beyond["page"] == 3
    assert len(beyond["candidates"]) == total - 2 * CANDIDATES_PAGE_SIZE
    invalid = await list_page(database_client, auth_headers, role["id"], page="x")
    assert invalid["page"] == 1


def expected_score_order(
    newest_first: list[UUID], ids: list[UUID], scores: list[int], sort: str
) -> list[UUID]:
    """Scored first by score, ties newest first; unscored last, newest first."""
    score_of = dict(zip(ids, scores, strict=False))
    scored = [item for item in newest_first if item in score_of]
    unscored = [item for item in newest_first if item not in score_of]
    direction = -1 if sort == "score_desc" else 1
    # sorted() is stable, so ties keep the newest-first order.
    return sorted(scored, key=lambda item: direction * score_of[item]) + unscored


async def seed_filter_set(engine: AsyncEngine, role_id: str) -> dict[str, UUID]:
    """Named candidates around the fit boundaries (49, 50, 74, 75)."""
    named = {
        "weak_49": evaluated(49, 2),
        "possible_50": evaluated(50, None),
        "possible_74": evaluated(74, 8),
        "strong_75": evaluated(75, 5),
        "strong_90": evaluated(90, 12),
        # Re-evaluated: the older 30 is replaced by the latest 80 (S4-AC20 rule).
        "latest_80": SeedCandidate(
            evaluations=(SeedEvaluation(30, 1), SeedEvaluation(80, 7))
        ),
        # A re-evaluation is running: the earlier result does not count (S4-B15).
        "reevaluating_95": SeedCandidate(
            status="processing", evaluations=(SeedEvaluation(95, 20),)
        ),
        "processing": SeedCandidate("processing"),
        "failed": SeedCandidate("failed"),
    }
    ids = await seed_candidates(engine, role_id, list(named.values()))
    return dict(zip(named, ids, strict=True))


async def test_filters_use_the_latest_score_and_combine_with_and(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    """S4-AC16 to S4-AC19, S4-AC24, S4-AC30, S4-AC31: score, years, status, and fit
    filters on the latest evaluation, combined with AND."""
    role = await create_role(database_client, auth_headers)
    ids = await seed_filter_set(database_engine, role["id"])
    cases: list[tuple[dict[str, str], set[str]]] = [
        ({}, set(ids)),
        ({"status": "all", "fit": "all"}, set(ids)),
        ({"status": "processing"}, {"reevaluating_95", "processing"}),
        ({"status": "failed"}, {"failed"}),
        (
            {"status": "evaluated"},
            set(ids) - {"reevaluating_95", "processing", "failed"},
        ),
        ({"fit": "weak"}, {"weak_49"}),
        ({"fit": "possible"}, {"possible_50", "possible_74"}),
        ({"fit": "strong"}, {"strong_75", "strong_90", "latest_80"}),
        ({"score_min": "75"}, {"strong_75", "strong_90", "latest_80"}),
        ({"score_max": "50"}, {"weak_49", "possible_50"}),
        ({"score_min": "50", "score_max": "74"}, {"possible_50", "possible_74"}),
        ({"years_min": "5"}, {"possible_74", "strong_75", "strong_90", "latest_80"}),
        ({"years_max": "5"}, {"weak_49", "strong_75"}),
        ({"score_min": "70", "years_max": "7"}, {"strong_75", "latest_80"}),
        ({"fit": "strong", "score_max": "80"}, {"strong_75", "latest_80"}),
        ({"fit": "weak", "score_min": "60"}, set()),
        ({"status": "processing", "score_min": "0"}, set()),
        ({"status": "failed", "years_min": "0"}, set()),
        ({"status": "evaluated", "fit": "possible", "years_min": "0"}, {"possible_74"}),
    ]
    names = {value: name for name, value in ids.items()}
    for query, expected in cases:
        page = await list_page(database_client, auth_headers, role["id"], **query)
        assert {names[item] for item in listed_ids(page)} == expected, query
        assert page["matching_count"] == len(expected), query
        assert page["total_count"] == len(ids), query

    rows = {
        names[UUID(row["id"])]: row
        for row in (await list_page(database_client, auth_headers, role["id"]))[
            "candidates"
        ]
    }
    assert (rows["latest_80"]["score"], rows["latest_80"]["estimated_years"]) == (80, 7)
    assert rows["reevaluating_95"]["score"] is None
    assert rows["reevaluating_95"]["estimated_years"] is None
    assert rows["possible_50"]["estimated_years"] is None
    assert rows["weak_49"]["fit_label"] == "weak"
    assert rows["possible_74"]["fit_label"] == "possible"


async def test_filters_combine_with_every_sort(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    """S4-AC29: the status and years filters under every sort."""
    role = await create_role(database_client, auth_headers)
    ids = await seed_filter_set(database_engine, role["id"])
    query = {"status": "evaluated", "years_min": "5"}
    descending = await list_page(
        database_client, auth_headers, role["id"], sort="score_desc", **query
    )
    ascending = await list_page(
        database_client, auth_headers, role["id"], sort="score_asc", **query
    )
    expected = [
        ids["strong_90"],
        ids["latest_80"],
        ids["strong_75"],
        ids["possible_74"],
    ]
    assert listed_ids(descending) == expected
    assert listed_ids(ascending) == list(reversed(expected))


async def test_fit_and_score_filters_combine_with_both_score_sorts(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    """S4-AC29: the fit label and score filters together, under each score order."""
    role = await create_role(database_client, auth_headers)
    ids = await seed_filter_set(database_engine, role["id"])
    # Each query with its expected rows, highest score first.
    cases: list[tuple[dict[str, str], list[str]]] = [
        ({"fit": "strong", "score_max": "89"}, ["latest_80", "strong_75"]),
        ({"fit": "strong", "score_min": "76"}, ["strong_90", "latest_80"]),
        (
            {"fit": "possible", "score_min": "50", "score_max": "74"},
            ["possible_74", "possible_50"],
        ),
    ]
    for query, highest_first in cases:
        expected = [ids[name] for name in highest_first]
        descending = await list_page(
            database_client, auth_headers, role["id"], sort="score_desc", **query
        )
        ascending = await list_page(
            database_client, auth_headers, role["id"], sort="score_asc", **query
        )
        assert listed_ids(descending) == expected, query
        assert listed_ids(ascending) == list(reversed(expected)), query
        assert descending["matching_count"] == len(expected), query
        assert ascending["matching_count"] == len(expected), query


async def test_invalid_filters_are_rejected_with_their_rules(
    database_client: AsyncClient, auth_headers: Headers
) -> None:
    role = await create_role(database_client, auth_headers)
    response = await database_client.get(
        candidates_url(role["id"]),
        params={
            "score_min": "4.5",
            "score_max": "120",
            "years_min": "9",
            "years_max": "3",
        },
        headers=auth_headers,
    )
    assert response.status_code == 422
    assert response.json()["error"]["fields"] == [
        {"field": "score_min", "rule": "not_whole_number"},
        {"field": "score_max", "rule": "out_of_range"},
        {"field": "years_min", "rule": "min_above_max"},
    ]


# --- Details and the CV link -----------------------------------------------------


async def test_details_show_the_stored_values_and_text_as_given(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    html_text = (
        'Jane <script>alert(1)</script> <b>bold</b> &amp; <img src=x onerror="y">'
    )
    [candidate_id] = await seed_candidates(
        database_engine,
        role["id"],
        [SeedCandidate(name="José O'Brien-Smith", cv_text=html_text)],
    )
    response = await database_client.get(
        candidate_url(role["id"], candidate_id), headers=auth_headers
    )
    assert response.status_code == 200
    details = response.json()
    assert details["cv_text"] == html_text
    assert details["name"] == "José O'Brien-Smith"
    assert details["role_title"] == role["title"]
    assert details["cv_file_name"] == "CV - Jose OBrien-Smith.pdf"
    assert details["consent_text_version"] == "test-consent"
    assert {"email", "applied_at", "status", "consent_at"} <= details.keys()


async def test_cv_link_is_signed_for_the_owner_with_the_expiry(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    role = await create_role(public_client, auth_headers)
    [candidate_id] = await seed_candidates(
        database_engine, role["id"], [SeedCandidate(name="Jane Doe")], storage
    )
    url = f"{candidate_url(role['id'], candidate_id)}/cv-link"
    before = datetime.now(UTC)

    view = await public_client.post(url, json={"purpose": "view"}, headers=auth_headers)
    download = await public_client.post(
        url, json={"purpose": "download"}, headers=auth_headers
    )

    assert view.status_code == download.status_code == 200
    lifetime = timedelta(minutes=CV_LINK_EXPIRY_MINUTES)
    expires_at = datetime.fromisoformat(view.json()["expires_at"])
    assert before + lifetime <= expires_at <= datetime.now(UTC) + lifetime
    view_request, download_request = storage.link_requests
    assert (
        view_request.expires_in_seconds == CV_LINK_EXPIRY_MINUTES * SECONDS_PER_MINUTE
    )
    assert view_request.download_name is None
    assert download_request.download_name == "CV - Jane Doe.pdf"
    for bad_body in ({}, {"purpose": "edit"}, {"purpose": "view", "extra": 1}):
        rejected = await public_client.post(url, json=bad_body, headers=auth_headers)
        assert rejected.status_code == 422, bad_body
    assert len(storage.link_requests) == 2


async def test_missing_file_and_storage_failure_have_their_own_answers(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    role = await create_role(public_client, auth_headers)
    # No file in the fake bucket: the inconsistent state of S4-E4.
    [candidate_id] = await seed_candidates(database_engine, role["id"], [evaluated(60)])
    url = f"{candidate_url(role['id'], candidate_id)}/cv-link"

    missing = await public_client.post(
        url, json={"purpose": "view"}, headers=auth_headers
    )
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "cv_unavailable"
    # The details page still opens (S4-E4).
    details = await public_client.get(
        candidate_url(role["id"], candidate_id), headers=auth_headers
    )
    assert details.status_code == 200

    storage.link_fails = True
    failed = await public_client.post(
        url, json={"purpose": "view"}, headers=auth_headers
    )
    assert failed.status_code == 503
    assert failed.json()["error"]["code"] == "service_unavailable"


# --- Delete ----------------------------------------------------------------------


async def test_delete_frees_a_slot_of_a_full_role_and_removes_everything(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    role = await create_open_role(public_client, auth_headers, max_applications=1)
    [candidate_id] = await seed_candidates(
        database_engine,
        role["id"],
        [SeedCandidate(evaluations=(SeedEvaluation(40), SeedEvaluation(70)))],
        storage,
    )
    full = await public_client.get(f"/roles/{role['id']}", headers=auth_headers)
    assert (full.json()["status"], full.json()["candidate_count"]) == ("full", 1)
    closed = await public_client.get(f"/public/roles/{role['public_token']}")
    assert closed.status_code == 404

    deleted = await public_client.delete(
        candidate_url(role["id"], candidate_id), headers=auth_headers
    )

    assert deleted.status_code == 204
    gone = await public_client.get(
        candidate_url(role["id"], candidate_id), headers=auth_headers
    )
    assert gone.status_code == 404
    assert await count_evaluations(database_engine, [candidate_id]) == 0
    assert storage.files == {}
    assert await cleanup_rows(database_engine, role["id"]) == 0
    after = await public_client.get(f"/roles/{role['id']}", headers=auth_headers)
    assert (after.json()["status"], after.json()["candidate_count"]) == ("accepting", 0)
    # The freed slot takes a new application (S2-AC17, S3-AC12).
    applied = await submit(public_client, role["public_token"])
    assert (applied.status_code, applied.json()) == (202, RECEIVED)
    listed = await list_page(public_client, auth_headers, role["id"])
    assert listed["total_count"] == 1


async def test_a_processing_candidate_is_deleted_and_a_late_result_is_refused(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    role = await create_role(public_client, auth_headers)
    [candidate_id] = await seed_candidates(
        database_engine, role["id"], [SeedCandidate("processing")], storage
    )
    deleted = await public_client.delete(
        candidate_url(role["id"], candidate_id), headers=auth_headers
    )
    assert deleted.status_code == 204

    # What a worker finishing later would try: the foreign key refuses the record
    # (S4-B10; the guarded status update of Spec 5 is the first line).
    async with database_engine.connect() as connection:
        version_id = (
            await connection.execute(
                select(RoleVersion.id).where(RoleVersion.role_id == UUID(role["id"]))
            )
        ).scalar_one()
        with pytest.raises(IntegrityError):
            await connection.execute(
                insert(Evaluation),
                [
                    evaluation_row(
                        candidate_id,
                        version_id,
                        SeedEvaluation(90),
                        datetime.now(UTC),
                        1,
                    )
                ],
            )
    assert await count_evaluations(database_engine, [candidate_id]) == 0


async def test_a_second_delete_finds_nothing(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    role = await create_role(public_client, auth_headers)
    [candidate_id, kept_id] = await seed_candidates(
        database_engine, role["id"], [evaluated(60), evaluated(70)], storage
    )
    url = candidate_url(role["id"], candidate_id)
    first = await public_client.delete(url, headers=auth_headers)
    second = await public_client.delete(url, headers=auth_headers)
    assert first.status_code == 204
    assert (second.status_code, second.json()) == (404, NOT_FOUND)
    page = await list_page(public_client, auth_headers, role["id"])
    assert listed_ids(page) == [kept_id]


async def test_a_file_that_cannot_be_removed_is_left_for_the_cleaner(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    role = await create_role(public_client, auth_headers)
    [candidate_id] = await seed_candidates(
        database_engine, role["id"], [evaluated(60)], storage
    )
    [path] = storage.files
    storage.delete_fails = True

    deleted = await public_client.delete(
        candidate_url(role["id"], candidate_id), headers=auth_headers
    )

    # The recruiter sees the candidate deleted (S4-E5).
    assert deleted.status_code == 204
    async with database_engine.connect() as connection:
        due = (
            (
                await connection.execute(
                    select(FileCleanup.path).where(
                        FileCleanup.path == path,
                        # The database clock, as the cleaner uses: the PC clock
                        # can differ from it by seconds.
                        FileCleanup.delete_after <= func.now(),
                    )
                )
            )
            .scalars()
            .all()
        )
    assert due == [path]
    # No row points to the file any more, so no link can be made for it.
    link = await public_client.post(
        f"{candidate_url(role['id'], candidate_id)}/cv-link",
        json={"purpose": "view"},
        headers=auth_headers,
    )
    assert link.status_code == 404
    assert storage.link_requests == []


async def test_deleting_a_role_removes_its_evaluations(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    role = await create_role(public_client, auth_headers)
    ids = await seed_candidates(
        database_engine, role["id"], [evaluated(60), evaluated(80)], storage
    )
    deleted = await public_client.delete(f"/roles/{role['id']}", headers=auth_headers)
    assert deleted.json() == {"deleted_candidates": 2}
    assert await count_evaluations(database_engine, ids) == 0
    assert storage.files == {}
