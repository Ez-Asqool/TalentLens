"""The worker and the queue against the development database (D-48), with the AI
replaced by a fake or by scripted OpenAI answers. Every worker here is limited to the
test's own roles (D-54), and none runs unless the test starts it."""

import asyncio
from datetime import timedelta
from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.constants import (
    EVALUATION_MAX_ATTEMPTS,
    MAX_CV_TEXT_CHARS_FOR_AI,
    PROCESSING_STUCK_AFTER_MINUTES,
)
from app.integrations.ai.prompt import CV_END, CV_START
from app.integrations.ai.results import AiFailure
from app.roles.models import RoleVersion
from tests.applications.application_requests import (
    RECEIVED,
    create_open_role,
    stored_candidates,
    submit,
)
from tests.candidates.candidate_requests import (
    SeedCandidate,
    SeedEvaluation,
    seed_candidates,
)
from tests.evaluations.evaluation_helpers import (
    FakeEvaluator,
    ai_result,
    database_now,
    queue_columns,
    run_worker_once,
    scoped_worker,
    set_queue_columns,
    stored_evaluations,
)
from tests.integrations.scripted_openai import (
    ScriptedOpenAi,
    answer,
    status_error,
    timeout,
    valid_answer,
)
from tests.roles.role_requests import Headers, create_role, edit_payload

pytestmark = pytest.mark.anyio


def waiting() -> SeedCandidate:
    """A new candidate each time: every seed carries its own id."""
    return SeedCandidate(status="processing")


STUCK_AGE = timedelta(minutes=PROCESSING_STUCK_AFTER_MINUTES, seconds=30)


def candidate_url(role_id: str, candidate_id: UUID) -> str:
    return f"/roles/{role_id}/candidates/{candidate_id}"


async def details(
    client: AsyncClient, headers: Headers, role_id: str, candidate_id: UUID
) -> dict[str, Any]:
    response = await client.get(candidate_url(role_id, candidate_id), headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


async def list_rows(
    client: AsyncClient, headers: Headers, role_id: str, **query: str
) -> list[dict[str, Any]]:
    response = await client.get(
        f"/roles/{role_id}/candidates", params=query, headers=headers
    )
    assert response.status_code == 200, response.text
    return response.json()["candidates"]


async def age_processing(engine: AsyncEngine, candidate_id: UUID) -> None:
    """Make the candidate wait longer than the stuck window, by the database clock."""
    started = await database_now(engine) - STUCK_AGE
    await set_queue_columns(engine, candidate_id, processing_started_at=started)


# --- Automatic start after an application (S3-B10, S5-B1, S5-AC1) ------------------


async def test_a_submitted_application_is_picked_up_and_evaluated(
    public_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_open_role(public_client, auth_headers)
    response = await submit(public_client, role["public_token"])
    # The candidate gets the confirmation only (S3-B9, S5-B1).
    assert (response.status_code, response.json()) == (202, RECEIVED)
    [stored] = await stored_candidates(database_engine, role["id"])
    assert stored.status == "processing"

    fake = FakeEvaluator(ai_result(score=82, years=8))
    await run_worker_once(database_engine, [role["id"]], fake.evaluate)

    [(role_brief, cv_text)] = fake.calls
    assert role_brief.required_skills == ("Python", "PostgreSQL")
    assert role_brief.title == role["title"]
    assert cv_text == stored.cv_text
    page = await details(public_client, auth_headers, role["id"], stored.id)
    assert page["status"] == "evaluated"
    assert page["evaluation"]["score"] == 82
    assert len(await stored_evaluations(database_engine, stored.id)) == 1


async def test_the_stored_evaluation_has_every_output_field(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-AC2, S5-AC25 (stored), S5-B17.
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [waiting()])

    await run_worker_once(
        database_engine, [role["id"]], FakeEvaluator(ai_result(70, None)).evaluate
    )

    [row] = await stored_evaluations(database_engine, candidate_id)
    evaluation = row
    assert evaluation.score == 70
    assert evaluation.summary and evaluation.strengths and evaluation.interview_focus
    assert evaluation.gaps == []
    assert evaluation.estimated_years is None
    assert evaluation.text_truncated is False
    assert (evaluation.model, evaluation.prompt_version) == (
        "test-model",
        "eval-v1/low",
    )
    assert evaluation.created_at is not None
    version_one = await version_id(database_engine, role["id"], 1)
    assert evaluation.role_version_id == version_one


async def version_id(engine: AsyncEngine, role_id: str, number: int) -> UUID:
    async with engine.connect() as connection:
        statement = select(RoleVersion.id).where(
            RoleVersion.role_id == UUID(role_id), RoleVersion.version_number == number
        )
        return (await connection.execute(statement)).scalar_one()


async def test_fit_labels_of_worker_rows_at_the_boundaries(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-AC3, S4-AC30 with rows written by the worker.
    role = await create_role(database_client, auth_headers)
    ids = await seed_candidates(
        database_engine, role["id"], [waiting() for _ in range(4)]
    )
    scores = [49, 50, 74, 75]
    fake = FakeEvaluator(*[ai_result(score) for score in scores])
    await run_worker_once(database_engine, [role["id"]], fake.evaluate)

    rows = await list_rows(database_client, auth_headers, role["id"], sort="score_asc")
    labels = {row["score"]: row["fit_label"] for row in rows}
    assert labels == {49: "weak", 50: "possible", 74: "possible", 75: "strong"}
    for fit, expected in (("weak", [49]), ("possible", [50, 74]), ("strong", [75])):
        matched = await list_rows(
            database_client, auth_headers, role["id"], fit=fit, sort="score_asc"
        )
        assert [row["score"] for row in matched] == expected
    assert {UUID(row["id"]) for row in rows} == set(ids)


async def test_oldest_waiting_candidate_is_claimed_first(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-E12: the queue runs in order of waiting time.
    role = await create_role(database_client, auth_headers)
    newer, older = await seed_candidates(
        database_engine, role["id"], [waiting() for _ in range(2)]
    )
    now = await database_now(database_engine)
    await set_queue_columns(
        database_engine, older, processing_started_at=now - timedelta(minutes=2)
    )
    await set_queue_columns(
        database_engine, newer, processing_started_at=now - timedelta(minutes=1)
    )
    worker = scoped_worker(database_engine, [role["id"]], FakeEvaluator().evaluate)

    first = await worker.claim()
    second = await worker.claim()
    third = await worker.claim()

    assert first is not None and second is not None
    assert [first.candidate_id, second.candidate_id] == [older, newer]
    assert third is None


# --- Attempts and reasons, end to end (S5-AC4 to S5-AC7, S5-E1, S5-E17) -------------


@pytest.mark.parametrize(
    ("steps", "status", "reason"),
    [
        (
            [answer(valid_answer(score="85")), answer({"score": 90})],
            "failed",
            "invalid_result",
        ),
        ([timeout()] * EVALUATION_MAX_ATTEMPTS, "failed", "ai_unavailable"),
        (
            [status_error(429, "insufficient_quota", "insufficient_quota")],
            "failed",
            "ai_unavailable",
        ),
        (
            [status_error(503, "server_error"), answer(valid_answer())],
            "evaluated",
            None,
        ),
    ],
    ids=["invalid twice", "timeouts", "quota", "5xx then valid"],
)
async def test_attempts_end_with_the_right_status_and_reason(
    database_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    steps: list[Any],
    status: str,
    reason: str | None,
) -> None:
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [waiting()])
    scripted = ScriptedOpenAi(*steps)

    await run_worker_once(database_engine, [role["id"]], scripted.evaluator().evaluate)

    columns = await queue_columns(database_engine, candidate_id)
    assert (columns.status, columns.failure_reason) == (status, reason)
    assert columns.claim_token is None
    stored = await stored_evaluations(database_engine, candidate_id)
    assert len(stored) == (1 if status == "evaluated" else 0)
    if reason is not None:
        # A failure stores only the time and the category (S5-B8, D-25).
        assert columns.failed_at is not None
        page = await details(database_client, auth_headers, role["id"], candidate_id)
        assert page["last_failure"]["reason"] == reason
        assert page["evaluation"] is None


async def test_a_long_cv_is_sent_cut_and_stored_complete(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-AC10, S5-B10, S3-E22; S5-AC11 (no email or consent in the request).
    role = await create_role(database_client, auth_headers)
    long_text = "Python engineer. " * (MAX_CV_TEXT_CHARS_FOR_AI // 10)
    seed = SeedCandidate(status="processing", cv_text=long_text)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [seed])
    scripted = ScriptedOpenAi(answer(valid_answer()))

    await run_worker_once(database_engine, [role["id"]], scripted.evaluator().evaluate)

    data = scripted.requests[0]["input"]
    sent_cv = data[data.index(CV_START) + len(CV_START) : data.index(CV_END)].strip()
    assert sent_cv == long_text[:MAX_CV_TEXT_CHARS_FOR_AI].strip()
    request_text = str(scripted.requests[0])
    assert f"{candidate_id}@example.com" not in request_text
    assert "test-consent" not in request_text
    columns = await queue_columns(database_engine, candidate_id)
    assert columns.cv_text == long_text
    [row] = await stored_evaluations(database_engine, candidate_id)
    assert row.text_truncated is True
    page = await details(database_client, auth_headers, role["id"], candidate_id)
    assert page["evaluation"]["text_truncated"] is True


async def test_text_from_the_ai_is_stored_exactly_as_validated(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # Stored and returned as plain text; HTML in it is never interpreted by the
    # backend (S5-AC23, backend part).
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [waiting()])
    summary = "<script>alert(1)</script> Knows C# / .NET (5+ years) & SQL."
    fake = FakeEvaluator(ai_result(summary=summary))

    await run_worker_once(database_engine, [role["id"]], fake.evaluate)

    page = await details(database_client, auth_headers, role["id"], candidate_id)
    assert page["evaluation"]["summary"] == summary


# --- Stuck check, lease, and late results (S5-B9, S5-AC8, S5-E10, S5-E11) ------------


async def test_a_stuck_candidate_is_marked_timed_out(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-AC8, S3-E18, S4-E7, S5-E10, S5-E12; S5-B12 for a candidate with a result.
    role = await create_role(database_client, auth_headers)
    re_evaluating = SeedCandidate(
        status="processing", evaluations=(SeedEvaluation(60),)
    )
    first, rerun, fresh = await seed_candidates(
        database_engine, role["id"], [waiting(), re_evaluating, waiting()]
    )
    for candidate_id in (first, rerun):
        await age_processing(database_engine, candidate_id)
    fake = FakeEvaluator(ai_result())

    await run_worker_once(database_engine, [role["id"]], fake.evaluate)

    timed_out = await queue_columns(database_engine, first)
    assert (timed_out.status, timed_out.failure_reason) == ("failed", "timed_out")
    kept = await queue_columns(database_engine, rerun)
    assert (kept.status, kept.failure_reason) == ("evaluated", "timed_out")
    # The candidate inside the window is evaluated normally; the stuck ones are not.
    assert len(fake.calls) == 1
    assert (await queue_columns(database_engine, fresh)).status == "evaluated"


async def test_a_late_result_after_the_timeout_is_discarded(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-E11: the stuck check clears the claim, so the guarded write finds nothing.
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [waiting()])
    worker_holder: dict[str, Any] = {}

    async def time_runs_out() -> None:
        await age_processing(database_engine, candidate_id)
        await worker_holder["worker"].mark_stuck()

    fake = FakeEvaluator(ai_result(), during=time_runs_out)
    worker = scoped_worker(database_engine, [role["id"]], fake.evaluate)
    worker_holder["worker"] = worker
    await worker.poll_once()
    await worker.wait_until_idle()

    columns = await queue_columns(database_engine, candidate_id)
    assert (columns.status, columns.failure_reason) == ("failed", "timed_out")
    assert await stored_evaluations(database_engine, candidate_id) == []


async def test_an_abandoned_claim_is_taken_again_after_the_lease(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # Lease rule (section 3): a restart loses the running work; inside the stuck
    # window the candidate is claimed again. A fresh claim is left alone.
    role = await create_role(database_client, auth_headers)
    abandoned, held = await seed_candidates(
        database_engine, role["id"], [waiting() for _ in range(2)]
    )
    now = await database_now(database_engine)
    await set_queue_columns(
        database_engine,
        abandoned,
        claim_token=uuid4(),
        claimed_at=now - timedelta(seconds=200),
    )
    held_token = uuid4()
    await set_queue_columns(
        database_engine, held, claim_token=held_token, claimed_at=now
    )

    await run_worker_once(
        database_engine, [role["id"]], FakeEvaluator(ai_result()).evaluate
    )

    assert (await queue_columns(database_engine, abandoned)).status == "evaluated"
    still_held = await queue_columns(database_engine, held)
    assert (still_held.status, still_held.claim_token) == ("processing", held_token)


async def test_the_worker_loop_starts_and_stops_cleanly(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # Started explicitly; stop cancels the loop (Shutdown rule).
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [waiting()])
    worker = scoped_worker(
        database_engine, [role["id"]], FakeEvaluator(ai_result()).evaluate
    )
    worker.start()
    for _ in range(100):
        if (await queue_columns(database_engine, candidate_id)).status != "processing":
            break
        await asyncio.sleep(0.1)
    await worker.stop()

    assert (await queue_columns(database_engine, candidate_id)).status == "evaluated"
    assert worker.loop_task is not None and worker.loop_task.cancelled()


# --- Changes while an evaluation runs (S5-B2, S5-B18) ----------------------------


async def test_the_version_read_at_claim_time_is_kept_when_the_role_is_edited(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-AC12, S5-E9, S2-E8, S6-E7; then the older-version flag (S5-AC21, backend).
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [waiting()])

    async def edit_criteria() -> None:
        response = await database_client.put(
            f"/roles/{role['id']}",
            json=edit_payload(role, required_skills=["Go"]),
            headers=auth_headers,
        )
        assert response.json()["current_version"] == 2

    fake = FakeEvaluator(ai_result(), during=edit_criteria)
    await run_worker_once(database_engine, [role["id"]], fake.evaluate)

    [row] = await stored_evaluations(database_engine, candidate_id)
    assert row.role_version_id == await version_id(database_engine, role["id"], 1)
    assert fake.calls[0][0].required_skills == ("Python", "PostgreSQL")
    page = await details(database_client, auth_headers, role["id"], candidate_id)
    assert page["evaluation"]["criteria_version"] == 1
    assert page["evaluation"]["criteria_outdated"] is True


async def test_a_title_change_never_makes_an_evaluation_outdated(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S5-AC27.
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [waiting()])
    await run_worker_once(
        database_engine, [role["id"]], FakeEvaluator(ai_result()).evaluate
    )
    response = await database_client.put(
        f"/roles/{role['id']}",
        json=edit_payload(role, title="Staff Backend Engineer", max_applications=20),
        headers=auth_headers,
    )
    assert response.status_code == 200

    page = await details(database_client, auth_headers, role["id"], candidate_id)
    assert page["role_title"] == "Staff Backend Engineer"
    assert page["evaluation"]["criteria_outdated"] is False


async def test_deleting_the_candidate_during_the_evaluation_leaves_nothing(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # Delete first, result after: S4-B10, S4-AC12, S5-B18, S5-AC22.
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [waiting()])

    async def delete_candidate() -> None:
        response = await database_client.delete(
            candidate_url(role["id"], candidate_id), headers=auth_headers
        )
        assert response.status_code == 204

    fake = FakeEvaluator(ai_result(), during=delete_candidate)
    await run_worker_once(database_engine, [role["id"]], fake.evaluate)

    assert await queue_columns(database_engine, candidate_id) is None
    assert await stored_evaluations(database_engine, candidate_id) == []


async def test_deleting_the_candidate_after_the_result_leaves_nothing(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # Result first, delete after: the cascade removes the evaluation (S4-AC10 part).
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [waiting()])
    await run_worker_once(
        database_engine, [role["id"]], FakeEvaluator(ai_result()).evaluate
    )
    assert len(await stored_evaluations(database_engine, candidate_id)) == 1

    response = await database_client.delete(
        candidate_url(role["id"], candidate_id), headers=auth_headers
    )

    assert response.status_code == 204
    assert await stored_evaluations(database_engine, candidate_id) == []


async def test_deleting_the_role_during_the_evaluation_leaves_nothing(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S2-E9, S2-E25, S5-B18; S2-AC18 (evaluations part).
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [waiting()])

    async def delete_role() -> None:
        response = await database_client.delete(
            f"/roles/{role['id']}", headers=auth_headers
        )
        assert response.status_code == 200, response.text

    fake = FakeEvaluator(ai_result(), during=delete_role)
    await run_worker_once(database_engine, [role["id"]], fake.evaluate)

    assert await queue_columns(database_engine, candidate_id) is None
    assert await stored_evaluations(database_engine, candidate_id) == []


async def test_a_failure_result_for_a_deleted_candidate_changes_nothing(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    role = await create_role(database_client, auth_headers)
    [candidate_id] = await seed_candidates(database_engine, role["id"], [waiting()])

    async def delete_candidate() -> None:
        await database_client.delete(
            candidate_url(role["id"], candidate_id), headers=auth_headers
        )

    fake = FakeEvaluator(AiFailure("ai_unavailable"), during=delete_candidate)
    await run_worker_once(database_engine, [role["id"]], fake.evaluate)

    assert await queue_columns(database_engine, candidate_id) is None


# --- Nothing starts by itself (S5-B15, S2-B5) -------------------------------------


async def test_editing_the_criteria_starts_no_evaluation(
    database_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    # S2-AC8, S5-AC19, S5-B15.
    role = await create_role(database_client, auth_headers)
    candidate_ids = await seed_candidates(
        database_engine,
        role["id"],
        [SeedCandidate(status="evaluated"), SeedCandidate(status="failed")],
    )
    response = await database_client.put(
        f"/roles/{role['id']}",
        json=edit_payload(role, description="A new description for the role."),
        headers=auth_headers,
    )
    assert response.json()["current_version"] == 2

    fake = FakeEvaluator()
    await run_worker_once(database_engine, [role["id"]], fake.evaluate)

    assert fake.calls == []
    statuses = [
        (await queue_columns(database_engine, candidate_id)).status
        for candidate_id in candidate_ids
    ]
    assert statuses == ["evaluated", "failed"]
