"""Plain values in and out of the AI layer (architecture.md section 8). The layer knows
nothing about roles or candidates: it takes a role brief and CV text, and returns a
validated result or a failure category."""

from dataclasses import dataclass
from typing import Literal

# Two of the three reason categories of S5-B8; "timed_out" belongs to the stuck check
# of section 3 (S5-B9), never to a single request.
AiFailureReason = Literal["ai_unavailable", "invalid_result"]


@dataclass(frozen=True)
class CustomCriterionBrief:
    name: str
    description: str


@dataclass(frozen=True)
class RoleBrief:
    """The role information sent to the AI: the title as context, and the description
    and criteria of one criteria version (Spec 5 Input)."""

    title: str
    description: str
    required_skills: tuple[str, ...]
    preferred_skills: tuple[str, ...]
    minimum_years: int | None
    custom_criteria: tuple[CustomCriterionBrief, ...]


@dataclass(frozen=True)
class ValidatedAnswer:
    """The AI's answer after every rule of S5-B5 passed; texts trimmed, never shortened."""

    score: int
    summary: str
    strengths: tuple[str, ...]
    gaps: tuple[str, ...]
    interview_focus: tuple[str, ...]
    estimated_years: int | None


@dataclass(frozen=True)
class AiEvaluation:
    answer: ValidatedAnswer
    text_truncated: bool
    # Stored with the evaluation for tracing; never shown to the recruiter (S5-B17).
    model: str
    prompt_version: str


@dataclass(frozen=True)
class AiFailure:
    """The reason of the last attempt (architecture.md section 8)."""

    reason: AiFailureReason
