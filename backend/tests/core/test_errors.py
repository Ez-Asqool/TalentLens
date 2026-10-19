import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.core.errors import (
    FieldError,
    NotFoundError,
    ValidationFailedError,
    register_error_handlers,
)

pytestmark = pytest.mark.anyio


async def test_unexpected_error_gives_a_generic_body_without_details() -> None:
    app = FastAPI()
    register_error_handlers(app)

    @app.get("/boom")
    async def boom() -> None:
        raise RuntimeError("internal detail: user 42, token abc")

    transport = ASGITransport(app=app, raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/boom")

    assert response.status_code == 500
    assert response.json() == {
        "error": {
            "code": "internal_error",
            "message": "Something went wrong. Please try again.",
        }
    }
    assert "internal detail" not in response.text


async def test_validation_error_lists_fields_and_rules_only() -> None:
    app = FastAPI()
    register_error_handlers(app)

    @app.get("/invalid")
    async def invalid() -> None:
        raise ValidationFailedError([FieldError("title", "english_only")])

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/invalid")

    assert response.status_code == 422
    assert response.json() == {
        "error": {
            "code": "validation_failed",
            "message": "Some fields are not valid.",
            "fields": [{"field": "title", "rule": "english_only"}],
        }
    }


async def test_errors_without_fields_keep_the_two_key_shape() -> None:
    app = FastAPI()
    register_error_handlers(app)

    @app.get("/missing")
    async def missing() -> None:
        raise NotFoundError()

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/missing")

    assert response.status_code == 404
    assert response.json() == {"error": {"code": "not_found", "message": "Not found."}}
