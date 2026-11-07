"""Scripted answers of the OpenAI Responses API, served to the real SDK through a mock
transport. No test needs the network, and the SDK's own error types are what the AI
layer maps (architecture.md section 8)."""

import asyncio
import inspect
import json
from collections.abc import Awaitable, Callable
from datetime import date
from typing import Any

import httpx2

from app.core.constants import AI_CALL_TIMEOUT_SECONDS
from app.integrations.ai.client import OpenAiEvaluator, create_openai_client
from app.integrations.ai.prompt import CURRENT_PROMPT, PromptTemplate
from app.integrations.ai.results import CustomCriterionBrief, RoleBrief

Step = Callable[[httpx2.Request], httpx2.Response | Awaitable[httpx2.Response]]
TEST_MODEL = "test-model"
TEST_EFFORT = "low"
TEST_TODAY = date(2026, 10, 27)
REQUEST_ID = "req_test_123"

ROLE = RoleBrief(
    title="Senior Backend Engineer",
    description="Build and run the services behind our hiring product.",
    required_skills=("Python", "PostgreSQL"),
    preferred_skills=("FastAPI",),
    minimum_years=5,
    custom_criteria=(
        CustomCriterionBrief("Ownership", "Has owned a production system."),
    ),
)


def valid_answer(**overrides: Any) -> dict[str, Any]:
    answer: dict[str, Any] = {
        "score": 82,
        "summary": "Strong Python and PostgreSQL background with production ownership.",
        "strengths": ["Eight years of Python.", "Owned a payment service."],
        "gaps": ["No FastAPI mentioned."],
        "interview_focus": ["Ask about scaling the billing system."],
        "estimated_years": 8,
    }
    answer.update(overrides)
    return answer


def response_body(
    output: list[dict[str, Any]], status: str = "completed"
) -> dict[str, Any]:
    return {
        "id": "resp_test",
        "object": "response",
        "created_at": 0,
        "status": status,
        "model": TEST_MODEL,
        "output": output,
        "incomplete_details": (
            {"reason": "max_output_tokens"} if status == "incomplete" else None
        ),
        "error": None,
        "tools": [],
        "parallel_tool_calls": False,
        "tool_choice": "none",
        "usage": {
            "input_tokens": 1200,
            "input_tokens_details": {"cached_tokens": 0},
            "output_tokens": 300,
            "output_tokens_details": {"reasoning_tokens": 100},
            "total_tokens": 1500,
        },
    }


def message(content: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": "msg_test",
        "type": "message",
        "role": "assistant",
        "status": "completed",
        "content": [content],
    }


def answer(value: dict[str, Any] | str) -> Step:
    """A completed answer; a dict is sent as JSON, a string as it is."""
    text = value if isinstance(value, str) else json.dumps(value)
    body = response_body([message({"type": "output_text", "text": text})])
    return lambda request: json_response(200, body)


def refusal() -> Step:
    body = response_body([message({"type": "refusal", "refusal": "I can't help."})])
    return lambda request: json_response(200, body)


def incomplete() -> Step:
    body = response_body(
        [message({"type": "output_text", "text": '{"score": 8'})], "incomplete"
    )
    return lambda request: json_response(200, body)


def status_error(status_code: int, error_type: str, code: str | None = None) -> Step:
    body = {"error": {"message": "Provider text.", "type": error_type, "code": code}}
    return lambda request: json_response(status_code, body)


def timeout() -> Step:
    def raise_timeout(request: httpx2.Request) -> httpx2.Response:
        raise httpx2.ReadTimeout("timed out", request=request)

    return raise_timeout


def never_answers() -> Step:
    """A server that accepts the request and sends nothing back. The mock transport has
    no network timeouts, so only the attempt's own total limit can end it (CR-5)."""

    async def wait_forever(request: httpx2.Request) -> httpx2.Response:
        await asyncio.Event().wait()
        raise AssertionError("unreachable: the event is never set")

    return wait_forever


def json_response(status_code: int, body: dict[str, Any]) -> httpx2.Response:
    return httpx2.Response(status_code, json=body, headers={"x-request-id": REQUEST_ID})


class ScriptedOpenAi:
    """Answers each request with the next step and records the request bodies."""

    def __init__(self, *steps: Step) -> None:
        self.steps = list(steps)
        self.requests: list[dict[str, Any]] = []

    async def handle(self, request: httpx2.Request) -> httpx2.Response:
        self.requests.append(json.loads(request.content))
        response = self.steps.pop(0)(request)
        return await response if inspect.isawaitable(response) else response

    def evaluator(
        self,
        prompt_template: PromptTemplate = CURRENT_PROMPT,
        attempt_limit_seconds: float = AI_CALL_TIMEOUT_SECONDS,
    ) -> OpenAiEvaluator:
        http_client = httpx2.AsyncClient(transport=httpx2.MockTransport(self.handle))
        return OpenAiEvaluator(
            client=create_openai_client("test-openai-key", http_client),
            model=TEST_MODEL,
            reasoning_effort=TEST_EFFORT,
            retry_delay_seconds=0,
            prompt_template=prompt_template,
            today=lambda: TEST_TODAY,
            attempt_limit_seconds=attempt_limit_seconds,
        )
