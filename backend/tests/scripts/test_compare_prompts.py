"""The prompt comparison tool (D-62, architecture.md section 8, "How to add a prompt
version"): read-only by its imports, a dry run unless --yes, and a table of numbers
only. The AI answers are scripted; no test calls OpenAI."""

import json
import subprocess
import sys
from pathlib import Path

import pytest

from app.candidates.service import fit_label_for_score
from app.core.constants import EVALUATION_MAX_ATTEMPTS, MAX_SCORE, MIN_SCORE
from app.integrations.ai.prompt import EVAL_V1, EVAL_V2
from scripts import compare_prompts
from scripts.compare_prompts import (
    compare,
    fit_label,
    main,
    report_lines,
    role_from_json,
)
from tests.integrations.scripted_openai import (
    ROLE,
    ScriptedOpenAi,
    answer,
    timeout,
    valid_answer,
)
from tests.pdfs import damaged_pdf, english_pdf

# The first line of tests.pdfs.ENGLISH_CV, which the PDF keeps on one line.
CV_FIRST_LINE = "Jane Doe. Senior Backend Engineer."
BACKEND = Path(__file__).resolve().parents[2]
EXAMPLE_ROLE = BACKEND / "scripts" / "example_role.json"
FEATURES = ("roles", "applications", "candidates", "evaluations", "history", "compare")
SECRET_TEXTS = (
    "Strong Python and PostgreSQL background",
    "Eight years of Python.",
    "No FastAPI mentioned.",
    "Ask about scaling the billing system.",
    "test-openai-key",
)


def cv_folder(tmp_path: Path) -> Path:
    (tmp_path / "a-readable.pdf").write_bytes(english_pdf())
    (tmp_path / "b-damaged.pdf").write_bytes(damaged_pdf())
    (tmp_path / "notes.txt").write_text("not a PDF, not counted")
    return tmp_path


def lines_of(output: str) -> list[list[str]]:
    return [cells(line) for line in output.splitlines()]


def cells(line: str) -> list[str]:
    return line.split()


# --- Read-only by construction ---------------------------------------------------


def test_the_script_imports_no_database_module_and_no_feature() -> None:
    # The same idea as D-54: checked on what the import actually loads, in a fresh
    # interpreter, so a module pulled in through another one is caught too.
    code = (
        "import sys, scripts.compare_prompts\n"
        "print('\\n'.join(sorted(name for name in sys.modules)))"
    )
    loaded = subprocess.run(
        [sys.executable, "-c", code],
        cwd=BACKEND,
        capture_output=True,
        text=True,
        check=True,
    ).stdout.split()
    assert "app.integrations.ai.client" in loaded
    assert "app.core.db" not in loaded
    assert [name for name in loaded if name.endswith(".queries")] == []
    features = [
        name
        for name in loaded
        if name.startswith("app.") and name.split(".")[1] in FEATURES
    ]
    assert features == []


def test_the_label_matches_the_one_the_app_derives() -> None:
    for score in range(MIN_SCORE, MAX_SCORE + 1):
        assert fit_label(score) == fit_label_for_score(score)


# --- Arguments and the dry run ---------------------------------------------------


def test_without_yes_it_prints_the_plan_and_creates_no_client(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    def refuse(*arguments: object) -> None:
        raise AssertionError("a dry run must not reach OpenAI or the settings")

    monkeypatch.setattr(compare_prompts, "create_openai_client", refuse)
    monkeypatch.setattr(compare_prompts, "get_settings", refuse)
    folder = cv_folder(tmp_path)
    exit_code = main(
        [
            *("--role", str(EXAMPLE_ROLE), "--cv-dir", str(folder)),
            *("--templates", "eval-v1,eval-v2", "--runs", "3"),
        ]
    )
    output = capsys.readouterr().out
    assert exit_code == 0
    assert "CVs: 2" in output
    assert "Templates: eval-v1, eval-v2" in output
    assert "Runs per CV and template: 3" in output
    assert "Calls: 12" in output
    assert "Estimated cost: about $0.13 (an estimate at $0.011 per call" in output
    assert "Dry run: nothing was sent." in output


def test_the_default_is_the_current_template_twice(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    main(["--role", str(EXAMPLE_ROLE), "--cv-dir", str(cv_folder(tmp_path))])
    output = capsys.readouterr().out
    assert "Templates: eval-v2" in output
    assert "Runs per CV and template: 2" in output
    assert "Calls: 4" in output


@pytest.mark.parametrize(
    ("extra", "message"),
    [
        (["--templates", "eval-v9"], "Unknown prompt version 'eval-v9'"),
        (["--runs", "0"], "must be at least 1"),
    ],
    ids=["unknown template", "zero runs"],
)
def test_bad_arguments_stop_before_anything_runs(
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    extra: list[str],
    message: str,
) -> None:
    with pytest.raises(SystemExit) as stopped:
        main(["--role", str(EXAMPLE_ROLE), "--cv-dir", str(tmp_path), *extra])
    assert stopped.value.code == 2
    assert message in capsys.readouterr().err


def test_a_role_file_without_a_key_names_the_key(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    role = json.loads(EXAMPLE_ROLE.read_text(encoding="utf-8"))
    del role["minimum_years"]
    role_file = tmp_path / "role.json"
    role_file.write_text(json.dumps(role), encoding="utf-8")
    with pytest.raises(SystemExit):
        main(["--role", str(role_file), "--cv-dir", str(tmp_path)])
    assert "the role file has no key 'minimum_years'" in capsys.readouterr().err


def test_the_example_role_maps_to_a_role_brief() -> None:
    role = role_from_json(json.loads(EXAMPLE_ROLE.read_text(encoding="utf-8")))
    assert role.required_skills == ("Python", "PostgreSQL", "REST API design")
    assert role.minimum_years == 3
    assert role.custom_criteria[0].name == "Ownership"


# --- The comparison table --------------------------------------------------------


@pytest.mark.anyio
async def test_the_table_has_one_row_per_run_and_a_spread_per_template(
    tmp_path: Path,
) -> None:
    scripted = ScriptedOpenAi(
        answer(valid_answer(score=82)),
        answer(valid_answer(score=78, gaps=[], estimated_years=None)),
        answer(valid_answer(score=60)),
        *[timeout()] * EVALUATION_MAX_ATTEMPTS,
    )
    folder = cv_folder(tmp_path)
    rows = await compare(
        ROLE,
        compare_prompts.cv_files(folder),
        (EVAL_V1, EVAL_V2),
        2,
        scripted.evaluator,
    )
    lines = lines_of("\n".join(report_lines(rows)))
    # The readable CV went through the app's own reader and was sent; the damaged one
    # stopped before any call.
    assert CV_FIRST_LINE in scripted.requests[0]["input"]
    assert len(scripted.requests) == 3 + EVALUATION_MAX_ATTEMPTS
    assert lines[0] == list(compare_prompts.TABLE_HEADER)
    assert lines[1:6] == [
        cells("a-readable.pdf eval-v1 1 valid 82 strong 8 2 1 1 eval-v1/low"),
        cells("a-readable.pdf eval-v1 2 valid 78 strong - 2 0 1 eval-v1/low"),
        cells("a-readable.pdf eval-v2 1 valid 60 possible 8 2 1 1 eval-v2/low"),
        # Every attempt of the last run timed out: the reason, no numbers.
        cells("a-readable.pdf eval-v2 2 ai_unavailable - - - - - - eval-v2/low"),
        cells("b-damaged.pdf - - pdf rejected: protected_or_damaged - - - - - - -"),
    ]
    spreads = lines[lines.index(list(compare_prompts.SPREAD_HEADER)) :]
    assert spreads[1:] == [
        cells("a-readable.pdf eval-v1 2 4"),
        cells("a-readable.pdf eval-v2 1 -"),
    ]


@pytest.mark.anyio
async def test_the_table_never_shows_evaluation_text_cv_text_or_the_key(
    tmp_path: Path,
) -> None:
    scripted = ScriptedOpenAi(answer(valid_answer()))
    (tmp_path / "cv.pdf").write_bytes(english_pdf())
    rows = await compare(ROLE, [tmp_path / "cv.pdf"], (EVAL_V2,), 1, scripted.evaluator)
    output = "\n".join(report_lines(rows))
    for private_text in (*SECRET_TEXTS, CV_FIRST_LINE):
        assert private_text not in output
