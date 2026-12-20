import unittest
from unittest.mock import MagicMock, patch

from fastapi import HTTPException
from openai import RateLimitError

from services.fact_check import fact_check, unsupported_numbers
from services.news_ingestion import _entry_image, run_ingestion


class FakeCursor:
    def __init__(self):
        self.executions = []
        self.known_url = False
        self.lock_free = True
        self.recent = []
        self.trusted = True
        self.first_source = 2

    def execute(self, query, params=None):
        self.executions.append((query, params))

    def fetchall(self):
        query = self.executions[-1][0]
        if "FROM sources" in query:
            return [(1, "Example", "https://example.com", "https://example.com/rss.xml", "ne", 9, True, self.trusted)]
        if "FROM categories" in query:
            return [("sports", 4), ("national", 9)]
        return self.recent

    def fetchone(self):
        query = self.executions[-1][0]
        if "pg_try_advisory_lock" in query:
            return (self.lock_free,)
        if "SELECT 1 FROM articles" in query:
            return (1,) if self.known_url else None
        if "SELECT a.source_id" in query:
            return (self.first_source, "Existing headline", "Summary", "Content")
        return (1,)

    def close(self):
        pass


class FakeConnection:
    def __init__(self):
        self.cursor_instance = FakeCursor()
        self.commits = 0
        self.rollbacks = 0

    def cursor(self):
        return self.cursor_instance

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1

    def close(self):
        pass


class NewsIngestionTests(unittest.TestCase):
    @patch.dict("os.environ", {"OPENAI_API_KEY": "test-key"})
    @patch("services.news_ingestion._make_draft")
    @patch("services.news_ingestion._content_safety_check")
    @patch("services.news_ingestion.fact_check")
    @patch("services.news_ingestion.feedparser.parse")
    @patch("services.news_ingestion.get_db_connection")
    def test_auto_publish_creates_published_article(
        self,
        get_db_connection,
        parse_feed,
        fact_check,
        safety_check,
        make_draft,
    ):
        connection = FakeConnection()
        get_db_connection.return_value = connection
        parse_feed.return_value.entries = [
            {
                "link": "https://example.com/story",
                "title": "Original headline",
                "summary": "Original summary",
            }
        ]
        make_draft.return_value = {
            "headline": "New headline",
            "summary": "New summary",
            "content": "Original paraphrase",
        }
        fact_check.return_value = {
            "passes": True,
            "confidence": 0.95,
            "high_risk": False,
            "issues": [],
        }
        safety_check.return_value = {"passes": True, "issues": []}

        result = run_ingestion(auto_publish=True)

        self.assertEqual(result["created"], 1)
        article_insert = next(
            execution
            for execution in connection.cursor_instance.executions
            if "INSERT INTO articles" in execution[0]
        )
        translation_insert = next(
            execution
            for execution in connection.cursor_instance.executions
            if "INSERT INTO article_translations" in execution[0]
        )
        self.assertEqual(article_insert[1][4], "published")
        self.assertTrue(article_insert[1][5])
        self.assertEqual(article_insert[1][6], "passed")
        self.assertEqual(article_insert[1][9], "passed")
        self.assertTrue(translation_insert[1][5])
        self.assertGreaterEqual(connection.commits, 2)

    @patch.dict("os.environ", {"OPENAI_API_KEY": "test-key"})
    @patch("services.news_ingestion.get_db_connection")
    def test_duplicate_article_is_skipped(self, get_db_connection):
        connection = FakeConnection()
        connection.cursor_instance.known_url = True
        get_db_connection.return_value = connection

        with patch("services.news_ingestion.feedparser.parse") as parse_feed:
            parse_feed.return_value.entries = [
                {
                    "link": "https://example.com/story",
                    "title": "Original headline",
                    "summary": "Original summary",
                }
            ]
            result = run_ingestion(auto_publish=True)

        self.assertEqual(result["created"], 0)
        self.assertEqual(result["skipped"], 1)

    @patch.dict("os.environ", {"OPENAI_API_KEY": "test-key"})
    @patch("services.news_ingestion._make_draft")
    @patch("services.news_ingestion._content_safety_check")
    @patch("services.news_ingestion.fact_check")
    @patch("services.news_ingestion.feedparser.parse")
    @patch("services.news_ingestion.get_db_connection")
    def test_failed_fact_check_is_not_published(
        self,
        get_db_connection,
        parse_feed,
        fact_check,
        safety_check,
        make_draft,
    ):
        connection = FakeConnection()
        get_db_connection.return_value = connection
        parse_feed.return_value.entries = [
            {
                "link": "https://example.com/story",
                "title": "Original headline",
                "summary": "Original summary",
            }
        ]
        make_draft.return_value = {
            "headline": "Unsupported headline",
            "summary": "Unsupported summary",
            "content": "Unsupported content",
        }
        fact_check.return_value = {
            "passes": False,
            "confidence": 0.20,
            "high_risk": False,
            "issues": ["Unsupported claim"],
        }
        safety_check.return_value = {"passes": True, "issues": []}

        result = run_ingestion(auto_publish=True)

        article_insert = next(
            execution
            for execution in connection.cursor_instance.executions
            if "INSERT INTO articles" in execution[0]
        )
        translation_insert = next(
            execution
            for execution in connection.cursor_instance.executions
            if "INSERT INTO article_translations" in execution[0]
        )
        self.assertEqual(result["created"], 0)
        self.assertEqual(result["skipped"], 1)
        self.assertEqual(article_insert[1][4], "fact_check_failed")
        self.assertFalse(article_insert[1][5])
        self.assertEqual(article_insert[1][6], "failed")
        self.assertEqual(article_insert[1][9], "passed")
        self.assertFalse(translation_insert[1][5])

    @patch.dict("os.environ", {"OPENAI_API_KEY": "test-key"})
    @patch("services.news_ingestion._make_draft")
    @patch("services.news_ingestion._content_safety_check")
    @patch("services.news_ingestion.feedparser.parse")
    @patch("services.news_ingestion.get_db_connection")
    def test_unsafe_article_is_rejected_before_publication(
        self,
        get_db_connection,
        parse_feed,
        safety_check,
        make_draft,
    ):
        connection = FakeConnection()
        get_db_connection.return_value = connection
        parse_feed.return_value.entries = [
            {
                "link": "https://example.com/story",
                "title": "Original headline",
                "summary": "Original summary",
            }
        ]
        make_draft.return_value = {
            "headline": "Unsafe headline",
            "summary": "Unsafe summary",
            "content": "Unsafe content",
        }
        safety_check.return_value = {
            "passes": False,
            "issues": ["hate"],
        }

        result = run_ingestion(auto_publish=True)

        article_insert = next(
            execution
            for execution in connection.cursor_instance.executions
            if "INSERT INTO articles" in execution[0]
        )
        translation_insert = next(
            execution
            for execution in connection.cursor_instance.executions
            if "INSERT INTO article_translations" in execution[0]
        )
        self.assertEqual(result["created"], 0)
        self.assertEqual(result["skipped"], 1)
        self.assertEqual(article_insert[1][4], "rejected_safety")
        self.assertFalse(article_insert[1][5])
        self.assertEqual(article_insert[1][9], "failed")
        self.assertFalse(translation_insert[1][5])

    @patch.dict("os.environ", {"OPENAI_API_KEY": "test-key"})
    @patch("services.news_ingestion._content_safety_check", return_value={"passes": True, "issues": []})
    @patch("services.news_ingestion.fact_check", return_value={"passes": True, "high_risk": False, "confidence": 1, "issues": []})
    @patch("services.news_ingestion._make_draft")
    @patch("services.news_ingestion.feedparser.parse")
    @patch("services.news_ingestion.get_db_connection")
    def test_ai_category_overrides_source_category(self, get_db_connection, parse_feed, make_draft, *_):
        connection = FakeConnection()
        get_db_connection.return_value = connection
        parse_feed.return_value.entries = [
            {"link": "https://example.com/story", "title": "Match", "summary": "Text"}
        ]
        make_draft.return_value = {
            "duplicate_of": None, "category": "sports", "is_breaking": True,
            "headline": "H", "summary": "S", "content": "C",
        }

        result = run_ingestion(auto_publish=False)

        insert = next(p for q, p in connection.cursor_instance.executions if "INSERT INTO articles" in q)
        self.assertEqual(insert[1], 4)
        self.assertTrue(insert[-1])
        self.assertEqual((result["drafts"], result["skipped"]), (1, 0))

    @patch("services.news_ingestion.get_db_connection")
    def test_second_run_is_refused_while_one_is_active(self, get_db_connection):
        connection = FakeConnection()
        connection.cursor_instance.lock_free = False
        get_db_connection.return_value = connection
        with self.assertRaises(HTTPException) as raised:
            run_ingestion()
        self.assertEqual(raised.exception.status_code, 409)


class ConfirmationTests(unittest.TestCase):
    """Who may publish without an editor, and when a second source releases a story."""

    ENTRY = {"link": "https://example.com/story", "title": "Headline", "summary": "Five people were hurt."}

    def ingest(self, draft=None, trusted=True, verdict=None, first_source=2, **check):
        connection = FakeConnection()
        connection.cursor_instance.trusted = trusted
        connection.cursor_instance.first_source = first_source
        connection.cursor_instance.recent = [(42, "Existing headline")]
        story = {"duplicate_of": None, "headline": "H", "summary": "S", "content": "C", **(draft or {})}
        result = {"passes": True, "high_risk": False, "confidence": 1, "issues": [], **check}
        module = "services.news_ingestion."
        with (
            patch.dict("os.environ", {"OPENAI_API_KEY": "test-key"}),
            patch(module + "get_db_connection", return_value=connection),
            patch(module + "feedparser.parse") as parse,
            patch(module + "_make_draft", side_effect=[story, {**story, "duplicate_of": None}]),
            patch(module + "_content_safety_check", return_value={"passes": True, "issues": []}),
            patch(module + "fact_check", return_value=result),
            patch(module + "compare_reports", return_value=verdict) as compare,
            patch(module + "share_article") as share,
        ):
            parse.return_value.entries = [self.ENTRY]
            outcome = run_ingestion(auto_publish=True)
        self.assertEqual(outcome["errors"], [])
        self.shared, self.compared = share.called, compare.called
        self.queries = connection.cursor_instance.executions
        status = next((p[4] for q, p in self.queries if "INSERT INTO articles" in q), None)
        return status, outcome

    def saved_verdict(self):
        return next((p[3] for q, p in self.queries if "INSERT INTO article_sources" in q), None)

    def test_ordinary_story_from_trusted_source_is_published(self):
        self.assertEqual(self.ingest()[0], "published")
        self.assertTrue(self.shared)

    def test_sensitive_story_waits_even_from_trusted_source(self):
        status, outcome = self.ingest(high_risk=True)
        self.assertEqual((status, outcome["waiting"], self.shared), ("needs_confirmation", 1, False))

    def test_story_from_unknown_source_waits(self):
        self.assertEqual(self.ingest(trusted=False)[0], "needs_confirmation")

    def test_failed_check_is_blocked(self):
        self.assertEqual(self.ingest(passes=False)[0], "fact_check_failed")

    def test_invented_figure_goes_to_an_editor(self):
        self.assertEqual(self.ingest(draft={"content": "५० जना घाइते"})[0], "draft")
        self.assertEqual(self.ingest(draft={"content": "५ जना घाइते"})[0], "published")

    def test_second_source_releases_waiting_story(self):
        _, outcome = self.ingest(draft={"duplicate_of": 42}, verdict="confirms")
        self.assertEqual((outcome["created"], outcome["duplicates"]), (1, 1))
        self.assertEqual(self.saved_verdict(), "confirms")
        self.assertTrue(self.shared)

    def test_contradiction_and_repetition_release_nothing(self):
        for verdict in ("contradicts", "repeats"):
            _, outcome = self.ingest(draft={"duplicate_of": 42}, verdict=verdict)
            self.assertEqual((outcome["created"], self.saved_verdict()), (0, verdict))
            self.assertFalse(any("SET status = 'published'" in q for q, _ in self.queries))

    def test_source_cannot_confirm_itself(self):
        _, outcome = self.ingest(draft={"duplicate_of": 42}, verdict="confirms", first_source=1)
        self.assertEqual((outcome["created"], self.compared, self.saved_verdict()), (0, False, "repeats"))

    def test_wrongly_matched_story_becomes_its_own_article(self):
        status, outcome = self.ingest(draft={"duplicate_of": 42}, verdict="different")
        self.assertEqual((status, outcome["duplicates"]), ("published", 0))


class QuotaTests(unittest.TestCase):
    @patch.dict("os.environ", {"OPENAI_API_KEY": "test-key"})
    @patch("services.news_ingestion._make_draft")
    @patch("services.news_ingestion.feedparser.parse")
    @patch("services.news_ingestion.get_db_connection", return_value=FakeConnection())
    def test_run_stops_when_the_ai_quota_is_used_up(self, _, parse_feed, make_draft):
        response = MagicMock(status_code=429)
        make_draft.side_effect = RateLimitError("quota", response=response, body=None)
        parse_feed.return_value.entries = [
            {"link": f"https://example.com/{n}", "title": "T", "summary": "S"} for n in range(3)
        ]
        self.assertEqual(len(run_ingestion()["errors"]), 1)
        self.assertEqual(make_draft.call_count, 1)


class FactCheckTests(unittest.TestCase):
    """The code's own rules on top of whatever the model answers."""

    def check(self, *claims, kind="report", confidence=0.9):
        answer = {
            "claims": [{"claim": "C", "quote": quote, "supported": ok} for quote, ok in claims],
            "source_kind": kind, "high_risk": False, "confidence": confidence,
        }
        with patch("services.fact_check.ask_json", return_value=answer):
            return fact_check("Bus overturns", "Seven people were hurt, police said.", {"headline": "H", "content": "C"})["passes"]

    def test_every_claim_needs_a_real_quote(self):
        self.assertTrue(self.check(("Seven people were hurt", True), ("bus overturns", True)))
        self.assertFalse(self.check(("Seven people were hurt", True), ("", True)))
        self.assertFalse(self.check(("treatment is under way at the hospital", True)))
        self.assertFalse(self.check(("Seven people were hurt", False)))

    def test_rumours_and_low_confidence_fail(self):
        self.assertFalse(self.check(("Seven people were hurt", True), kind="rumour"))
        self.assertFalse(self.check(("Seven people were hurt", True), confidence=0.5))


class NumberTests(unittest.TestCase):
    def test_digits_match_across_scripts_and_words(self):
        source = "Rs 1,20,000 for five schools, up 3.5 percent in 2083"
        self.assertEqual(unsupported_numbers(source, "२०८३ मा ५ विद्यालयलाई १,२०,००० रुपैयाँ, ३.५ प्रतिशत"), [])
        self.assertEqual(unsupported_numbers("पाँच जना", "५ जना"), [])

    def test_changed_figure_is_reported(self):
        self.assertEqual(unsupported_numbers("१२ जना घाइते", "२१ जना घाइते"), ["21"])


class EntryImageTests(unittest.TestCase):
    def test_widest_https_media_image_wins(self):
        entry = {
            "media_content": [
                {"url": "https://cdn.example.com/s.jpg", "medium": "image", "width": "300"},
                {"url": "https://cdn.example.com/l.jpg", "medium": "image", "width": "1200"},
                {"url": "http://cdn.example.com/insecure.jpg", "medium": "image", "width": "4000"},
            ]
        }
        self.assertEqual(_entry_image(entry), "https://cdn.example.com/l.jpg")

    def test_photo_is_read_from_description_html(self):
        entry = {"summary": '<img class="x" src="https://example.com/a.webp?w=1&amp;h=2"> text'}
        self.assertEqual(_entry_image(entry), "https://example.com/a.webp?w=1&h=2")

    def test_audio_video_and_missing_media_are_ignored(self):
        self.assertIsNone(_entry_image({
            "enclosures": [{"href": "https://example.com/a.mp3", "type": "audio/mpeg"}],
            "media_content": [{"url": "https://example.com/v.mp4", "medium": "video"}],
        }))
        self.assertIsNone(_entry_image({}))


if __name__ == "__main__":
    unittest.main()
