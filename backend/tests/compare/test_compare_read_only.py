"""S7-B9, S7-AC17: the comparison is read only. Its one route is a GET, and the
feature's code names no statement or session call that writes."""

import ast
from pathlib import Path

from app.compare.router import router

COMPARE_FOLDER = Path(__file__).resolve().parents[2] / "app" / "compare"
WRITING_NAMES = {
    "insert",
    "update",
    "delete",
    "add",
    "add_all",
    "merge",
    "flush",
    "commit",
    "with_for_update",
}


def test_the_comparison_route_is_a_get() -> None:
    assert [route.methods for route in router.routes] == [{"GET"}]


def test_compare_code_names_nothing_that_writes() -> None:
    found = []
    for path in COMPARE_FOLDER.glob("*.py"):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            name = None
            if isinstance(node, ast.Name):
                name = node.id
            elif isinstance(node, ast.Attribute):
                name = node.attr
            elif isinstance(node, ast.alias):
                name = node.name
            if name in WRITING_NAMES:
                found.append((path.name, name))
    assert found == []
