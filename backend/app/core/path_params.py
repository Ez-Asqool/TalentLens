"""Ids and version numbers read from the request address, shared by the routers.

A malformed value is answered like a missing resource, never with a validation error,
so it gives the same Not found as an id that names nothing (S1-E8, S6-E9).
"""

import re
from uuid import UUID

from app.core.errors import NotFoundError

# ASCII digits only: Python's \d also matches digits of other scripts.
VERSION_NUMBER = re.compile(r"[0-9]+")
FIRST_VERSION = 1
# The largest value of a Postgres `integer` column; a larger number names no version.
LARGEST_VERSION_NUMBER = 2**31 - 1


def parse_id(value: str) -> UUID:
    # A malformed id is answered like a missing resource (S1-E8).
    try:
        return UUID(value)
    except ValueError:
        raise NotFoundError() from None


def parse_version_number(value: str) -> int:
    """A version number that is not a whole number of at least 1 is answered like a
    missing version (S6-E9); the comparison uses the same rule (Spec 7)."""
    # The length is checked before converting: Python refuses very long numbers.
    if (
        not VERSION_NUMBER.fullmatch(value)
        or len(value) > len(str(LARGEST_VERSION_NUMBER))
        or not FIRST_VERSION <= int(value) <= LARGEST_VERSION_NUMBER
    ):
        raise NotFoundError()
    return int(value)
