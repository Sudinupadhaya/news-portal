import unittest
from types import SimpleNamespace
from unittest.mock import patch

from fastapi import HTTPException

from services.rate_limit import RateLimiter, client_ip


class RateLimitTests(unittest.TestCase):
    def test_limit_is_per_visitor_and_expires(self):
        limiter = RateLimiter(limit=2, window_seconds=60)
        with patch("services.rate_limit.time.monotonic") as clock:
            clock.return_value = 100
            limiter.hit("a")
            limiter.hit("a")
            limiter.hit("b")
            with self.assertRaises(HTTPException) as raised:
                limiter.hit("a")
            self.assertEqual(raised.exception.status_code, 429)
            clock.return_value = 161
            limiter.hit("a")

    def test_forwarded_address_needs_a_trusted_proxy(self):
        request = SimpleNamespace(
            client=SimpleNamespace(host="10.0.0.1"),
            headers={"x-forwarded-for": "1.1.1.1, 2.2.2.2"},
        )
        with patch.dict("os.environ", {"TRUST_PROXY": "false"}):
            self.assertEqual(client_ip(request), "10.0.0.1")
        with patch.dict("os.environ", {"TRUST_PROXY": "true"}):
            self.assertEqual(client_ip(request), "2.2.2.2")


if __name__ == "__main__":
    unittest.main()
