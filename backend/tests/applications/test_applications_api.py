"""The public application endpoints against the development database (Spec 3, D-48).

Storage is the fake of conftest.py; the real bucket has its own test. Every test works
under its own random user ids, and its roles (with their candidates) are deleted
afterwards. Each application crosses the network several times, so requests are few.
"""

import asyncio
import logging
import re
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

import pytest
from httpx import AsyncClient
from sqlalchemy import delete, update
from sqlalchemy.exc import OperationalError
from sqlalchemy.ext.asyncio import AsyncEngine

from app.applications import queries as application_queries
from app.applications import service as application_service
from app.applications.models import Candidate
from app.applications.service import CONSENT_TEXT_VERSION
from app.core.constants import APPLICATIONS_PER_IP_PER_HOUR, MAX_CV_SIZE_BYTES
from app.integrations import language
from app.roles.models import Role
from tests import pdfs
from tests.applications.application_requests import (
    CLOSED,
    RECEIVED,
    cleanup_rows,
    create_open_role,
    stored_candidates,
    submit,
)
from tests.fake_storage import FakeStorage
from tests.roles.role_requests import Headers, edit_payload

pytestmark = pytest.mark.anyio

TOO_SHORT_TIMEOUT_SECONDS = 0.01
CV_PATH_SHAPE = r"{role_id}/[0-9a-f]{{8}}-[0-9a-f]{{4}}-[0-9a-f]{{4}}-[0-9a-f]{{4}}-[0-9a-f]{{12}}\.pdf"


async def role_count(client: AsyncClient, headers: Headers, role_id: str) -> int:
    response = await client.get(f"/roles/{role_id}", headers=headers)
    return response.json()["candidate_count"]


async def delete_candidate_row(engine: AsyncEngine, candidate_id: UUID) -> None:
    # Stands in for Spec 4's delete action, which does not exist yet.
    async with engine.begin() as connection:
        await connection.execute(delete(Candidate).where(Candidate.id == candidate_id))


class PdfSpy:
    """Counts how often the PDF check runs, to prove a request stopped before it."""

    def __init__(self, monkeypatch: pytest.MonkeyPatch) -> None:
        self.calls = 0
        real_read_pdf = application_service.read_pdf

        async def counting_read_pdf(*args: Any) -> Any:
            self.calls += 1
            return await real_read_pdf(*args)

        monkeypatch.setattr(application_service, "read_pdf", counting_read_pdf)


# --- The public role ------------------------------------------------------------


async def test_public_role_shows_the_title_and_description_only(
    public_client: AsyncClient, auth_headers: Headers
) -> None:
    role = await create_open_role(public_client, auth_headers)

    response = await public_client.get(f"/public/roles/{role['public_token']}")

    # Criteria are never shown (S3-AC18, API part).
    assert response.status_code == 200
    assert response.json() == {
        "title": role["title"],
        "description": role["description"],
    }


async def test_every_closed_link_gets_the_same_answer_and_stores_nothing(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    """S3-AC11, S3-E1, S2-AC12, S2-AC13: unknown, malformed, disabled, full, old, and
    deleted links look exactly alike, on the page and on submit."""
    disabled = await create_open_role(public_client, auth_headers)
    await public_client.put(
        f"/roles/{disabled['id']}/accepting-applications",
        json={"accepting_applications": False},
        headers=auth_headers,
    )
    full = await create_open_role(public_client, auth_headers, max_applications=1)
    assert (await submit(public_client, full["public_token"])).status_code == 202
    regenerated = await create_open_role(public_client, auth_headers)
    await public_client.post(
        f"/roles/{regenerated['id']}/public-token", headers=auth_headers
    )
    deleted = await create_open_role(public_client, auth_headers)
    await public_client.delete(f"/roles/{deleted['id']}", headers=auth_headers)
    closed_tokens = [
        "unknown-token-" + "x" * 30,
        "bad token <b>",
        "x" * 5000,
        disabled["public_token"],
        full["public_token"],
        regenerated["public_token"],
        deleted["public_token"],
    ]

    for token in closed_tokens:
        page = await public_client.get(f"/public/roles/{token}")
        sent = await submit(public_client, token, email="other@example.com")
        assert (page.status_code, page.json()) == (404, CLOSED)
        assert (sent.status_code, sent.json()) == (404, CLOSED)

    assert len(await stored_candidates(database_engine, full["id"])) == 1
    assert len(storage.files) == 1
    # Turning applications back on reopens the link at once (S2-AC12).
    await public_client.put(
        f"/roles/{disabled['id']}/accepting-applications",
        json={"accepting_applications": True},
        headers=auth_headers,
    )
    reopened = await public_client.get(f"/public/roles/{disabled['public_token']}")
    assert reopened.status_code == 200


# --- A valid application --------------------------------------------------------


async def test_valid_application_stores_one_processing_candidate(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    """S3-AC1, S3-AC16 (names), S3-AC17, S3-AC20, S3-B7, S3-B9, S3-E10, S2-AC29."""
    role = await create_open_role(public_client, auth_headers)
    cv_text = pdfs.ENGLISH_CV + "\n<script>alert('x')</script> & <b>bold</b>"
    cv = pdfs.english_pdf(cv_text.replace("<", "&lt;").replace(">", "&gt;"))
    odd_file_name = "../../etc/passwd\\" + "ملف" * 100 + ".pdf"
    started = datetime.now(UTC)

    response = await submit(
        public_client,
        role["public_token"],
        name="José O'Brien-Smith",
        email="<b>x</b>@example.com",
        cv=cv,
        file_name=odd_file_name,
        # A broken token on a public route is ignored (S1-B5).
        headers={"Authorization": "Bearer not-a-token"},
    )

    assert (response.status_code, response.json()) == (202, RECEIVED)
    [candidate] = await stored_candidates(database_engine, role["id"])
    assert candidate.status == "processing"
    assert candidate.name == "José O'Brien-Smith"
    assert candidate.email == "<b>x</b>@example.com"
    assert "<script>alert('x')</script> & <b>bold</b>" in candidate.cv_text
    assert candidate.consent_text_version == CONSENT_TEXT_VERSION
    assert started - timedelta(minutes=1) < candidate.consent_at <= datetime.now(UTC)
    assert re.fullmatch(CV_PATH_SHAPE.format(role_id=role["id"]), candidate.cv_path)
    assert "passwd" not in candidate.cv_path
    assert storage.files == {candidate.cv_path: cv}
    assert await cleanup_rows(database_engine, role["id"]) == 0
    # A processing candidate counts on the role page and the dashboard (S2-B16).
    assert await role_count(public_client, auth_headers, role["id"]) == 1
    dashboard = (await public_client.get("/roles", headers=auth_headers)).json()
    assert dashboard["roles"][0]["candidate_count"] == 1


async def test_english_cv_with_a_few_foreign_words_is_accepted(
    public_client: AsyncClient, auth_headers: Headers, database_engine: AsyncEngine
) -> None:
    """S3-AC23, S3-E24."""
    role = await create_open_role(public_client, auth_headers)

    response = await submit(
        public_client,
        role["public_token"],
        cv=pdfs.english_pdf(pdfs.ENGLISH_CV_WITH_ARABIC_LANGUAGE_SKILL),
    )

    assert response.status_code == 202
    assert len(await stored_candidates(database_engine, role["id"])) == 1


async def test_same_email_again_looks_like_success_and_stores_nothing(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    """S3-AC10, S3-E11, S3-E12."""
    role = await create_open_role(public_client, auth_headers)
    await submit(public_client, role["public_token"], email="jane@example.com")

    again = await submit(
        public_client, role["public_token"], email="  JANE@Example.com "
    )

    assert (again.status_code, again.json()) == (202, RECEIVED)
    assert len(await stored_candidates(database_engine, role["id"])) == 1
    assert len(storage.files) == 1


# --- Protection --------------------------------------------------------------------


@pytest.mark.parametrize("honeypot", ["1", "https://spam"], ids=["ticked", "text"])
async def test_filled_honeypot_looks_like_success_and_stores_nothing(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
    monkeypatch: pytest.MonkeyPatch,
    honeypot: str,
) -> None:
    """S3-AC19, S3-E19: even with a file that is no PDF, nothing is checked. "1" is
    what the page sends for a ticked honeypot checkbox (D-92); any other value that is
    not blank is discarded too."""
    role = await create_open_role(public_client, auth_headers)
    spy = PdfSpy(monkeypatch)

    response = await submit(
        public_client,
        role["public_token"],
        honeypot=honeypot,
        cv=pdfs.renamed_png(),
    )

    assert (response.status_code, response.json()) == (202, RECEIVED)
    assert spy.calls == 0
    assert await stored_candidates(database_engine, role["id"]) == []
    assert storage.files == {}


async def test_filled_honeypot_logs_one_line_without_visitor_data(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """D-91, D-37: one INFO line, with no address, token, name, email, or field value;
    the answer and "nothing stored" are unchanged (S3-B2)."""
    role = await create_open_role(public_client, auth_headers)
    token = role["public_token"]
    address = "203.0.113.91"
    name = "Honey Visitor"
    email = "honey.visitor@example.com"
    honeypot = "bot-filled-value"

    with caplog.at_level(logging.INFO, logger="app.applications.service"):
        response = await submit(
            public_client,
            token,
            name=name,
            email=email,
            honeypot=honeypot,
            headers={"X-Forwarded-For": address},
        )

    lines = [
        record for record in caplog.records if record.name == "app.applications.service"
    ]
    assert [(line.levelno, line.getMessage()) for line in lines] == [
        (logging.INFO, "application: honeypot filled, application discarded")
    ]
    log_text = "\n".join(record.getMessage() for record in caplog.records)
    for value in [address, token, name, email, honeypot]:
        assert value not in log_text
    assert (response.status_code, response.json()) == (202, RECEIVED)
    assert await stored_candidates(database_engine, role["id"]) == []
    assert storage.files == {}


async def test_a_filled_website_field_no_longer_discards_the_application(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    """D-91: autofill filled the old honeypot name; that field is now ignored. The
    honeypot itself is sent as "", as the page sends an unticked box (D-92)."""
    role = await create_open_role(public_client, auth_headers)

    response = await submit(
        public_client,
        role["public_token"],
        honeypot="",
        extra_fields={"website": "https://jane.example.com"},
    )

    assert (response.status_code, response.json()) == (202, RECEIVED)
    assert len(await stored_candidates(database_engine, role["id"])) == 1
    assert len(storage.files) == 1


async def test_attempts_over_the_limit_are_refused_before_the_file_is_read(
    public_client: AsyncClient, auth_headers: Headers, monkeypatch: pytest.MonkeyPatch
) -> None:
    """S3-AC13, S3-B1, S3-E20: every attempt counts, honeypot hits and rejected ones
    too; another address still gets through."""
    role = await create_open_role(public_client, auth_headers)
    token = role["public_token"]
    visitor = {"X-Forwarded-For": "203.0.113.7"}
    for attempt in range(APPLICATIONS_PER_IP_PER_HOUR):
        if attempt % 2:
            await submit(public_client, token, honeypot="bot", headers=visitor)
        else:
            await submit(public_client, token, consent=None, cv=b"", headers=visitor)
    spy = PdfSpy(monkeypatch)

    refused = await submit(public_client, token, headers=visitor)
    other = await submit(
        public_client,
        token,
        honeypot="bot",
        headers={"X-Forwarded-For": "198.51.100.1"},
    )

    assert refused.status_code == 429
    assert refused.json() == {
        "error": {
            "code": "rate_limited",
            "message": "Too many attempts. Try again later.",
        }
    }
    assert spy.calls == 0
    assert other.status_code == 202


# --- Field and file errors ---------------------------------------------------------


async def test_field_errors_are_reported_before_the_file_is_read(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """S3-AC9, S3-AC24, S3-E13 (API part): rule codes, never the values."""
    role = await create_open_role(public_client, auth_headers)
    spy = PdfSpy(monkeypatch)

    response = await submit(
        public_client,
        role["public_token"],
        name="جين دو",
        email="not-an-email",
        consent=None,
    )

    assert response.status_code == 422
    assert response.json() == {
        "error": {
            "code": "validation_failed",
            "message": "Some fields are not valid.",
            "fields": [
                {"field": "name", "rule": "english_only"},
                {"field": "email", "rule": "invalid"},
                {"field": "consent", "rule": "required"},
            ],
        }
    }
    assert spy.calls == 0
    assert await stored_candidates(database_engine, role["id"]) == []


async def test_a_body_that_is_no_form_is_a_validation_error(
    public_client: AsyncClient, auth_headers: Headers
) -> None:
    role = await create_open_role(public_client, auth_headers)

    response = await public_client.post(
        f"/public/roles/{role['public_token']}/applications", json={"name": "Jane"}
    )

    assert response.status_code == 422
    assert response.json()["error"]["fields"] == [{"field": "body", "rule": "invalid"}]


CV_REJECTIONS: list[tuple[str, dict[str, Any], int, str]] = [
    ("missing", {"cv": b"", "file_name": ""}, 422, "cv_missing"),
    ("two files", {"extra_files": 1}, 422, "cv_too_many_files"),
    ("too large", {"cv": pdfs.oversized_pdf()}, 413, "cv_too_large"),
    ("renamed png", {"cv": pdfs.renamed_png()}, 422, "cv_not_pdf"),
    ("zero bytes", {"cv": b""}, 422, "cv_not_pdf"),
    ("encrypted", {"cv": pdfs.encrypted_pdf()}, 422, "cv_protected_or_damaged"),
    ("damaged", {"cv": pdfs.damaged_pdf()}, 422, "cv_protected_or_damaged"),
    ("11 pages", {"cv": pdfs.too_many_pages_pdf()}, 422, "cv_too_many_pages"),
    ("scan", {"cv": pdfs.image_only_pdf(watermark="Scan")}, 422, "cv_too_little_text"),
    (
        "tiny text",
        {"cv": pdfs.english_pdf("Jane Doe, engineer.")},
        422,
        "cv_too_little_text",
    ),
    ("arabic", {"cv": pdfs.english_pdf(pdfs.ARABIC_CV)}, 422, "cv_not_english"),
    ("french", {"cv": pdfs.english_pdf(pdfs.FRENCH_CV)}, 422, "cv_not_english"),
    ("spanish", {"cv": pdfs.english_pdf(pdfs.SPANISH_CV)}, 422, "cv_not_english"),
]


async def test_cv_problems_each_have_their_own_code_and_store_nothing(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    """S3-AC3 to S3-AC6, S3-AC8, S3-AC21, S3-AC22, S3-E5 to S3-E7, S3-E9 (API part)."""
    role = await create_open_role(public_client, auth_headers)

    results = {
        case: await submit(public_client, role["public_token"], **request)
        for case, request, _, _ in CV_REJECTIONS
    }

    for case, _, status_code, code in CV_REJECTIONS:
        response = results[case]
        assert (case, response.status_code) == (case, status_code)
        assert (case, response.json()["error"]["code"]) == (case, code)
    assert results["two files"].json()["error"]["message"] == (
        "Only one file is allowed. Please upload a single PDF."
    )
    assert results["arabic"].json()["error"]["message"] == (
        "Only English CVs are accepted. Please upload your CV in English."
    )
    assert await stored_candidates(database_engine, role["id"]) == []
    assert storage.files == {}
    assert await cleanup_rows(database_engine, role["id"]) == 0


async def test_a_file_over_the_limit_on_a_closed_role_gets_the_closed_answer(
    public_client: AsyncClient,
) -> None:
    # Reading stops at the limit; the token still decides first (approved order).
    response = await submit(
        public_client, "no-such-token", cv=b"%PDF-" + b"0" * MAX_CV_SIZE_BYTES
    )

    assert (response.status_code, response.json()) == (404, CLOSED)


async def test_slow_pdf_is_rejected_as_unreadable(
    public_client: AsyncClient, auth_headers: Headers, monkeypatch: pytest.MonkeyPatch
) -> None:
    """S3-AC7, S3-E8: the limit is made shorter than any job, so the child is killed."""
    role = await create_open_role(public_client, auth_headers)
    monkeypatch.setattr(
        application_service, "PDF_PROCESSING_TIMEOUT_SECONDS", TOO_SHORT_TIMEOUT_SECONDS
    )

    response = await submit(public_client, role["public_token"])

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "cv_unreadable"


async def test_language_detector_failure_gives_the_generic_error(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """S3-E26, D-51: never accepted, nothing stored."""

    class BrokenDetector:
        def compute_language_confidence(self, *_: object) -> float:
            raise RuntimeError("model missing")

    role = await create_open_role(public_client, auth_headers)
    monkeypatch.setattr(language, "get_language_detector", BrokenDetector)

    response = await submit(public_client, role["public_token"])

    assert response.status_code == 500
    assert response.json() == {
        "error": {
            "code": "internal_error",
            "message": "Something went wrong. Please try again.",
        }
    }
    assert await stored_candidates(database_engine, role["id"]) == []
    assert storage.files == {}


# --- The final atomic step (S3-B8) ----------------------------------------------------


async def test_simultaneous_submissions_with_one_email_create_one_candidate(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    """S3-AC14, S3-E15."""
    role = await create_open_role(public_client, auth_headers)

    responses = await asyncio.gather(
        submit(public_client, role["public_token"], email="same@example.com"),
        submit(public_client, role["public_token"], email="Same@Example.com"),
    )

    assert [response.status_code for response in responses] == [202, 202]
    assert [response.json() for response in responses] == [RECEIVED, RECEIVED]
    [candidate] = await stored_candidates(database_engine, role["id"])
    # The loser's file was removed at once.
    assert list(storage.files) == [candidate.cv_path]
    assert await cleanup_rows(database_engine, role["id"]) == 0


async def test_simultaneous_submissions_for_the_last_slot_create_one_candidate(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    """S3-AC15, S3-E3."""
    role = await create_open_role(public_client, auth_headers, max_applications=1)

    responses = await asyncio.gather(
        submit(public_client, role["public_token"], email="first@example.com"),
        submit(public_client, role["public_token"], email="second@example.com"),
    )

    assert sorted(response.status_code for response in responses) == [202, 404]
    [candidate] = await stored_candidates(database_engine, role["id"])
    assert list(storage.files) == [candidate.cv_path]
    assert await cleanup_rows(database_engine, role["id"]) == 0


@pytest.mark.parametrize("change", ["disable", "regenerate", "delete"])
async def test_role_closed_while_uploading_rejects_and_removes_the_file(
    change: str,
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    """S3-E2: the final step re-checks the link after the upload."""
    role = await create_open_role(public_client, auth_headers)
    role_id = UUID(role["id"])

    async def close_the_role() -> None:
        async with database_engine.begin() as connection:
            if change == "disable":
                statement = update(Role).values(accepting_applications=False)
            elif change == "regenerate":
                statement = update(Role).values(public_token="replaced-" + role["id"])
            else:
                statement = delete(Role)
            await connection.execute(statement.where(Role.id == role_id))

    storage.before_upload = close_the_role

    response = await submit(public_client, role["public_token"])

    assert (response.status_code, response.json()) == (404, CLOSED)
    assert await stored_candidates(database_engine, role["id"]) == []
    assert storage.files == {}
    assert await cleanup_rows(database_engine, role["id"]) == 0


async def test_failed_upload_stores_nothing_and_keeps_a_cleanup_row(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    """S3-E16: the candidate is asked to retry; a partly written file is removed later
    by the cleaner."""
    role = await create_open_role(public_client, auth_headers)
    storage.upload_fails = True

    response = await submit(public_client, role["public_token"])

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "service_unavailable"
    assert await stored_candidates(database_engine, role["id"]) == []
    assert await cleanup_rows(database_engine, role["id"]) == 1


async def test_failed_insert_removes_the_stored_file(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """S3-E16: the file is stored, the candidate record fails."""
    role = await create_open_role(public_client, auth_headers)

    async def failing_insert(*_: object) -> None:
        raise OperationalError("INSERT", {}, Exception("connection lost"))

    monkeypatch.setattr(application_queries, "add_candidate", failing_insert)

    response = await submit(public_client, role["public_token"])

    assert response.status_code == 500
    assert response.json()["error"]["code"] == "internal_error"
    assert await stored_candidates(database_engine, role["id"]) == []
    assert storage.files == {}
    assert await cleanup_rows(database_engine, role["id"]) == 0


# --- Spec 2 rules that need candidates ----------------------------------------------


async def test_full_role_closes_and_reopens_when_a_candidate_goes(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
) -> None:
    """S3-AC12, S2-AC15 to S2-AC17, S2-AC29. The candidate is deleted straight from
    the database, standing in for Spec 4's delete action."""
    role = await create_open_role(public_client, auth_headers, max_applications=2)
    token = role["public_token"]
    await submit(public_client, token, email="one@example.com")
    await submit(public_client, token, email="two@example.com")
    detail = (
        await public_client.get(f"/roles/{role['id']}", headers=auth_headers)
    ).json()
    assert (detail["status"], detail["candidate_count"]) == ("full", 2)

    lowered = await public_client.put(
        f"/roles/{role['id']}",
        json=edit_payload(detail, max_applications=1),
        headers=auth_headers,
    )
    assert (lowered.json()["status"], lowered.json()["candidate_count"]) == ("full", 2)
    assert (await public_client.get(f"/public/roles/{token}")).status_code == 404

    candidates = await stored_candidates(database_engine, role["id"])
    for candidate in candidates:
        await delete_candidate_row(database_engine, candidate.id)

    assert await role_count(public_client, auth_headers, role["id"]) == 0
    assert (await public_client.get(f"/public/roles/{token}")).status_code == 200
    accepted = await submit(public_client, token, email="three@example.com")
    assert accepted.status_code == 202


async def test_deleting_a_role_removes_its_candidates_and_cv_files(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    """S2-AC18, S2-B10: the count includes processing candidates (S2-AC29)."""
    role = await create_open_role(public_client, auth_headers)
    await submit(public_client, role["public_token"], email="one@example.com")
    await submit(public_client, role["public_token"], email="two@example.com")
    assert len(storage.files) == 2

    deleted = await public_client.delete(f"/roles/{role['id']}", headers=auth_headers)

    assert deleted.json() == {"deleted_candidates": 2}
    assert await stored_candidates(database_engine, role["id"]) == []
    assert storage.files == {}
    assert await cleanup_rows(database_engine, role["id"]) == 0
    page = await public_client.get(f"/public/roles/{role['public_token']}")
    assert (page.status_code, page.json()) == (404, CLOSED)


async def test_files_that_fail_to_delete_wait_for_the_cleaner(
    public_client: AsyncClient,
    auth_headers: Headers,
    database_engine: AsyncEngine,
    storage: FakeStorage,
) -> None:
    """S2-E16: the role is gone at once; its file stays queued for the cleaner."""
    role = await create_open_role(public_client, auth_headers)
    await submit(public_client, role["public_token"])
    storage.delete_fails = True

    deleted = await public_client.delete(f"/roles/{role['id']}", headers=auth_headers)

    assert deleted.status_code == 200
    assert await stored_candidates(database_engine, role["id"]) == []
    assert len(storage.files) == 1
    assert await cleanup_rows(database_engine, role["id"]) == 1
