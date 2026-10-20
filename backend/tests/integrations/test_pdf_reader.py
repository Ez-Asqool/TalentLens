"""PDF checks and extraction in the child process (architecture.md section 7, S3-B5).

Real child processes with generated PDFs; no network.
"""

import pytest

from app.core.constants import (
    MAX_CV_PAGES,
    MIN_EXTRACTED_TEXT_LENGTH,
    PDF_PROCESSING_TIMEOUT_SECONDS,
)
from app.integrations.pdf_job import clean_text
from app.integrations.pdf_reader import (
    PdfProblem,
    PdfRejectedError,
    parse_job_output,
    read_pdf,
)
from tests import pdfs

pytestmark = pytest.mark.anyio

# Shorter than starting the child takes, so the job is killed (S3-E8).
TOO_SHORT_TIMEOUT_SECONDS = 0.01


async def problem_of(content: bytes) -> PdfProblem:
    with pytest.raises(PdfRejectedError) as rejection:
        await read_pdf(content, MAX_CV_PAGES, PDF_PROCESSING_TIMEOUT_SECONDS)
    return rejection.value.problem


async def test_text_pdf_gives_page_count_and_text() -> None:
    result = await read_pdf(
        pdfs.text_pdf(pdfs.ENGLISH_CV, pages=MAX_CV_PAGES),
        MAX_CV_PAGES,
        PDF_PROCESSING_TIMEOUT_SECONDS,
    )

    assert result.page_count == MAX_CV_PAGES
    assert "Senior Backend Engineer" in result.text


@pytest.mark.parametrize(
    ("content", "expected"),
    [
        pytest.param(pdfs.renamed_png(), PdfProblem.NOT_PDF, id="renamed-png"),
        pytest.param(b"", PdfProblem.NOT_PDF, id="zero-bytes"),
        pytest.param(
            b"x" * 1024 + b"%PDF-1.7", PdfProblem.NOT_PDF, id="signature-too-late"
        ),
        pytest.param(pdfs.damaged_pdf(), PdfProblem.PROTECTED_OR_DAMAGED, id="damaged"),
        pytest.param(
            pdfs.encrypted_pdf(), PdfProblem.PROTECTED_OR_DAMAGED, id="user-password"
        ),
        pytest.param(
            pdfs.encrypted_pdf(user_password=""),
            PdfProblem.PROTECTED_OR_DAMAGED,
            id="owner-password-only",
        ),
        pytest.param(
            pdfs.too_many_pages_pdf(), PdfProblem.TOO_MANY_PAGES, id="too-many-pages"
        ),
    ],
)
async def test_rejected_files(content: bytes, expected: PdfProblem) -> None:
    assert await problem_of(content) == expected


async def test_scan_has_too_little_text() -> None:
    for content in (pdfs.image_only_pdf(), pdfs.image_only_pdf(watermark="Scanned")):
        result = await read_pdf(content, MAX_CV_PAGES, PDF_PROCESSING_TIMEOUT_SECONDS)
        assert len(result.text) < MIN_EXTRACTED_TEXT_LENGTH


async def test_job_over_the_time_limit_is_killed() -> None:
    with pytest.raises(PdfRejectedError) as rejection:
        await read_pdf(pdfs.english_pdf(), MAX_CV_PAGES, TOO_SHORT_TIMEOUT_SECONDS)

    assert rejection.value.problem == PdfProblem.TIMED_OUT


@pytest.mark.parametrize("output", [b"", b"not json", b'{"outcome": "surprise"}'])
def test_job_without_a_valid_answer_is_unreadable(output: bytes) -> None:
    with pytest.raises(PdfRejectedError) as rejection:
        parse_job_output(output)

    assert rejection.value.problem == PdfProblem.UNREADABLE


def test_cleaning_removes_control_characters_and_keeps_line_breaks() -> None:
    raw = "Jane\x00 Doe\x07\r\n\r\n\r\n\r\nSkills:\t Python   SQL \x0c\nEnd\x1b"

    assert clean_text(raw) == "Jane Doe\n\nSkills: Python SQL\nEnd"


def test_cleaning_keeps_other_text_unchanged() -> None:
    text = "<b>Senior</b> engineer & **lead**\nC# / .NET (5+ years) – José"

    assert clean_text(text) == text
