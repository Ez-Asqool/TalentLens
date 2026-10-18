"""Token verification on a recruiter-side endpoint (S1-B9, S1-AC9, S1-AC14, S1-AC15, S1-E9).

GET /me stands for every recruiter-side route: they all use the same dependency.
"""

import base64
import json
import logging
import time

import jwt
import pytest
from conftest import (
    FakeClock,
    FakeKeySource,
    SigningKey,
    TokenFactory,
    make_signing_key,
)
from httpx import AsyncClient

from app.core import auth as auth_module
from app.core.config import get_settings

pytestmark = pytest.mark.anyio

NOT_AUTHENTICATED_BODY = {
    "error": {"code": "not_authenticated", "message": "Not authenticated."}
}


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def assert_not_authenticated(
    response_status: int, body: object, headers: dict[str, str]
) -> None:
    assert response_status == 401
    assert body == NOT_AUTHENTICATED_BODY
    assert headers.get("www-authenticate") == "Bearer"


def replace_payload(token: str, **changes: object) -> str:
    """Change claims without re-signing, as an attacker would."""
    header, payload, signature = token.split(".")
    claims = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
    claims.update(changes)
    new_payload = (
        base64.urlsafe_b64encode(json.dumps(claims).encode()).rstrip(b"=").decode()
    )
    return f"{header}.{new_payload}.{signature}"


# --- Valid token (S1-AC15) ---


async def test_valid_token_resolves_the_user(
    client: AsyncClient, make_token: TokenFactory, user_id: str
) -> None:
    response = await client.get("/me", headers=bearer(make_token()))

    assert response.status_code == 200
    assert response.json() == {"user_id": user_id}


async def test_two_users_resolve_to_their_own_ids(
    client: AsyncClient, make_token: TokenFactory
) -> None:
    user_a = "11111111-1111-4111-8111-111111111111"
    user_b = "22222222-2222-4222-8222-222222222222"

    response_a = await client.get("/me", headers=bearer(make_token(sub=user_a)))
    response_b = await client.get("/me", headers=bearer(make_token(sub=user_b)))

    assert response_a.json() == {"user_id": user_a}
    assert response_b.json() == {"user_id": user_b}


async def test_bearer_scheme_is_case_insensitive(
    client: AsyncClient, make_token: TokenFactory
) -> None:
    response = await client.get(
        "/me", headers={"Authorization": f"bearer {make_token()}"}
    )

    assert response.status_code == 200


# --- Rejected tokens (S1-AC9, S1-AC14, S1-E9) ---


async def test_missing_header_is_rejected(client: AsyncClient) -> None:
    response = await client.get("/me")

    assert_not_authenticated(response.status_code, response.json(), response.headers)


async def test_other_scheme_is_rejected(
    client: AsyncClient, make_token: TokenFactory
) -> None:
    response = await client.get(
        "/me", headers={"Authorization": f"Basic {make_token()}"}
    )

    assert_not_authenticated(response.status_code, response.json(), response.headers)


@pytest.mark.parametrize(
    "token", ["not-a-token", "a.b.c", "eyJhbGciOiJFUzI1NiJ9..", ""]
)
async def test_malformed_token_is_rejected(client: AsyncClient, token: str) -> None:
    response = await client.get("/me", headers=bearer(token))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


async def test_expired_token_is_rejected(
    client: AsyncClient, make_token: TokenFactory
) -> None:
    expired = make_token(exp=int(time.time()) - 1)

    response = await client.get("/me", headers=bearer(expired))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


async def test_token_issued_in_the_future_is_accepted(
    client: AsyncClient, make_token: TokenFactory, user_id: str
) -> None:
    # Supabase's clock can be seconds ahead of ours, so a fresh token's iat can lie in
    # our future; iat is not checked, exp still is (D-44).
    future = make_token(iat=int(time.time()) + 60)

    response = await client.get("/me", headers=bearer(future))

    assert response.status_code == 200
    assert response.json() == {"user_id": user_id}


async def test_tampered_payload_is_rejected(
    client: AsyncClient, make_token: TokenFactory
) -> None:
    tampered = replace_payload(make_token(), sub="33333333-3333-4333-8333-333333333333")

    response = await client.get("/me", headers=bearer(tampered))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


async def test_tampered_signature_is_rejected(
    client: AsyncClient, make_token: TokenFactory
) -> None:
    header, payload, signature = make_token().split(".")
    flipped = ("A" if signature[0] != "A" else "B") + signature[1:]

    response = await client.get("/me", headers=bearer(f"{header}.{payload}.{flipped}"))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


async def test_token_signed_by_another_key_with_known_key_id_is_rejected(
    client: AsyncClient, make_token: TokenFactory, signing_key: SigningKey
) -> None:
    impostor = make_signing_key(signing_key.key_id)

    response = await client.get("/me", headers=bearer(make_token(key=impostor)))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


async def test_wrong_audience_is_rejected(
    client: AsyncClient, make_token: TokenFactory
) -> None:
    response = await client.get("/me", headers=bearer(make_token(aud="anon")))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


@pytest.mark.parametrize(
    "issuer",
    [
        "https://other-project.supabase.co/auth/v1",
        "supabase",
        "https://test-project.supabase.co",
    ],
)
async def test_wrong_issuer_is_rejected(
    client: AsyncClient, make_token: TokenFactory, issuer: str
) -> None:
    response = await client.get("/me", headers=bearer(make_token(iss=issuer)))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


@pytest.mark.parametrize("claim", ["exp", "sub", "iss", "aud"])
async def test_token_missing_a_required_claim_is_rejected(
    client: AsyncClient, make_token: TokenFactory, claim: str
) -> None:
    response = await client.get("/me", headers=bearer(make_token(**{claim: None})))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


@pytest.mark.parametrize("subject", [123, ["11111111-1111-4111-8111-111111111111"], {}])
async def test_subject_that_is_not_a_string_is_rejected(
    client: AsyncClient, make_token: TokenFactory, subject: object
) -> None:
    response = await client.get("/me", headers=bearer(make_token(sub=subject)))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


async def test_non_string_subject_past_pyjwt_is_still_rejected(
    client: AsyncClient, make_token: TokenFactory, monkeypatch: pytest.MonkeyPatch
) -> None:
    # PyJWT already rejects a non-string `sub`; this covers our own check behind it,
    # where UUID(123) raises AttributeError.
    monkeypatch.setattr(auth_module.jwt, "decode", lambda *args, **kwargs: {"sub": 123})

    response = await client.get("/me", headers=bearer(make_token()))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


async def test_subject_that_is_not_a_user_id_is_rejected(
    client: AsyncClient, make_token: TokenFactory
) -> None:
    response = await client.get("/me", headers=bearer(make_token(sub="not-a-uuid")))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


async def test_hs256_token_is_rejected(
    client: AsyncClient, signing_key: SigningKey
) -> None:
    # A token signed with a shared secret, such as the legacy HS256 key (D-44).
    token = jwt.encode(
        {"sub": "11111111-1111-4111-8111-111111111111", "aud": "authenticated"},
        "a-shared-secret-of-at-least-thirty-two-bytes",
        algorithm="HS256",
        headers={"kid": signing_key.key_id},
    )

    response = await client.get("/me", headers=bearer(token))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


async def test_unsigned_token_is_rejected(
    client: AsyncClient, make_token: TokenFactory
) -> None:
    _, payload, _ = make_token().split(".")
    none_header = (
        base64.urlsafe_b64encode(
            json.dumps({"alg": "none", "kid": "test-key-1"}).encode()
        )
        .rstrip(b"=")
        .decode()
    )

    response = await client.get("/me", headers=bearer(f"{none_header}.{payload}."))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


async def test_token_without_key_id_is_rejected(
    client: AsyncClient, make_token: TokenFactory, signing_key: SigningKey
) -> None:
    token = jwt.encode(
        {"sub": "11111111-1111-4111-8111-111111111111"},
        signing_key.private_key,
        algorithm="ES256",
    )

    response = await client.get("/me", headers=bearer(token))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


# --- Key cache and rotation (architecture.md section 4, D-44) ---


async def test_keys_are_fetched_once_and_cached(
    client: AsyncClient, make_token: TokenFactory, key_source: FakeKeySource
) -> None:
    for _ in range(3):
        response = await client.get("/me", headers=bearer(make_token()))
        assert response.status_code == 200

    assert key_source.calls == 1


async def test_unknown_key_id_refetches_once_then_is_rejected(
    client: AsyncClient,
    make_token: TokenFactory,
    key_source: FakeKeySource,
    clock: FakeClock,
) -> None:
    await client.get("/me", headers=bearer(make_token()))
    clock.advance(get_settings().jwks_refresh_min_interval_seconds)
    unknown = make_signing_key("unknown-key")

    response = await client.get("/me", headers=bearer(make_token(key=unknown)))

    assert_not_authenticated(response.status_code, response.json(), response.headers)
    assert key_source.calls == 2


async def test_unknown_key_id_right_after_a_fetch_is_rejected_without_refetch(
    client: AsyncClient, make_token: TokenFactory, key_source: FakeKeySource
) -> None:
    # The interval counts from the last fetch, the first one included.
    await client.get("/me", headers=bearer(make_token()))
    unknown = make_signing_key("unknown-key")

    response = await client.get("/me", headers=bearer(make_token(key=unknown)))

    assert_not_authenticated(response.status_code, response.json(), response.headers)
    assert key_source.calls == 1


async def test_unknown_key_ids_do_not_refetch_within_the_interval(
    client: AsyncClient,
    make_token: TokenFactory,
    key_source: FakeKeySource,
    clock: FakeClock,
) -> None:
    await client.get("/me", headers=bearer(make_token()))
    clock.advance(get_settings().jwks_refresh_min_interval_seconds)
    for index in range(5):
        unknown = make_signing_key(f"made-up-{index}")
        response = await client.get("/me", headers=bearer(make_token(key=unknown)))
        assert response.status_code == 401

    # One initial fetch plus one refetch: the rest fall inside the interval.
    assert key_source.calls == 2


async def test_rotated_key_is_accepted_after_refetch(
    client: AsyncClient,
    make_token: TokenFactory,
    key_source: FakeKeySource,
    clock: FakeClock,
) -> None:
    await client.get("/me", headers=bearer(make_token()))
    clock.advance(get_settings().jwks_refresh_min_interval_seconds)
    rotated = make_signing_key("test-key-2")
    key_source.keys.append(rotated.public_jwk)

    response = await client.get("/me", headers=bearer(make_token(key=rotated)))

    assert response.status_code == 200
    assert key_source.calls == 2


async def test_keys_are_refetched_after_the_cache_lifetime(
    client: AsyncClient,
    make_token: TokenFactory,
    key_source: FakeKeySource,
    clock: FakeClock,
) -> None:
    await client.get("/me", headers=bearer(make_token()))
    clock.advance(get_settings().jwks_cache_ttl_seconds)

    response = await client.get("/me", headers=bearer(make_token()))

    assert response.status_code == 200
    assert key_source.calls == 2


async def test_removed_key_is_rejected_after_the_cache_lifetime(
    client: AsyncClient,
    make_token: TokenFactory,
    key_source: FakeKeySource,
    clock: FakeClock,
    signing_key: SigningKey,
) -> None:
    await client.get("/me", headers=bearer(make_token()))
    replacement = make_signing_key("test-key-2")
    key_source.keys = [replacement.public_jwk]
    clock.advance(get_settings().jwks_cache_ttl_seconds)

    response = await client.get("/me", headers=bearer(make_token(key=signing_key)))

    assert_not_authenticated(response.status_code, response.json(), response.headers)


async def test_failed_refresh_keeps_the_cached_keys(
    client: AsyncClient,
    make_token: TokenFactory,
    key_source: FakeKeySource,
    clock: FakeClock,
    caplog: pytest.LogCaptureFixture,
) -> None:
    await client.get("/me", headers=bearer(make_token()))
    key_source.fails = True
    clock.advance(get_settings().jwks_cache_ttl_seconds)

    with caplog.at_level(logging.WARNING, logger="app.core.auth"):
        response = await client.get("/me", headers=bearer(make_token()))

    assert response.status_code == 200
    assert any(
        "JWKS refresh failed" in record.getMessage() for record in caplog.records
    )


async def test_failed_refresh_is_retried_in_the_next_window(
    client: AsyncClient,
    make_token: TokenFactory,
    key_source: FakeKeySource,
    clock: FakeClock,
) -> None:
    await client.get("/me", headers=bearer(make_token()))
    key_source.fails = True
    clock.advance(get_settings().jwks_cache_ttl_seconds)
    await client.get("/me", headers=bearer(make_token()))
    await client.get("/me", headers=bearer(make_token()))
    assert key_source.calls == 2

    key_source.fails = False
    clock.advance(get_settings().jwks_refresh_min_interval_seconds)
    response = await client.get("/me", headers=bearer(make_token()))

    assert response.status_code == 200
    assert key_source.calls == 3


@pytest.mark.parametrize(
    "unusable_keys",
    [[], [{"kty": "oct", "kid": "legacy", "k": "c2VjcmV0"}], [{"kty": "EC"}]],
)
async def test_refresh_without_usable_keys_keeps_the_cached_keys(
    client: AsyncClient,
    make_token: TokenFactory,
    key_source: FakeKeySource,
    clock: FakeClock,
    caplog: pytest.LogCaptureFixture,
    unusable_keys: list[dict[str, str]],
) -> None:
    await client.get("/me", headers=bearer(make_token()))
    key_source.keys = unusable_keys
    clock.advance(get_settings().jwks_cache_ttl_seconds)

    with caplog.at_level(logging.WARNING, logger="app.core.auth"):
        response = await client.get("/me", headers=bearer(make_token()))

    assert response.status_code == 200
    assert key_source.calls == 2
    assert any("no usable keys" in record.getMessage() for record in caplog.records)


async def test_no_cached_keys_and_failed_fetch_returns_503(
    client: AsyncClient, make_token: TokenFactory, key_source: FakeKeySource
) -> None:
    key_source.fails = True

    response = await client.get("/me", headers=bearer(make_token()))

    assert response.status_code == 503
    assert response.json() == {
        "error": {
            "code": "service_unavailable",
            "message": "The service is temporarily unavailable. Please try again later.",
        }
    }


async def test_jwks_without_usable_keys_returns_503(
    client: AsyncClient, make_token: TokenFactory, key_source: FakeKeySource
) -> None:
    # For example, a project that went back to the legacy secret: the JWKS is empty.
    key_source.keys = [{"kty": "oct", "kid": "legacy", "k": "c2VjcmV0"}, {"kty": "EC"}]

    response = await client.get("/me", headers=bearer(make_token()))

    assert response.status_code == 503


# --- Public route and secrets (S1-B5, S1-AC12, NFR-15) ---


async def test_health_needs_no_token(client: AsyncClient) -> None:
    response = await client.get("/health", headers=bearer("garbage"))

    assert response.status_code == 200


async def test_token_never_appears_in_responses_or_logs(
    client: AsyncClient,
    make_token: TokenFactory,
    caplog: pytest.LogCaptureFixture,
) -> None:
    tokens = [
        make_token(),
        make_token(exp=int(time.time()) - 1),
        make_token(aud="anon"),
        make_token(key=make_signing_key("unknown-key")),
        replace_payload(make_token(), sub="33333333-3333-4333-8333-333333333333"),
    ]

    with caplog.at_level(logging.DEBUG):
        responses = [await client.get("/me", headers=bearer(token)) for token in tokens]

    log_text = "\n".join(record.getMessage() for record in caplog.records)
    for token, response in zip(tokens, responses, strict=True):
        signature = token.rsplit(".", 1)[1]
        assert token not in response.text
        assert signature not in response.text
        assert signature not in log_text
        assert signature not in str(dict(response.headers))


async def test_no_endpoint_accepts_a_password(client: AsyncClient) -> None:
    # Passwords go to Supabase Auth only (S1-B1); the API schema has no such field.
    response = await client.get("/openapi.json")

    assert "password" not in response.text.lower()
