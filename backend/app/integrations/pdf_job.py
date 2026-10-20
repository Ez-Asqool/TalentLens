"""One PDF check-and-extract job, run as its own short-lived process (D-33).

Started by `pdf_reader.py` with `python -I pdf_job.py <max_pages> <memory_limit_mb>`.
The PDF arrives on stdin and is never written to disk. One JSON object goes to stdout:
{"outcome": "ok", "page_count": n, "text": "..."} or {"outcome": "<problem>"}.

This file imports only the standard library and PyMuPDF, never the app, so the child
starts quickly and runs nothing but this job (architecture.md section 7). It never
renders pages, runs scripts, or extracts embedded files or images.
"""

import json
import re
import sys
import unicodedata

PROTECTED_OR_DAMAGED = "protected_or_damaged"
TOO_MANY_PAGES = "too_many_pages"
OK = "ok"

# Line breaks are kept so sections stay readable; every other control character
# (the null character among them) is removed (S3-E14).
KEPT_CONTROL_CHARACTERS = {"\n"}
SPACE_RUN = re.compile(r"[ \t]+")
BLANK_LINE_RUN = re.compile(r"\n{3,}")
BYTES_PER_MB = 1024 * 1024


def clean_text(raw_text: str) -> str:
    """Text cleaning of architecture.md section 7: control characters removed, runs of
    spaces and blank lines collapsed, line breaks kept, nothing else changed."""
    text = raw_text.replace("\r\n", "\n").replace("\r", "\n").replace("\t", " ")
    text = "".join(
        character
        for character in text
        if character in KEPT_CONTROL_CHARACTERS
        or unicodedata.category(character) != "Cc"
    )
    lines = [SPACE_RUN.sub(" ", line).strip() for line in text.split("\n")]
    return BLANK_LINE_RUN.sub("\n\n", "\n".join(lines)).strip()


def limit_memory(memory_limit_mb: int) -> None:
    # A memory ceiling where the platform allows it (Linux), so a hostile file cannot
    # take down the server. The data limit counts the heap, not the mapped libraries.
    if memory_limit_mb <= 0 or not sys.platform.startswith("linux"):
        return
    import resource

    limit = memory_limit_mb * BYTES_PER_MB
    resource.setrlimit(resource.RLIMIT_DATA, (limit, limit))


def is_encrypted(document: object) -> bool:
    # An owner-password-only file opens without a password, so the encryption entry of
    # the metadata is checked too: any encryption rejects the file (section 7, step 4).
    metadata = getattr(document, "metadata", None) or {}
    return bool(
        getattr(document, "needs_pass", False)
        or getattr(document, "is_encrypted", False)
        or metadata.get("encryption")
    )


def read_document(content: bytes, max_pages: int) -> dict[str, object]:
    import pymupdf

    try:
        document = pymupdf.open(stream=content, filetype="pdf")
    except Exception:  # noqa: BLE001  (a hostile file can raise anything)
        return {"outcome": PROTECTED_OR_DAMAGED}
    if is_encrypted(document):
        return {"outcome": PROTECTED_OR_DAMAGED}
    # The page count is read before any text (section 7, step 6).
    if document.page_count == 0:
        return {"outcome": PROTECTED_OR_DAMAGED}
    if document.page_count > max_pages:
        return {"outcome": TOO_MANY_PAGES}
    try:
        pages = [page.get_text("text") for page in document]
    except Exception:  # noqa: BLE001  (a hostile file can raise anything)
        return {"outcome": PROTECTED_OR_DAMAGED}
    return {
        "outcome": OK,
        "page_count": document.page_count,
        "text": clean_text("\n".join(pages)),
    }


def main() -> None:
    max_pages = int(sys.argv[1])
    memory_limit_mb = int(sys.argv[2])
    import pymupdf

    # MuPDF's warnings about broken files are not needed; the outcome says enough.
    pymupdf.TOOLS.mupdf_display_errors(False)
    pymupdf.TOOLS.mupdf_display_warnings(False)
    limit_memory(memory_limit_mb)
    result = read_document(sys.stdin.buffer.read(), max_pages)
    sys.stdout.write(json.dumps(result))


if __name__ == "__main__":
    main()
