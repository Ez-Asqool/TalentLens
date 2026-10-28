"""Compare prompt templates on a folder of CV PDFs (architecture.md section 8, "How to
add a prompt version", D-62).

Run from backend/:
    python -m scripts.compare_prompts --role scripts/example_role.json --cv-dir scripts/cvs

Without --yes it is a dry run: it prints the number of calls and an estimated cost and
calls nothing. With --yes it reads backend/.env, extracts each CV with the app's own PDF
reader, and evaluates it with each chosen template, --runs times. Every call costs money.

Read-only: it imports no database module and writes nothing. It prints numbers only,
never evaluation text, CV text, or the key (NFR-15).
"""

import argparse
import asyncio
import json
import sys
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from app.core.config import get_settings
from app.core.constants import (
    FIT_POSSIBLE_MIN_SCORE,
    FIT_STRONG_MIN_SCORE,
    MAX_CV_PAGES,
    PDF_PROCESSING_TIMEOUT_SECONDS,
)
from app.integrations.ai.client import OpenAiEvaluator, create_openai_client
from app.integrations.ai.prompt import (
    CURRENT_PROMPT,
    PromptTemplate,
    UnknownPromptVersionError,
    template_for,
)
from app.integrations.ai.results import (
    AiEvaluation,
    AiFailure,
    CustomCriterionBrief,
    RoleBrief,
    ValidatedAnswer,
)
from app.integrations.pdf_reader import PdfRejectedError, read_pdf

DEFAULT_RUNS = 2
# Measured in D-61: $0.21 for 19 calls and $0.09 for 8 calls, about $0.011 each.
ESTIMATED_COST_PER_CALL_USD = 0.011
NO_VALUE = "-"
TABLE_HEADER = (
    "CV",
    "TEMPLATE",
    "RUN",
    "RESULT",
    "SCORE",
    "LABEL",
    "YEARS",
    "STRENGTHS",
    "GAPS",
    "FOCUS",
    "PROMPT_VERSION",
)
SPREAD_HEADER = ("CV", "TEMPLATE", "VALID_RUNS", "SPREAD")

EvaluatorFactory = Callable[[PromptTemplate], OpenAiEvaluator]


@dataclass(frozen=True)
class ComparisonRow:
    cv_name: str
    template_label: str
    # None when the PDF could not be read, so nothing ran.
    run: int | None
    result: str
    answer: ValidatedAnswer | None
    prompt_version: str


def fit_label(score: int) -> str:
    """The same rule as `candidates.service.fit_label_for_score` (a test keeps them
    equal); copied because that module imports the candidates queries (D-62)."""
    if score >= FIT_STRONG_MIN_SCORE:
        return "strong"
    if score >= FIT_POSSIBLE_MIN_SCORE:
        return "possible"
    return "weak"


def positive_whole_number(value: str) -> int:
    number = int(value)
    if number < 1:
        raise argparse.ArgumentTypeError("must be at least 1")
    return number


def argument_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m scripts.compare_prompts",
        description="Compare prompt templates on CV PDFs. A dry run unless --yes.",
    )
    parser.add_argument("--role", type=Path, required=True, help="role JSON file")
    parser.add_argument("--cv-dir", type=Path, required=True, help="folder of PDFs")
    parser.add_argument(
        "--templates",
        default=CURRENT_PROMPT.version,
        help="labels separated by commas (default: the current template)",
    )
    parser.add_argument("--runs", type=positive_whole_number, default=DEFAULT_RUNS)
    parser.add_argument("--yes", action="store_true", help="call OpenAI (costs money)")
    return parser


def chosen_templates(labels: str) -> tuple[PromptTemplate, ...]:
    return tuple(template_for(label.strip()) for label in labels.split(","))


def role_from_json(values: dict[str, Any]) -> RoleBrief:
    """Raises KeyError for a missing key."""
    return RoleBrief(
        title=values["title"],
        description=values["description"],
        required_skills=tuple(values["required_skills"]),
        preferred_skills=tuple(values["preferred_skills"]),
        minimum_years=values["minimum_years"],
        custom_criteria=tuple(
            CustomCriterionBrief(criterion["name"], criterion["description"])
            for criterion in values["custom_criteria"]
        ),
    )


def cv_files(folder: Path) -> list[Path]:
    return sorted(folder.glob("*.pdf"))


def plan_lines(
    cv_count: int, templates: Sequence[PromptTemplate], runs: int
) -> list[str]:
    calls = cv_count * len(templates) * runs
    cost = calls * ESTIMATED_COST_PER_CALL_USD
    labels = ", ".join(template.version for template in templates)
    return [
        f"CVs: {cv_count}",
        f"Templates: {labels}",
        f"Runs per CV and template: {runs}",
        f"Calls: {calls}",
        (
            f"Estimated cost: about ${cost:.2f} (an estimate at "
            f"${ESTIMATED_COST_PER_CALL_USD} per call, measured in D-61; retried "
            "attempts add calls, PDFs that cannot be read remove them)"
        ),
    ]


async def compare(
    role: RoleBrief,
    cvs: Sequence[Path],
    templates: Sequence[PromptTemplate],
    runs: int,
    evaluator_for: EvaluatorFactory,
) -> list[ComparisonRow]:
    rows: list[ComparisonRow] = []
    for index, path in enumerate(cvs, start=1):
        try:
            pdf = await read_pdf(
                path.read_bytes(), MAX_CV_PAGES, PDF_PROCESSING_TIMEOUT_SECONDS
            )
        except PdfRejectedError as rejection:
            result = f"pdf rejected: {rejection.problem.value}"
            rows.append(
                ComparisonRow(path.name, NO_VALUE, None, result, None, NO_VALUE)
            )
            continue
        for template in templates:
            evaluator = evaluator_for(template)
            for run in range(1, runs + 1):
                # The trace id is logged; it names the position, never the file name.
                trace_id = f"compare cv-{index} {template.version} run {run}"
                outcome = await evaluator.evaluate(role, pdf.text, trace_id)
                rows.append(row_for(path.name, template, run, outcome, evaluator))
    return rows


def row_for(
    cv_name: str,
    template: PromptTemplate,
    run: int,
    outcome: AiEvaluation | AiFailure,
    evaluator: OpenAiEvaluator,
) -> ComparisonRow:
    if isinstance(outcome, AiFailure):
        return ComparisonRow(
            cv_name,
            template.version,
            run,
            outcome.reason,
            None,
            evaluator.prompt_version,
        )
    return ComparisonRow(
        cv_name, template.version, run, "valid", outcome.answer, outcome.prompt_version
    )


def answer_cells(answer: ValidatedAnswer | None) -> tuple[str, ...]:
    """Score, label, years, and the three list counts."""
    if answer is None:
        return (NO_VALUE,) * 6
    years = NO_VALUE if answer.estimated_years is None else str(answer.estimated_years)
    return (
        str(answer.score),
        fit_label(answer.score),
        years,
        str(len(answer.strengths)),
        str(len(answer.gaps)),
        str(len(answer.interview_focus)),
    )


def table_cells(row: ComparisonRow) -> tuple[str, ...]:
    run = NO_VALUE if row.run is None else str(row.run)
    return (
        row.cv_name,
        row.template_label,
        run,
        row.result,
        *answer_cells(row.answer),
        row.prompt_version,
    )


def spread_cells(rows: Sequence[ComparisonRow]) -> list[tuple[str, ...]]:
    """Max minus min score per CV and template, over the valid runs only."""
    scores: dict[tuple[str, str], list[int]] = {}
    for row in rows:
        if row.template_label == NO_VALUE:
            continue
        key = (row.cv_name, row.template_label)
        scores.setdefault(key, [])
        if row.answer is not None:
            scores[key].append(row.answer.score)
    return [
        (
            cv_name,
            label,
            str(len(valid)),
            str(max(valid) - min(valid)) if len(valid) > 1 else NO_VALUE,
        )
        for (cv_name, label), valid in scores.items()
    ]


def aligned(lines: Sequence[tuple[str, ...]]) -> list[str]:
    widths = [
        max(len(line[column]) for line in lines) for column in range(len(lines[0]))
    ]
    return [
        "  ".join(cell.ljust(width) for cell, width in zip(line, widths)).rstrip()
        for line in lines
    ]


def report_lines(rows: Sequence[ComparisonRow]) -> list[str]:
    table = aligned([TABLE_HEADER, *(table_cells(row) for row in rows)])
    spreads = aligned([SPREAD_HEADER, *spread_cells(rows)])
    return [*table, "", "Score spread (max - min of the valid runs):", *spreads]


def openai_evaluators() -> EvaluatorFactory:
    settings = get_settings()
    client = create_openai_client(settings.openai_api_key)

    def evaluator_for(template: PromptTemplate) -> OpenAiEvaluator:
        return OpenAiEvaluator(
            client=client,
            model=settings.ai_model,
            reasoning_effort=settings.ai_reasoning_effort,
            retry_delay_seconds=settings.ai_retry_delay_seconds,
            prompt_template=template,
        )

    return evaluator_for


def main(argv: Sequence[str] | None = None) -> int:
    parser = argument_parser()
    arguments = parser.parse_args(argv)
    try:
        templates = chosen_templates(arguments.templates)
    except UnknownPromptVersionError as error:
        parser.error(str(error))
    try:
        role = role_from_json(json.loads(arguments.role.read_text(encoding="utf-8")))
    except KeyError as missing:
        parser.error(f"the role file has no key {missing}")
    if not arguments.cv_dir.is_dir():
        parser.error(f"not a folder: {arguments.cv_dir}")
    cvs = cv_files(arguments.cv_dir)
    print("\n".join(plan_lines(len(cvs), templates, arguments.runs)))
    if not arguments.yes:
        print("Dry run: nothing was sent. Add --yes to call OpenAI.")
        return 0
    rows = asyncio.run(
        compare(role, cvs, templates, arguments.runs, openai_evaluators())
    )
    print()
    print("\n".join(report_lines(rows)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
