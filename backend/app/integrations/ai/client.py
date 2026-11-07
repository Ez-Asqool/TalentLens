"""The AI layer's one public function: `OpenAiEvaluator.evaluate` (architecture.md
section 8). Role brief and CV text in, a validated result or a failure category out.

One request per attempt, at most EVALUATION_MAX_ATTEMPTS attempts with
AI_RETRY_DELAY_SECONDS between them. The SDK's own retries are off, so the only retry
logic is here (S5-B6, D-35). The SDK's timeout limits each network step of a request
(connect, each write, each read), not the whole request, so every attempt also runs
under a total limit of AI_CALL_TIMEOUT_SECONDS; an evaluation then always ends before
the worker's claim lease expires (architecture.md section 3, code review CR-5). Each request
asks OpenAI not to store it (`store=False`; the default is to store) and has no tools
(S5-B4).

Logged per attempt: the trace id, the attempt, an outcome category, OpenAI's request
id, and the token counts (NFR-27, D-36). Never the CV text, the prompt, or the answer.
"""

import asyncio
import logging
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, date, datetime
from functools import lru_cache
from typing import Any

import httpx2
import openai
from openai import AsyncOpenAI
from openai.types.responses import Response, ResponseUsage

from app.core.config import get_settings
from app.core.constants import AI_CALL_TIMEOUT_SECONDS, EVALUATION_MAX_ATTEMPTS
from app.integrations.ai.prompt import (
    CURRENT_PROMPT,
    PromptInput,
    PromptTemplate,
    build_prompt,
)
from app.integrations.ai.results import (
    AiEvaluation,
    AiFailure,
    AiFailureReason,
    RoleBrief,
    ValidatedAnswer,
)
from app.integrations.ai.schema import RESPONSE_FORMAT
from app.integrations.ai.validation import InvalidAnswerError, validate_answer

logger = logging.getLogger(__name__)

# Billing and quota errors come as HTTP 429 too, but retrying does not restore access
# (OpenAI error codes guide); they are not retried (S5-E17).
QUOTA_ERROR_CODES = frozenset(
    {
        "insufficient_quota",
        "credit_balance_exhausted",
        "organization_spend_limit_exceeded",
        "project_spend_limit_exceeded",
        "organization_usage_limit_exceeded",
    }
)
# Logged as errors so the account owner notices (architecture.md section 8).
ALERT_CATEGORIES = frozenset({"quota_exhausted", "configuration_error"})
COMPLETED = "completed"
INCOMPLETE = "incomplete"
MESSAGE = "message"
REFUSAL = "refusal"
FIRST_SERVER_ERROR_STATUS = 500


@dataclass(frozen=True)
class AttemptOutcome:
    """A validated answer, or the reason and whether another attempt may help."""

    answer: ValidatedAnswer | None
    reason: AiFailureReason
    retry: bool
    category: str


def success(answer: ValidatedAnswer) -> AttemptOutcome:
    return AttemptOutcome(answer, "invalid_result", retry=False, category="valid")


def unavailable(category: str, retry: bool) -> AttemptOutcome:
    return AttemptOutcome(None, "ai_unavailable", retry=retry, category=category)


def invalid(category: str) -> AttemptOutcome:
    return AttemptOutcome(None, "invalid_result", retry=True, category=category)


def utc_today() -> date:
    return datetime.now(UTC).date()


class OpenAiEvaluator:
    def __init__(
        self,
        client: AsyncOpenAI,
        model: str,
        reasoning_effort: str,
        retry_delay_seconds: float,
        prompt_template: PromptTemplate = CURRENT_PROMPT,
        today: Callable[[], date] = utc_today,
        # Tests pass a fraction of a second; production keeps the constant.
        attempt_limit_seconds: float = AI_CALL_TIMEOUT_SECONDS,
    ) -> None:
        self.client = client
        self.model = model
        self.reasoning_effort = reasoning_effort
        self.retry_delay_seconds = retry_delay_seconds
        self.prompt_template = prompt_template
        self.today = today
        self.attempt_limit_seconds = attempt_limit_seconds

    @property
    def prompt_version(self) -> str:
        # The effort is a setting and is not stored on its own (section 8, Rules).
        return f"{self.prompt_template.version}/{self.reasoning_effort}"

    async def evaluate(
        self, role: RoleBrief, cv_text: str, trace_id: str
    ) -> AiEvaluation | AiFailure:
        """When attempts differ, the reason of the last one is the one returned."""
        prompt = build_prompt(role, cv_text, self.prompt_template, self.today())
        outcome = unavailable("not_attempted", retry=False)
        for attempt in range(1, EVALUATION_MAX_ATTEMPTS + 1):
            if attempt > 1:
                await asyncio.sleep(self.retry_delay_seconds)
            outcome = await self.attempt(prompt, trace_id, attempt)
            if outcome.answer is not None:
                return AiEvaluation(
                    answer=outcome.answer,
                    text_truncated=prompt.text_truncated,
                    model=self.model,
                    prompt_version=self.prompt_version,
                )
            if not outcome.retry:
                break
        return AiFailure(outcome.reason)

    async def attempt(
        self, prompt: PromptInput, trace_id: str, attempt: int
    ) -> AttemptOutcome:
        try:
            async with asyncio.timeout(self.attempt_limit_seconds):
                response = await self.client.responses.create(
                    model=self.model,
                    instructions=prompt.instructions,
                    input=prompt.data,
                    reasoning={"effort": self.reasoning_effort},
                    text=RESPONSE_FORMAT,
                    store=False,
                )
        except TimeoutError:
            # The total limit of the attempt passed: the same outcome as the SDK's own
            # timeout, retried, "AI service unavailable" if it was the last (section 8).
            outcome = unavailable("timeout", retry=True)
            log_attempt(trace_id, attempt, outcome, None, None)
            return outcome
        except openai.APIError as error:
            outcome = outcome_for_error(error)
            log_attempt(trace_id, attempt, outcome, request_id_of_error(error), None)
            return outcome
        outcome = outcome_for_response(response)
        request_id = getattr(response, "_request_id", None)
        log_attempt(trace_id, attempt, outcome, request_id, response.usage)
        return outcome


def outcome_for_error(error: openai.APIError) -> AttemptOutcome:
    """The table "Attempts and errors" of architecture.md section 8. "Timed out" is
    never used here: it belongs to the stuck check (S5-B9)."""
    if isinstance(error, openai.APITimeoutError):
        return unavailable("timeout", retry=True)
    if isinstance(error, openai.APIConnectionError):
        return unavailable("connection_error", retry=True)
    if isinstance(error, openai.RateLimitError):
        if error.code in QUOTA_ERROR_CODES or error.type in QUOTA_ERROR_CODES:
            return unavailable("quota_exhausted", retry=False)
        return unavailable("rate_limited", retry=True)
    if (
        isinstance(error, openai.APIStatusError)
        and error.status_code >= FIRST_SERVER_ERROR_STATUS
    ):
        return unavailable("server_error", retry=True)
    # Authentication or a rejected request: our own configuration or schema problem.
    return unavailable("configuration_error", retry=False)


def outcome_for_response(response: Response) -> AttemptOutcome:
    if response.status == INCOMPLETE:
        return invalid("incomplete")
    if response.status != COMPLETED:
        return unavailable(f"status_{response.status}", retry=True)
    if has_refusal(response):
        return invalid("refusal")
    try:
        return success(validate_answer(response.output_text))
    except InvalidAnswerError as error:
        return invalid(f"invalid_{error.category}")


def has_refusal(response: Response) -> bool:
    return any(
        content.type == REFUSAL
        for item in response.output
        if item.type == MESSAGE
        for content in item.content
    )


def request_id_of_error(error: openai.APIError) -> str | None:
    return error.request_id if isinstance(error, openai.APIStatusError) else None


def log_attempt(
    trace_id: str,
    attempt: int,
    outcome: AttemptOutcome,
    request_id: str | None,
    usage: ResponseUsage | None,
) -> None:
    tokens = token_counts(usage)
    level = logging.ERROR if outcome.category in ALERT_CATEGORIES else logging.INFO
    logger.log(
        level,
        "ai: %s attempt %d %s request_id=%s "
        "input_tokens=%s output_tokens=%s reasoning_tokens=%s",
        trace_id,
        attempt,
        outcome.category,
        request_id,
        tokens["input"],
        tokens["output"],
        tokens["reasoning"],
    )


def token_counts(usage: ResponseUsage | None) -> dict[str, Any]:
    if usage is None:
        return {"input": None, "output": None, "reasoning": None}
    return {
        "input": usage.input_tokens,
        "output": usage.output_tokens,
        "reasoning": usage.output_tokens_details.reasoning_tokens,
    }


def create_openai_client(
    api_key: str, http_client: httpx2.AsyncClient | None = None
) -> AsyncOpenAI:
    """`http_client` lets tests replace the network with scripted answers."""
    # At debug level the SDK logs request bodies, which hold the CV text (NFR-15).
    logging.getLogger("openai").setLevel(logging.WARNING)
    return AsyncOpenAI(
        api_key=api_key,
        max_retries=0,
        timeout=AI_CALL_TIMEOUT_SECONDS,
        http_client=http_client,
    )


@lru_cache
def get_evaluator() -> OpenAiEvaluator:
    settings = get_settings()
    return OpenAiEvaluator(
        client=create_openai_client(settings.openai_api_key),
        model=settings.ai_model,
        reasoning_effort=settings.ai_reasoning_effort,
        retry_delay_seconds=settings.ai_retry_delay_seconds,
    )
