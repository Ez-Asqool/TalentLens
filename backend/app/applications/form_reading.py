"""Reading the application form from the request body, as a stream, in memory only.

FastAPI's own form handling would hand the file to a temporary file on disk once it
grows past 1 MB, and the CV must never be written to disk (architecture.md section
6). The body is read chunk by chunk and reading stops as soon as it passes the CV
limit plus a small allowance for the other fields. Only the first file's bytes are
kept: further files are counted, so that the whole request can be rejected (S3-E9).
The original file name is read only to tell an empty file input apart; it is never
kept (S3-B7, S3-E10).
"""

from dataclasses import dataclass, field

from fastapi import Request
from python_multipart.exceptions import MultipartParseError
from python_multipart.multipart import MultipartParser, parse_options_header

from app.core.constants import MAX_CV_SIZE_BYTES

CONTENT_DISPOSITION = b"content-disposition"
MULTIPART_FORM = b"multipart/form-data"


@dataclass
class ApplicationForm:
    """What the request held. `too_large`: reading stopped at the size limit, so later
    fields may be missing. `malformed`: the body was not a readable multipart form."""

    fields: dict[str, str] = field(default_factory=dict)
    cv: bytes | None = None
    file_count: int = 0
    too_large: bool = False
    malformed: bool = False


@dataclass
class Part:
    headers: dict[bytes, bytes] = field(default_factory=dict)
    content: bytearray = field(default_factory=bytearray)
    header_field: bytearray = field(default_factory=bytearray)
    header_value: bytearray = field(default_factory=bytearray)


class FormCollector:
    """Callbacks for the multipart parser: one Part at a time into an ApplicationForm."""

    def __init__(self) -> None:
        self.form = ApplicationForm()
        self.part = Part()

    def callbacks(self) -> dict[str, object]:
        return {
            "on_part_begin": self.begin_part,
            "on_header_field": self.add_header_field,
            "on_header_value": self.add_header_value,
            "on_header_end": self.end_header,
            "on_part_data": self.add_data,
            "on_part_end": self.end_part,
        }

    def begin_part(self) -> None:
        self.part = Part()

    def add_header_field(self, data: bytes, start: int, end: int) -> None:
        self.part.header_field += data[start:end]

    def add_header_value(self, data: bytes, start: int, end: int) -> None:
        self.part.header_value += data[start:end]

    def end_header(self) -> None:
        name = bytes(self.part.header_field).lower()
        self.part.headers[name] = bytes(self.part.header_value)
        self.part.header_field = bytearray()
        self.part.header_value = bytearray()

    def add_data(self, data: bytes, start: int, end: int) -> None:
        # Only the first file is kept; text fields are small (bounded by the body cap).
        if self.is_file_part() and self.form.file_count > 0:
            return
        self.part.content += data[start:end]

    def end_part(self) -> None:
        _, options = parse_options_header(self.part.headers.get(CONTENT_DISPOSITION))
        if b"filename" not in options:
            name = options.get(b"name", b"").decode("utf-8", errors="replace")
            # The first value of a repeated field counts.
            self.form.fields.setdefault(
                name, bytes(self.part.content).decode("utf-8", errors="replace")
            )
            return
        # A file input left empty sends a part with no name and no content.
        if not options[b"filename"] and not self.part.content:
            return
        if self.form.file_count == 0:
            self.form.cv = bytes(self.part.content)
        self.form.file_count += 1

    def is_file_part(self) -> bool:
        _, options = parse_options_header(self.part.headers.get(CONTENT_DISPOSITION))
        return b"filename" in options


async def read_application_form(
    request: Request, fields_max_bytes: int
) -> ApplicationForm:
    body_limit = MAX_CV_SIZE_BYTES + fields_max_bytes
    content_type, options = parse_options_header(request.headers.get("content-type"))
    if content_type != MULTIPART_FORM or not options.get(b"boundary"):
        return ApplicationForm(malformed=True)
    if int(request.headers.get("content-length") or 0) > body_limit:
        return ApplicationForm(too_large=True)

    collector = FormCollector()
    parser = MultipartParser(options[b"boundary"], collector.callbacks())
    received = 0
    try:
        async for chunk in request.stream():
            received += len(chunk)
            if received > body_limit:
                # Stop reading: an oversized upload cannot fill the memory (section 6).
                collector.form.too_large = True
                break
            parser.write(chunk)
        else:
            parser.finalize()
    except MultipartParseError:
        collector.form.malformed = True
    return collector.form
