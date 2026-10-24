"""D-54: the role scope of the queue is for tests only. No production code may give it
a value: the only calls in `app/` that pass `role_scope` hand on the parameter they
received themselves, and every call chain starts at a Worker built without it
(`app/main.py`). Requests never reach the scoped statements: the re-evaluate update
works on one candidate id."""

import ast
from pathlib import Path

APP_FOLDER = Path(__file__).resolve().parents[2] / "app"
SCOPE = "role_scope"


def is_passed_on(value: ast.expr) -> bool:
    """`role_scope=role_scope` or `role_scope=self.role_scope`."""
    if isinstance(value, ast.Name):
        return value.id == SCOPE
    return (
        isinstance(value, ast.Attribute)
        and value.attr == SCOPE
        and isinstance(value.value, ast.Name)
        and value.value.id == "self"
    )


def scope_arguments() -> list[tuple[str, int, bool]]:
    found = []
    for path in APP_FOLDER.rglob("*.py"):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if not isinstance(node, ast.Call):
                continue
            for keyword in node.keywords:
                if keyword.arg == SCOPE:
                    found.append((path.name, node.lineno, is_passed_on(keyword.value)))
    return found


def test_production_code_never_sets_a_role_scope() -> None:
    arguments = scope_arguments()
    # The worker and the service hand the parameter on; nothing creates a value.
    assert arguments
    assert all(passed_on for _, _, passed_on in arguments), arguments
    assert {name for name, _, _ in arguments} <= {"worker.py", "service.py"}


def test_the_production_worker_is_built_without_a_scope() -> None:
    tree = ast.parse((APP_FOLDER / "main.py").read_text(encoding="utf-8"))
    worker_calls = [
        node
        for node in ast.walk(tree)
        if isinstance(node, ast.Call)
        and isinstance(node.func, ast.Name)
        and node.func.id == "Worker"
    ]
    assert len(worker_calls) == 1
    assert SCOPE not in {keyword.arg for keyword in worker_calls[0].keywords}
    assert len(worker_calls[0].args) == 0


def test_no_router_reaches_the_scoped_queue_statements() -> None:
    for router in APP_FOLDER.rglob("router.py"):
        source = router.read_text(encoding="utf-8")
        for name in ("mark_stuck", "claim_next", SCOPE):
            assert name not in source, (router, name)
