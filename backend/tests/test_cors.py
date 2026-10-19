"""CORS allows the frontend's own origin only (NFR-18)."""

import pytest
from httpx import AsyncClient

from app.core.config import get_settings

pytestmark = pytest.mark.anyio


def preflight_headers(origin: str) -> dict[str, str]:
    return {
        "Origin": origin,
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "Authorization",
    }


async def test_frontend_origin_is_allowed(client: AsyncClient) -> None:
    origin = get_settings().frontend_origin

    response = await client.options("/me", headers=preflight_headers(origin))

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin
    assert "access-control-allow-credentials" not in response.headers


async def test_other_origin_is_refused(client: AsyncClient) -> None:
    response = await client.options(
        "/me", headers=preflight_headers("https://evil.example")
    )

    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers


async def test_simple_request_from_other_origin_gets_no_cors_header(
    client: AsyncClient,
) -> None:
    response = await client.get("/health", headers={"Origin": "https://evil.example"})

    assert "access-control-allow-origin" not in response.headers


@pytest.mark.parametrize("method", ["POST", "PUT", "DELETE"])
async def test_frontend_may_send_json_with_the_role_methods(
    client: AsyncClient, method: str
) -> None:
    origin = get_settings().frontend_origin
    headers = {
        "Origin": origin,
        "Access-Control-Request-Method": method,
        "Access-Control-Request-Headers": "Authorization, Content-Type",
    }

    response = await client.options("/roles", headers=headers)

    assert response.status_code == 200
    assert method in response.headers["access-control-allow-methods"]
