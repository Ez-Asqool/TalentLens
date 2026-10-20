"""The in-memory limit per address (architecture.md section 9, S3-B1, D-37). No
database."""

from conftest import FakeClock
from starlette.requests import Request

from app.applications.rate_limit import RateLimiter, client_address
from app.core.constants import APPLICATIONS_PER_IP_PER_HOUR

WINDOW_SECONDS = 3600


def limiter(clock: FakeClock, max_tracked: int = 100) -> RateLimiter:
    return RateLimiter(
        limit=APPLICATIONS_PER_IP_PER_HOUR,
        window_seconds=WINDOW_SECONDS,
        max_tracked=max_tracked,
        clock=clock,
    )


def test_attempts_over_the_limit_are_refused_until_the_hour_passes(
    clock: FakeClock,
) -> None:
    rate_limiter = limiter(clock)

    allowed = [
        rate_limiter.allow("1.1.1.1") for _ in range(APPLICATIONS_PER_IP_PER_HOUR)
    ]
    assert all(allowed)
    assert not rate_limiter.allow("1.1.1.1")
    assert rate_limiter.allow("2.2.2.2")

    clock.advance(WINDOW_SECONDS - 1)
    assert not rate_limiter.allow("1.1.1.1")
    clock.advance(1)
    assert rate_limiter.allow("1.1.1.1")


def test_the_window_slides(clock: FakeClock) -> None:
    rate_limiter = limiter(clock)
    rate_limiter.allow("1.1.1.1")
    clock.advance(WINDOW_SECONDS / 2)
    for _ in range(APPLICATIONS_PER_IP_PER_HOUR - 1):
        rate_limiter.allow("1.1.1.1")

    clock.advance(WINDOW_SECONDS / 2)

    # Only the first attempt has left the hour.
    assert rate_limiter.allow("1.1.1.1")
    assert not rate_limiter.allow("1.1.1.1")


def test_memory_is_bounded_by_dropping_expired_then_oldest(clock: FakeClock) -> None:
    rate_limiter = limiter(clock, max_tracked=2)
    rate_limiter.allow("1.1.1.1")
    clock.advance(WINDOW_SECONDS)
    rate_limiter.allow("2.2.2.2")

    rate_limiter.allow("3.3.3.3")  # the expired address is swept
    assert list(rate_limiter.attempts) == ["2.2.2.2", "3.3.3.3"]

    rate_limiter.allow("4.4.4.4")  # still full: the least recent address is dropped
    assert list(rate_limiter.attempts) == ["3.3.3.3", "4.4.4.4"]


def request_with(forwarded: str | None, socket_host: str = "10.0.0.9") -> Request:
    headers = [] if forwarded is None else [(b"x-forwarded-for", forwarded.encode())]
    return Request({"type": "http", "headers": headers, "client": (socket_host, 1234)})


def test_address_is_the_entry_added_by_the_proxy() -> None:
    # The visitor can write anything at the left; only the proxy's entry counts.
    forwarded = "6.6.6.6, 203.0.113.7"

    assert client_address(request_with(forwarded), proxy_hops=1) == "203.0.113.7"
    assert client_address(request_with(forwarded), proxy_hops=2) == "6.6.6.6"


def test_address_falls_back_to_the_socket() -> None:
    assert client_address(request_with(None), proxy_hops=1) == "10.0.0.9"
    assert client_address(request_with("203.0.113.7"), proxy_hops=0) == "10.0.0.9"
    assert client_address(request_with("203.0.113.7"), proxy_hops=3) == "10.0.0.9"
