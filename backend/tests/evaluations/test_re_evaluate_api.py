"""Re-evaluate and the evaluation part of the details response (S5-B11 to S5-B14,
S5-B16, S5-B19), against the development database (D-48)."""

import asyncio
from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.constants import MAX_EVALUATIONS_PER_CANDIDATE
from app.integrations.ai.results import AiFailure
from tests.candidates.candidate_requests import (
    SeedCandidate,
    SeedEvaluation,
    evaluated,
    seed_candidates,
)
from tests.evaluations.evaluation_helpers import (
    FakeEvaluator,
    ai_result,
    queue_columns,
    run_worker_once,
    stored_evaluations,
)
from tests.roles.role_requests import Headers, create_role

pytestmark = pytest.mark.anyio

NOT_FOUND = {"error": {"code": "not_found", "message": "Not found."}}
RUNNING = {
    "error": {
        "code": "evaluation_running",
        "message": "An evaluation is already running for this candidate.",
    }
}
LIMIT_REACHED = {
    "error": {
        "code": "evaluation_limit_reached",
        "message": (
            f"This candidate has reached the limit of {MAX_EVALUATIONS_PER_CANDIDATE} "
            "evaluations."
        ),
    }
}


def candidate_url(role_id: str, candidate_id: UUID | str) -> str:
    return f"/roles/{role_id}/candidates/{candidate_id}"


async def re_evaluate(
    client: AsyncClient, headers: Headers, role_id: str, candidate_id: UUID | str
) -> Any:
    return await client.post(
        f"{candidate_url(role_id, candidate_id)}/re-evaluate", headers=headers
    )


async def details(
    client: AsyncClient, headers: Headers, role_id: str, candidate_id: UUID
) -> dict[str, Any]:
    response = await client.get(candidate_url(role_id, candidate_id), headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


async def test_re_evaluate_is_accepted_for_evaluated_and_failed_candidates(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-B11, S5-AC13; S5-E13 (same criteria version is allowed).
    role = await create_role(database_client, auth_headers)
    ids = await seed_candidates(
        database_engine, role["id"], [evaluated(60), SeedCandidate(status="failed")]
    )
    for candidate_id in ids:
        response = await re_evaluate(
            database_client, auth_headers, role["id"], candidate_id
        )
        assert (response.status_code, response.content) == (202, b"")
        columns = await queue_columns(database_engine, candidate_id)
        assert (columns.status, columns.claim_token) == ("processing", None)


async def test_re_evaluate_is_refused_while_processing(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-B13, S5-AC13.
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(
        database_engine, role["id"], [SeedCandidate(status="processing")]
    )
    response = await re_evaluate(
        database_client, auth_headers, role["id"], candidate_id
    )
    assert (response.status_code, response.json()) == (409, RUNNING)


async def test_a_double_click_starts_one_evaluation(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-AC17: two requests at the same moment; the conditional update lets one in.
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [evaluated(60)])

    first, second = await asyncio.gather(
        re_evaluate(database_client, auth_headers, role["id"], candidate_id),
        re_evaluate(database_client, auth_headers, role["id"], candidate_id),
    )

    assert sorted([first.status_code, second.status_code]) == [202, 409]
    fake = FakeEvaluator(ai_result(90))
    await run_worker_once(database_engine, [role["id"]], fake.evaluate)
    assert len(fake.calls) == 1
    assert len(await stored_evaluations(database_engine, candidate_id)) == 2


async def test_a_successful_re_evaluation_adds_a_record_and_becomes_the_latest(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-B7, S5-B12, S5-AC14; S4-AC20 (the list uses the latest evaluation).
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(
        database_engine, role["id"], [evaluated(40, 3)]
    )
    await re_evaluate(database_client, auth_headers, role["id"], candidate_id)

    running = await details(database_client, auth_headers, role["id"], candidate_id)
    # The previous result stays visible while the re-evaluation runs (S5-B12).
    assert running["status"] == "processing"
    assert running["re_evaluation_running"] is True
    assert running["evaluation"]["score"] == 40

    await run_worker_once(
        database_engine, [role["id"]], FakeEvaluator(ai_result(90, 9)).evaluate
    )

    page = await details(database_client, auth_headers, role["id"], candidate_id)
    assert (page["status"], page["re_evaluation_running"]) == ("evaluated", False)
    assert page["evaluation"]["score"] == 90
    stored = await stored_evaluations(database_engine, candidate_id)
    assert [row.score for row in stored] == [40, 90]
    listed = await database_client.get(
        f"/roles/{role['id']}/candidates",
        params={"score_min": "80", "years_min": "9"},
        headers=auth_headers,
    )
    assert [row["id"] for row in listed.json()["candidates"]] == [str(candidate_id)]


async def test_a_failed_re_evaluation_keeps_the_previous_result_and_shows_the_reason(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-B12, S5-AC15, D-25.
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [evaluated(70)])
    await re_evaluate(database_client, auth_headers, role["id"], candidate_id)

    await run_worker_once(
        database_engine,
        [role["id"]],
        FakeEvaluator(AiFailure("ai_unavailable")).evaluate,
    )

    page = await details(database_client, auth_headers, role["id"], candidate_id)
    assert page["status"] == "evaluated"
    assert page["evaluation"]["score"] == 70
    assert page["last_failure"]["reason"] == "ai_unavailable"
    assert page["last_failure"]["failed_at"]
    assert len(await stored_evaluations(database_engine, candidate_id)) == 1


async def test_a_failed_first_evaluation_then_a_successful_re_evaluation(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-AC16, S3-E17; the failure note goes with the next success (S5-B12).
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(
        database_engine, role["id"], [SeedCandidate(status="processing")]
    )
    await run_worker_once(
        database_engine,
        [role["id"]],
        FakeEvaluator(AiFailure("invalid_result")).evaluate,
    )
    failed = await details(database_client, auth_headers, role["id"], candidate_id)
    assert failed["status"] == "failed"
    assert failed["evaluation"] is None
    assert failed["last_failure"]["reason"] == "invalid_result"

    await re_evaluate(database_client, auth_headers, role["id"], candidate_id)
    await run_worker_once(
        database_engine, [role["id"]], FakeEvaluator(ai_result(77)).evaluate
    )

    page = await details(database_client, auth_headers, role["id"], candidate_id)
    assert page["status"] == "evaluated"
    assert page["evaluation"]["score"] == 77
    assert page["last_failure"] is None


async def test_a_failed_re_evaluation_without_an_earlier_result_stays_failed(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-E14.
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(
        database_engine, role["id"], [SeedCandidate(status="failed")]
    )
    await re_evaluate(database_client, auth_headers, role["id"], candidate_id)
    await run_worker_once(
        database_engine,
        [role["id"]],
        FakeEvaluator(AiFailure("ai_unavailable")).evaluate,
    )
    columns = await queue_columns(database_engine, candidate_id)
    assert (columns.status, columns.failure_reason) == ("failed", "ai_unavailable")


async def test_the_limit_counts_successful_evaluations(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-B14, S5-AC18 (backend part: refused, and the flag for the disabled button).
    role = await create_role(database_client, auth_headers)
    at_limit = SeedCandidate(
        evaluations=tuple(
            SeedEvaluation(50) for _ in range(MAX_EVALUATIONS_PER_CANDIDATE)
        )
    )
    below_limit = SeedCandidate(
        status="failed",
        evaluations=tuple(
            SeedEvaluation(50) for _ in range(MAX_EVALUATIONS_PER_CANDIDATE - 1)
        ),
    )
    full, almost = await seed_candidates(
        database_engine, role["id"], [at_limit, below_limit]
    )

    refused = await re_evaluate(database_client, auth_headers, role["id"], full)
    assert (refused.status_code, refused.json()) == (409, LIMIT_REACHED)
    assert (await details(database_client, auth_headers, role["id"], full))[
        "evaluation_limit_reached"
    ] is True
    assert (await details(database_client, auth_headers, role["id"], almost))[
        "evaluation_limit_reached"
    ] is False
    accepted = await re_evaluate(database_client, auth_headers, role["id"], almost)
    assert accepted.status_code == 202


async def test_another_users_candidate_looks_exactly_like_a_missing_one(
    database_client: AsyncClient,
    auth_headers: Headers,
    other_auth_headers: Headers,
    database_engine: AsyncEngine,
) -> None:
    # S5-B19, S5-AC26 (backend part), S1-B6.
    role = await create_role(database_client, auth_headers)
    other_role = await create_role(database_client, other_auth_headers)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [evaluated(60)])

    attempts = [
        re_evaluate(database_client, other_auth_headers, role["id"], candidate_id),
        re_evaluate(
            database_client, other_auth_headers, other_role["id"], candidate_id
        ),
        re_evaluate(database_client, auth_headers, role["id"], uuid4()),
        re_evaluate(database_client, auth_headers, role["id"], "not-a-uuid"),
        database_client.get(
            candidate_url(role["id"], candidate_id), headers=other_auth_headers
        ),
    ]
    for response in [await attempt for attempt in attempts]:
        assert (response.status_code, response.json()) == (404, NOT_FOUND)
    columns = await queue_columns(database_engine, candidate_id)
    assert columns.status == "evaluated"


async def test_re_evaluate_needs_a_session(
    database_client: AsyncClient, auth_headers: Headers
) -> None:
    role = await create_role(database_client, auth_headers)
    response = await database_client.post(
        f"{candidate_url(role['id'], uuid4())}/re-evaluate"
    )
    assert response.status_code == 401


async def test_details_never_contain_the_model_or_the_prompt_version(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-AC25, S6-AC15 (details part): stored, never sent.
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(
        database_engine, role["id"], [evaluated(81, 4)]
    )
    response = await database_client.get(
        candidate_url(role["id"], candidate_id), headers=auth_headers
    )
    page = response.json()

    assert set(page["evaluation"]) == {
        "score",
        "fit_label",
        "summary",
        "strengths",
        "gaps",
        "interview_focus",
        "estimated_years",
        "criteria_version",
        "evaluated_at",
        "text_truncated",
        "criteria_outdated",
    }
    assert page["evaluation"]["fit_label"] == "strong"
    assert page["evaluation"]["estimated_years"] == 4
    # The seeded row's model and prompt version (candidate_requests.py).
    for internal in ("test-model", "test-prompt", "model", "prompt_version"):
        assert internal not in response.text
    listed = await database_client.get(
        f"/roles/{role['id']}/candidates", headers=auth_headers
    )
    for internal in ("test-model", "test-prompt"):
        assert internal not in listed.text


async def test_a_candidate_without_evaluations_has_an_empty_evaluation_area(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # The first evaluation is running: no result, no re-evaluation note (S5 UI states).
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(
        database_engine, role["id"], [SeedCandidate(status="processing")]
    )
    page = await details(database_client, auth_headers, role["id"], candidate_id)
    assert page["evaluation"] is None
    assert page["re_evaluation_running"] is False
    assert page["evaluation_limit_reached"] is False
    assert page["last_failure"] is None
