"""The per-address limit on application attempts, in memory (architecture.md section 9,
D-37).

Nothing about visitors is stored in the database or written to a log (NFR-11,
NFR-27). The counters reset when the process restarts; this is the accepted
trade-off of D-37.
"""

import time
from collections import OrderedDict, deque
from collections.abc import Callable
from functools import lru_cache

from fastapi import Request

from app.core.config import get_settings
from app.core.constants import APPLICATIONS_PER_IP_PER_HOUR

SECONDS_PER_HOUR = 3600
# Used when no address can be found at all; such requests share one counter.
UNKNOWN_ADDRESS = "unknown"


class RateLimiter:
    """At most `limit` attempts per address in any `window_seconds`, for at most
    `max_tracked` addresses at once."""

    def __init__(
        self,
        limit: int,
        window_seconds: float,
        max_tracked: int,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.limit = limit
        self.window_seconds = window_seconds
        self.max_tracked = max_tracked
        self.clock = clock
        # Least recently used address first, so the oldest entry is dropped first.
        self.attempts: OrderedDict[str, deque[float]] = OrderedDict()

    def allow(self, address: str) -> bool:
        """Count the attempt and say whether it may go on. No await inside, so two
        requests can never both take the last slot (section 9, "No race"). A refused
        attempt is not counted, so one address never holds more than `limit` times."""
        now = self.clock()
        times = self.attempts_of(address, now)
        while times and times[0] <= now - self.window_seconds:
            times.popleft()
        if len(times) >= self.limit:
            return False
        times.append(now)
        return True

    def attempts_of(self, address: str, now: float) -> deque[float]:
        if address in self.attempts:
            self.attempts.move_to_end(address)
            return self.attempts[address]
        if len(self.attempts) >= self.max_tracked:
            self.sweep(now)
        if len(self.attempts) >= self.max_tracked:
            self.attempts.popitem(last=False)
        times: deque[float] = deque()
        self.attempts[address] = times
        return times

    def sweep(self, now: float) -> None:
        """Drop the addresses with no attempt inside the window."""
        expired = [
            address
            for address, times in self.attempts.items()
            if not times or times[-1] <= now - self.window_seconds
        ]
        for address in expired:
            del self.attempts[address]


@lru_cache
def get_rate_limiter() -> RateLimiter:
    return RateLimiter(
        limit=APPLICATIONS_PER_IP_PER_HOUR,
        window_seconds=SECONDS_PER_HOUR,
        max_tracked=get_settings().max_tracked_ips,
    )


def client_address(request: Request, proxy_hops: int) -> str:
    """The visitor's address. Behind the host's proxy it is the X-Forwarded-For entry
    added by that proxy: `proxy_hops` places from the right. Entries further left were
    sent by the visitor and are never trusted (section 9; which entry Render uses is
    to verify at first deploy, checklist item 9)."""
    forwarded = request.headers.get("x-forwarded-for")
    if proxy_hops > 0 and forwarded:
        entries = [entry.strip() for entry in forwarded.split(",")]
        if len(entries) >= proxy_hops and entries[-proxy_hops]:
            return entries[-proxy_hops]
    return request.client.host if request.client else UNKNOWN_ADDRESS
