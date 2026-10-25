"""S6-B14: History is read only. Every History route is a GET, and the feature's code
names no statement or session call that writes."""

import ast
from pathlib import Path

from app.history.router import router

HISTORY_FOLDER = Path(__file__).resolve().parents[2] / "app" / "history"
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


def test_every_history_route_is_a_get() -> None:
    methods = [route.methods for route in router.routes]
    assert len(methods) == 5
    assert all(route_methods == {"GET"} for route_methods in methods)


def test_history_code_names_nothing_that_writes() -> None:
    found = []
    for path in HISTORY_FOLDER.glob("*.py"):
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
