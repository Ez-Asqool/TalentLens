"""The Structured Outputs schema (D-35, architecture.md section 8).

Only what the AI decides; the fit label, version, model, prompt version, and time are
added by the system. Strict mode needs every field required and no extra fields. The
schema fixes shape and types only: lengths and ranges are checked by `validation.py`,
because strict mode supports only part of JSON Schema.
"""

from typing import Any

SCHEMA_NAME = "candidate_evaluation"

TEXT_LIST: dict[str, Any] = {"type": "array", "items": {"type": "string"}}

EVALUATION_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "score": {"type": "integer"},
        "summary": {"type": "string"},
        "strengths": TEXT_LIST,
        "gaps": TEXT_LIST,
        "interview_focus": TEXT_LIST,
        "estimated_years": {"type": ["integer", "null"]},
    },
    "required": [
        "score",
        "summary",
        "strengths",
        "gaps",
        "interview_focus",
        "estimated_years",
    ],
    "additionalProperties": False,
}

RESPONSE_FORMAT: dict[str, Any] = {
    "format": {
        "type": "json_schema",
        "name": SCHEMA_NAME,
        "schema": EVALUATION_SCHEMA,
        "strict": True,
    }
}
