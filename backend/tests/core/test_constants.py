"""The constants match the Constants table of docs/specs.md (CLAUDE.md section 3), so
the backend and the frontend, whose lib/constants.test.ts reads the same table, cannot
drift apart. A file read only: no database."""

import re
from pathlib import Path

import pytest

from app.core import constants

SPECS_PATH = Path(__file__).resolve().parents[3] / "docs" / "specs.md"
# Rows such as "| `NAME` | 5 | Spec 2 | ... |".
TABLE_ROW = re.compile(r"^\| `([A-Z_]+)` \| ([^|]+) \|", re.MULTILINE)
# Computed in constants.py from a table value, so not a row of their own.
DERIVED = {"MAX_CV_SIZE_BYTES"}


def specs_table() -> dict[str, str]:
    text = SPECS_PATH.read_text(encoding="utf-8")
    return {name: value.strip() for name, value in TABLE_ROW.findall(text)}


def numeric_constants() -> list[tuple[str, float]]:
    return [
        (name, value)
        for name, value in vars(constants).items()
        if name.isupper() and isinstance(value, int | float) and name not in DERIVED
    ]


def test_the_table_is_found() -> None:
    assert len(specs_table()) > 30


@pytest.mark.parametrize(("name", "value"), numeric_constants())
def test_constant_has_the_value_of_the_table(name: str, value: float) -> None:
    table = specs_table()
    assert name in table, f"{name} is not in the Constants table"
    assert float(table[name]) == value
