import os
import unittest
from unittest.mock import Mock, patch

from services.facebook_publisher import publish_to_facebook


class FacebookPublisherTests(unittest.TestCase):
    @patch.dict(os.environ, {}, clear=True)
    def test_missing_credentials_are_skipped(self):
        result = publish_to_facebook(
            headline="Headline",
            summary="Summary",
            article_url="https://example.com/article",
        )

        self.assertEqual(result["status"], "skipped")
        self.assertIn("not configured", result["reason"])

    @patch.dict(
        os.environ,
        {
            "FACEBOOK_PAGE_ID": "123",
            "FACEBOOK_PAGE_ACCESS_TOKEN": "test-token",
        },
    )
    @patch("services.facebook_publisher.urllib.request.urlopen")
    def test_successful_post_returns_external_id(self, urlopen):
        response = Mock()
        response.__enter__ = Mock(return_value=response)
        response.__exit__ = Mock(return_value=False)
        response.read.return_value = b'{"id":"123_456"}'
        urlopen.return_value = response

        result = publish_to_facebook(
            headline="Headline",
            summary="Summary",
            article_url="https://example.com/?article=1",
        )

        self.assertEqual(result["status"], "published")
        self.assertEqual(result["post_id"], "123_456")
        request = urlopen.call_args.args[0]
        self.assertIn("/123/feed", request.full_url)
        self.assertIn("test-token", request.data.decode())


if __name__ == "__main__":
    unittest.main()
