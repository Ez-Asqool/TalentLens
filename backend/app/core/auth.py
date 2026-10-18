"""Verification of Supabase access tokens and the signed-in user (S1-B9, D-30, D-44).

Tokens are verified locally with the project's public signing keys (JWKS). Supabase
Auth is never called per request. Tokens are never logged.
"""

import asyncio
import logging
import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated, Any, NoReturn
from uuid import UUID

import httpx
import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import Settings, get_settings
from app.core.errors import NotAuthenticatedError, ServiceUnavailableError

logger = logging.getLogger(__name__)

# The project signs with ES256 (ECC P-256). No other algorithm is accepted, so a
# token signed with the legacy HS256 secret, or with "none", is always rejected.
SIGNING_ALGORITHM = "ES256"
# Supabase puts this audience in the access tokens of signed-in users.
AUTHENTICATED_AUDIENCE = "authenticated"
REQUIRED_CLAIMS = ["exp", "sub", "iss", "aud"]


class JwksFetchError(Exception):
    """The JWKS could not be fetched or read."""


KeyFetcher = Callable[[], Awaitable[list[dict[str, Any]]]]
Clock = Callable[[], float]


@dataclass(frozen=True)
class CurrentUser:
    user_id: UUID


def fetch_jwks(url: str, timeout_seconds: float) -> KeyFetcher:
    """Return a function that downloads the keys of the JWKS at `url`."""

    async def fetch() -> list[dict[str, Any]]:
        try:
            async with httpx.AsyncClient(timeout=timeout_seconds) as client:
                response = await client.get(url)
                response.raise_for_status()
                keys = response.json()["keys"]
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as error:
            raise JwksFetchError(type(error).__name__) from error
        if not isinstance(keys, list):
            raise JwksFetchError("keys is not a list")
        return keys

    return fetch


def usable_signing_keys(jwks_keys: list[dict[str, Any]]) -> dict[str, jwt.PyJWK]:
    """Map key id to key, keeping only well-formed ES256 keys that have a key id."""
    keys_by_id: dict[str, jwt.PyJWK] = {}
    for jwk in jwks_keys:
        if not isinstance(jwk, dict) or not isinstance(jwk.get("kid"), str):
            continue
        try:
            key = jwt.PyJWK.from_dict(jwk)
        except jwt.PyJWKError:
            continue
        if key.algorithm_name == SIGNING_ALGORITHM:
            keys_by_id[jwk["kid"]] = key
    return keys_by_id


class JwksCache:
    """The project's public signing keys, kept in memory (architecture.md section 4).

    - The keys are refreshed when they are older than `cache_ttl_seconds`, and once
      when a token names an unknown key id (key rotation).
    - Refreshes start at most once per `refresh_min_interval_seconds`, so a flood of
      tokens with made-up key ids cannot flood Supabase.
    - A failed refresh keeps the cached keys. Only when no key was ever cached is the
      request answered with 503, because the token cannot be judged at all.
    """

    def __init__(
        self,
        fetch_keys: KeyFetcher,
        cache_ttl_seconds: float,
        refresh_min_interval_seconds: float,
        clock: Clock = time.monotonic,
    ) -> None:
        self._fetch_keys = fetch_keys
        self._cache_ttl_seconds = cache_ttl_seconds
        self._refresh_min_interval_seconds = refresh_min_interval_seconds
        self._clock = clock
        self._keys: dict[str, jwt.PyJWK] = {}
        self._fetched_at: float | None = None
        self._last_attempt_at: float | None = None
        self._lock = asyncio.Lock()

    async def get_key(self, key_id: str) -> jwt.PyJWK | None:
        if self._is_stale() or key_id not in self._keys:
            await self._refresh_if_allowed()
        if not self._keys:
            raise ServiceUnavailableError()
        return self._keys.get(key_id)

    def _is_stale(self) -> bool:
        if self._fetched_at is None:
            return True
        return self._clock() - self._fetched_at >= self._cache_ttl_seconds

    def _refresh_allowed(self) -> bool:
        if self._last_attempt_at is None:
            return True
        return (
            self._clock() - self._last_attempt_at >= self._refresh_min_interval_seconds
        )

    async def _refresh_if_allowed(self) -> None:
        async with self._lock:
            # Checked inside the lock: requests that waited here reuse the refresh
            # that just finished instead of starting another one.
            if not self._refresh_allowed():
                return
            self._last_attempt_at = self._clock()
            try:
                jwks_keys = await self._fetch_keys()
            except JwksFetchError as error:
                logger.warning(
                    "JWKS refresh failed (%s); keeping %d cached key(s)",
                    error,
                    len(self._keys),
                )
                return
            fetched_keys = usable_signing_keys(jwks_keys)
            if not fetched_keys and self._keys:
                # Treated like a failed refresh: an empty or broken JWKS must not lock
                # every signed-in user out while the keys we have still verify.
                logger.warning(
                    "JWKS refresh returned no usable keys; keeping %d cached key(s)",
                    len(self._keys),
                )
                return
            self._keys = fetched_keys
            self._fetched_at = self._clock()


@lru_cache
def get_jwks_cache() -> JwksCache:
    settings = get_settings()
    return JwksCache(
        fetch_keys=fetch_jwks(settings.jwks_url, settings.jwks_fetch_timeout_seconds),
        cache_ttl_seconds=settings.jwks_cache_ttl_seconds,
        refresh_min_interval_seconds=settings.jwks_refresh_min_interval_seconds,
    )


def reject(reason: str) -> NoReturn:
    # The reason is for the log only; the client always gets the same 401 body.
    logger.info("Request rejected as not authenticated: %s", reason)
    raise NotAuthenticatedError()


async def verify_access_token(
    token: str, jwks_cache: JwksCache, issuer: str
) -> CurrentUser:
    try:
        header = jwt.get_unverified_header(token)
    except jwt.InvalidTokenError:
        reject("malformed token")
    if header.get("alg") != SIGNING_ALGORITHM:
        reject("algorithm not allowed")
    key_id = header.get("kid")
    if not isinstance(key_id, str):
        reject("missing key id")

    signing_key = await jwks_cache.get_key(key_id)
    if signing_key is None:
        reject("unknown key id")

    try:
        claims = jwt.decode(
            token,
            key=signing_key.key,
            algorithms=[SIGNING_ALGORITHM],
            audience=AUTHENTICATED_AUDIENCE,
            issuer=issuer,
            # iat is not checked: Supabase's clock can be seconds ahead of ours, which would
            # reject fresh tokens. exp still limits a token's life, with no leeway (D-44).
            options={"require": REQUIRED_CLAIMS, "verify_iat": False},
        )
    except jwt.ExpiredSignatureError:
        reject("expired token")
    except jwt.InvalidTokenError as error:
        reject(f"invalid token ({type(error).__name__})")

    try:
        user_id = UUID(claims["sub"])
    except (AttributeError, TypeError, ValueError):
        # UUID() raises AttributeError for a non-string subject such as a number.
        reject("subject is not a user id")
    return CurrentUser(user_id=user_id)


# auto_error is off so every failure, including a missing header, gives our 401 body.
bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    jwks_cache: Annotated[JwksCache, Depends(get_jwks_cache)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> CurrentUser:
    """The one authentication entry point for every recruiter-side route (S1-B5)."""
    if credentials is None:
        reject("missing bearer token")
    return await verify_access_token(
        credentials.credentials, jwks_cache, issuer=settings.supabase_auth_url
    )
