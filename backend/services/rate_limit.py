import os
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request


def client_ip(request: Request) -> str:
    """The visitor's address, read from X-Forwarded-For only behind our own proxy."""
    peer = request.client.host if request.client else "unknown"
    if os.getenv("TRUST_PROXY", "false").strip().lower() in {"1", "true", "yes", "on"}:
        # The proxy appends the address it saw; earlier entries can be forged.
        forwarded = request.headers.get("x-forwarded-for", "").split(",")[-1].strip()
        return forwarded or peer
    return peer


class RateLimiter:
    """Sliding-window limit, kept in memory: the API runs as a single process."""

    def __init__(self, limit: int, window_seconds: int):
        self.limit = limit
        self.window = window_seconds
        self._hits: dict[str, deque] = defaultdict(deque)
        self._lock = threading.Lock()

    def hit(self, key: str) -> None:
        now = time.monotonic()
        with self._lock:
            if len(self._hits) > 10_000:
                self._hits = defaultdict(
                    deque, {k: v for k, v in self._hits.items() if v and v[-1] > now - self.window}
                )
            hits = self._hits[key]
            while hits and hits[0] <= now - self.window:
                hits.popleft()
            if len(hits) >= self.limit:
                retry = int(hits[0] + self.window - now) + 1
                raise HTTPException(
                    status_code=429,
                    detail="Too many attempts. Please wait and try again.",
                    headers={"Retry-After": str(retry)},
                )
            hits.append(now)

    def clear(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)


login_limiter = RateLimiter(limit=5, window_seconds=15 * 60)
contact_limiter = RateLimiter(limit=5, window_seconds=10 * 60)
