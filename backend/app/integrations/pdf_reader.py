"""PDF checks and text extraction (architecture.md section 7, D-33).

The file is checked for the PDF signature here; everything PyMuPDF does runs in a
short-lived child process (`pdf_job.py`) that is killed when `timeout_seconds` runs
out. At most `MAX_CONCURRENT_PDF_JOBS` jobs run at once; waiting for a slot does not
count toward the time limit. Plain values in, plain values out: this module knows
nothing about candidates.
"""

import asyncio
import json
import subprocess
import sys
from dataclasses import dataclass
from enum import StrEnum
from functools import lru_cache
from pathlib import Path

from app.core.config import get_settings

JOB_SCRIPT = Path(__file__).with_name("pdf_job.py")
PDF_SIGNATURE = b"%PDF-"
# The signature must appear within the first 1024 bytes (section 7, step 3).
SIGNATURE_SEARCH_BYTES = 1024


class PdfProblem(StrEnum):
    NOT_PDF = "not_pdf"
    PROTECTED_OR_DAMAGED = "protected_or_damaged"
    TOO_MANY_PAGES = "too_many_pages"
    TIMED_OUT = "timed_out"
    # The job ended without an answer, for example when it hit its memory ceiling.
    UNREADABLE = "unreadable"


class PdfRejectedError(Exception):
    def __init__(self, problem: PdfProblem) -> None:
        super().__init__(problem.value)
        self.problem = problem


@dataclass(frozen=True)
class PdfText:
    page_count: int
    text: str


@lru_cache
def job_slots() -> asyncio.Semaphore:
    return asyncio.Semaphore(get_settings().max_concurrent_pdf_jobs)


def has_pdf_signature(content: bytes) -> bool:
    # The extension and the content type sent by the browser are never used.
    return PDF_SIGNATURE in content[:SIGNATURE_SEARCH_BYTES]


async def read_pdf(content: bytes, max_pages: int, timeout_seconds: float) -> PdfText:
    """The page count and cleaned text of a valid PDF, or PdfRejectedError."""
    if not has_pdf_signature(content):
        raise PdfRejectedError(PdfProblem.NOT_PDF)
    async with job_slots():
        # A thread waits for the child, so this works on every event loop type.
        output = await asyncio.to_thread(run_job, content, max_pages, timeout_seconds)
    return parse_job_output(output)


def run_job(content: bytes, max_pages: int, timeout_seconds: float) -> bytes:
    memory_limit_mb = get_settings().pdf_job_memory_limit_mb
    command = [
        sys.executable,
        "-I",
        str(JOB_SCRIPT),
        str(max_pages),
        str(memory_limit_mb),
    ]
    try:
        # On timeout, subprocess.run kills the child and waits for it to end.
        completed = subprocess.run(
            command,
            input=content,
            capture_output=True,
            timeout=timeout_seconds,
            check=False,
        )
    except subprocess.TimeoutExpired:
        raise PdfRejectedError(PdfProblem.TIMED_OUT) from None
    if completed.returncode != 0:
        raise PdfRejectedError(PdfProblem.UNREADABLE)
    return completed.stdout


def parse_job_output(output: bytes) -> PdfText:
    try:
        result = json.loads(output)
    except ValueError:
        raise PdfRejectedError(PdfProblem.UNREADABLE) from None
    if result.get("outcome") != "ok":
        raise PdfRejectedError(problem_from_outcome(result.get("outcome")))
    return PdfText(page_count=result["page_count"], text=result["text"])


def problem_from_outcome(outcome: object) -> PdfProblem:
    try:
        return PdfProblem(outcome)
    except ValueError:
        return PdfProblem.UNREADABLE
