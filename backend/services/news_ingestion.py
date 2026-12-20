import html
import json
import re
from datetime import datetime, timezone
from urllib.parse import urlparse

import feedparser
from fastapi import HTTPException
from openai import RateLimitError

from database.connection import get_db_connection
from services.ai import ask_json, require_key, safety_issues
from services.facebook_publisher import share_article
from services.fact_check import (
    compare_reports,
    fact_check,
    plain_text,
    unsupported_numbers,
)


CATEGORY_SLUGS = [
    "politics", "business", "technology", "sports", "entertainment",
    "national", "international", "health", "education", "science",
]
# Any constant works; it only has to be the same for every ingestion run.
INGESTION_LOCK_ID = 7203001


IMAGE_PATH = re.compile(r"\.(jpe?g|png|webp)$", re.IGNORECASE)
IMAGE_TAG = re.compile(r"""<img[^>]+src=["'](https://[^"']+)["']""", re.IGNORECASE)


def _entry_image(entry: dict) -> str | None:
    """Return the widest HTTPS photo an RSS entry advertises, if any."""
    candidates = []
    for item in (entry.get("media_content") or []) + (entry.get("media_thumbnail") or []):
        candidates.append((item.get("url"), item.get("type") or item.get("medium"), item.get("width")))
    for item in entry.get("enclosures") or []:
        candidates.append((item.get("href") or item.get("url"), item.get("type"), None))
    bodies = [entry.get("summary") or ""]
    bodies += [part.get("value") or "" for part in entry.get("content") or []]
    for body in bodies:
        candidates += [(match, None, None) for match in IMAGE_TAG.findall(body)]

    best_url, best_width = None, -1
    for url, kind, width in candidates:
        url = html.unescape(url or "").strip()
        parsed = urlparse(url)
        if parsed.scheme != "https" or not parsed.hostname:
            continue
        if not (kind or "").startswith("image") and not IMAGE_PATH.search(parsed.path):
            continue
        size = int(width) if str(width or "").isdigit() else 0
        if size > best_width:
            best_url, best_width = url, size
    return best_url


def _make_draft(headline: str, excerpt: str, language: str, recent: dict[int, str]) -> dict:
    recent_headlines = "\n".join(f"{article_id}: {text}" for article_id, text in recent.items())
    data = ask_json(
        "news_draft",
        "You are an editor for a Nepal news portal. Use only facts in the supplied "
        "RSS headline and excerpt. Do not invent details or imitate the source's wording. "
        "Write in plain, natural news language. If the source gives two facts, write two sentences: a "
        "very short article is correct. Never fill it out with purpose, background, reactions, the "
        "current situation, or remarks such as 'treatment is under way', 'an investigation has begun' or "
        "'details are awaited' unless the source says so. Name the person or office the source names for "
        "each statement, and no other. Keep every figure, name, place and day as given. "
        "First compare the RSS item with the recent portal headlines. Set duplicate_of to the "
        "number of a headline only if it reports the same specific event with no major new "
        "development; a shared topic, person or place is not enough. Otherwise use null. "
        "When duplicate_of is set, return empty strings for headline, summary and content. "
        "Set category to the section that fits the story: national means Nepali society, "
        "crime, weather and accidents; international means news outside Nepal. "
        "Set is_breaking to true only for urgent, major events happening now, such as "
        "disasters, serious accidents or a change of government; almost all news is false. "
        "The content must be a short news report, not a replacement for the original article. "
        "Split content into short paragraphs separated by one blank line.",
        f"Output language: {language}.\nRSS headline: {headline}\nRSS excerpt: {excerpt}\n\n"
        f"Recent portal headlines:\n{recent_headlines or '(none)'}",
        {
            "duplicate_of": {"type": ["integer", "null"]},
            "category": {"type": "string", "enum": CATEGORY_SLUGS},
            "is_breaking": {"type": "boolean"},
            "headline": {"type": "string"},
            "summary": {"type": "string"},
            "content": {"type": "string"},
        },
    )
    try:
        if data.get("duplicate_of") is not None:
            if data["duplicate_of"] in recent:
                return data
            raise ValueError("Unknown duplicate article")
        if not all(isinstance(data.get(key), str) and data[key].strip() for key in ("headline", "content")):
            raise ValueError("Missing required generated fields")
        return data
    except (ValueError, TypeError) as error:
        raise RuntimeError("AI returned an invalid draft") from error


def _content_safety_check(headline: str, summary: str, content: str) -> dict:
    issues = safety_issues(f"{headline}\n{summary}\n{content}")
    return {"passes": not issues, "issues": issues}


def _decide_status(auto_publish: bool, safe: bool, checked: bool, bad_numbers: bool, confirm: bool) -> str:
    if not safe:
        return "rejected_safety"
    if not checked:
        return "fact_check_failed"
    if not auto_publish or bad_numbers:
        return "draft"  # An editor decides.
    return "needs_confirmation" if confirm else "published"


def _add_report(conn, article_id: int, source_id: int, url: str, headline: str, excerpt: str,
                language: str, auto_publish: bool) -> str:
    """Attach another report of a known event; a confirmation releases a waiting article.

    Returns "different" without saving anything when it is another event after all,
    "published" when the article went live, and "attached" otherwise.
    """
    cur = conn.cursor()
    try:
        cur.execute(
            "SELECT a.source_id, t.headline, t.summary, t.content FROM articles a "
            "JOIN article_translations t ON t.article_id = a.id AND t.language = %s WHERE a.id = %s",
            (language, article_id),
        )
        first_source, article_headline, summary, content = cur.fetchone()
        if first_source == source_id:
            verdict = "repeats"  # One outlet cannot confirm itself.
        else:
            verdict = compare_reports(f"{article_headline}\n{summary or ''}\n{content}", headline, excerpt)
        if verdict == "different":
            return verdict
        cur.execute(
            "INSERT INTO article_sources (article_id, source_id, url, verdict) VALUES (%s, %s, %s, %s)",
            (article_id, source_id, url, verdict),
        )
        released = None
        if verdict == "confirms" and auto_publish:
            cur.execute(
                "UPDATE articles SET status = 'published', published_at = CURRENT_TIMESTAMP "
                "WHERE id = %s AND status = 'needs_confirmation' AND NOT EXISTS "
                "(SELECT 1 FROM article_sources WHERE article_id = %s AND verdict = 'contradicts') "
                "RETURNING id",
                (article_id, article_id),
            )
            released = cur.fetchone()
            if released:
                cur.execute(
                    "UPDATE article_translations SET is_published = TRUE WHERE article_id = %s AND language = %s",
                    (article_id, language),
                )
        conn.commit()
        if not released:
            return "attached"
        share_article(conn, article_id, article_headline, summary or content[:280])
        return "published"
    finally:
        cur.close()


def run_ingestion(language: str = "ne", auto_publish: bool = False) -> dict:
    conn = get_db_connection()
    cur = conn.cursor()
    created = 0
    drafts = 0
    waiting = 0
    duplicates = 0
    skipped = 0
    errors = []
    try:
        # The scheduler and the admin button must not publish the same feed twice.
        cur.execute("SELECT pg_try_advisory_lock(%s)", (INGESTION_LOCK_ID,))
        if not cur.fetchone()[0]:
            raise HTTPException(status_code=409, detail="News ingestion is already running.")
        cur.execute(
            "SELECT id, name, website_url, feed_url, language, category_id, images_allowed, is_trusted FROM sources "
            "WHERE is_active = TRUE AND ai_processing_allowed = TRUE AND feed_url IS NOT NULL"
        )
        sources = cur.fetchall()
        if sources:
            require_key()

        cur.execute("SELECT slug, id FROM categories")
        category_ids = {slug: category for slug, category in cur.fetchall()}
        cur.execute(
            "SELECT a.id, t.headline FROM articles a "
            "JOIN article_translations t ON t.article_id = a.id "
            "WHERE t.language = %s AND a.status IN ('published', 'draft', 'needs_confirmation') "
            "AND a.created_at > CURRENT_TIMESTAMP - INTERVAL '48 hours' "
            "ORDER BY a.created_at DESC LIMIT 100",
            (language,),
        )
        recent = {article: text for article, text in cur.fetchall()}

        out_of_quota = False
        for source_id, source_name, website_url, feed_url, source_language, category_id, images_allowed, is_trusted in sources:
            if out_of_quota:
                break
            parsed = urlparse(feed_url)
            website_host = urlparse(website_url).hostname or ""
            feed_host = parsed.hostname or ""
            host_matches = (
                feed_host == website_host
                or feed_host.endswith("." + website_host)
                or website_host.endswith("." + feed_host)
            )
            if parsed.scheme != "https" or not feed_host or not host_matches:
                errors.append({"source": source_name, "error": "Feed must use HTTPS on the source website or a subdomain."})
                continue
            feed = feedparser.parse(feed_url)
            for entry in feed.entries[:20]:
                original_url = entry.get("link", "").strip()
                headline = plain_text(entry.get("title", ""))
                excerpt = plain_text(entry.get("summary", ""))[:6000]
                if not original_url or not headline or not excerpt:
                    skipped += 1
                    continue
                original = urlparse(original_url)
                if original.scheme != "https" or original.hostname != feed_host:
                    errors.append({
                        "source": source_name,
                        "url": original_url,
                        "error": "Article URL must use HTTPS on the feed website.",
                    })
                    continue
                cur.execute(
                    "SELECT 1 FROM articles WHERE original_url = %s "
                    "UNION ALL SELECT 1 FROM article_sources WHERE url = %s",
                    (original_url, original_url),
                )
                if cur.fetchone():
                    skipped += 1
                    continue
                try:
                    draft = _make_draft(headline, excerpt, language, recent)
                    known = draft.get("duplicate_of")
                    if known is not None:
                        outcome = _add_report(
                            conn, known, source_id, original_url, headline, excerpt, language, auto_publish
                        )
                        if outcome != "different":
                            duplicates += 1
                            created += outcome == "published"
                            continue
                        others = {key: text for key, text in recent.items() if key != known}
                        draft = _make_draft(headline, excerpt, language, others)
                        if draft.get("duplicate_of") is not None:
                            raise RuntimeError("AI could not match this story to an event")

                    article_text = "\n".join((draft["headline"], draft.get("summary", ""), draft["content"]))
                    safety_check = _content_safety_check(
                        draft["headline"],
                        draft.get("summary", ""),
                        draft["content"],
                    )
                    safety_passed = safety_check["passes"]
                    check = (
                        fact_check(headline, excerpt, draft)
                        if safety_passed
                        else {"passes": False, "high_risk": False, "confidence": 0, "issues": []}
                    )
                    fact_check_passed = check["passes"]
                    notes = list(check["issues"])
                    bad_numbers = unsupported_numbers(f"{headline}\n{excerpt}", article_text)
                    if bad_numbers:
                        notes.append(f"स्रोतमा नभेटिएका अङ्क: {', '.join(bad_numbers)}")
                    if check["high_risk"]:
                        notes.append("संवेदनशील विषय: दोस्रो स्वतन्त्र स्रोतको पुष्टि चाहिन्छ।")
                    elif not is_trusted:
                        notes.append("स्रोत विश्वसनीय सूचीमा छैन: दोस्रो स्रोतको पुष्टि चाहिन्छ।")
                    status = _decide_status(
                        auto_publish,
                        safety_passed,
                        fact_check_passed,
                        bool(bad_numbers),
                        check["high_risk"] or not is_trusted,
                    )
                    published = status == "published"
                    cur.execute(
                        "INSERT INTO articles "
                        "(source_id, category_id, original_url, original_language, status, published_at, "
                        "fact_check_status, fact_check_confidence, fact_check_notes, "
                        "safety_status, safety_notes, image_url, is_breaking) "
                        "VALUES (%s, %s, %s, %s, %s, CASE WHEN %s THEN CURRENT_TIMESTAMP ELSE NULL END, "
                        "%s, %s, %s, %s, %s, %s, %s) "
                        "RETURNING id",
                        (
                            source_id,
                            category_ids.get(draft.get("category"), category_id),
                            original_url,
                            source_language,
                            status,
                            published,
                            "passed" if fact_check_passed else "failed",
                            check["confidence"],
                            json.dumps(notes, ensure_ascii=False),
                            "passed" if safety_passed else "failed",
                            json.dumps(safety_check["issues"]),
                            _entry_image(entry) if images_allowed else None,
                            bool(draft.get("is_breaking")),
                        ),
                    )
                    article_id = cur.fetchone()[0]
                    attribution = f"Source: {source_name}"
                    summary = draft.get("summary", "").strip() or None
                    content = f"{draft['content'].strip()}\n\n{attribution}"
                    cur.execute(
                        "INSERT INTO article_translations "
                        "(article_id, language, headline, summary, content, is_published) "
                        "VALUES (%s, %s, %s, %s, %s, %s)",
                        (
                            article_id,
                            language,
                            draft["headline"].strip(),
                            summary,
                            content,
                            published,
                        ),
                    )
                    conn.commit()
                    if status in ("published", "draft", "needs_confirmation"):
                        recent[article_id] = draft["headline"].strip()
                    if published:
                        share_article(
                            conn,
                            article_id,
                            draft["headline"].strip(),
                            summary or draft["content"].strip()[:280],
                        )
                        created += 1
                    elif status == "draft":
                        drafts += 1
                    elif status == "needs_confirmation":
                        waiting += 1
                    else:
                        skipped += 1
                except RateLimitError:
                    # Nothing was saved, so the next run picks these stories up again.
                    conn.rollback()
                    errors.append({"source": source_name, "url": original_url, "error": "AI quota is used up for now."})
                    out_of_quota = True
                    break
                except Exception as error:
                    conn.rollback()
                    errors.append({"source": source_name, "url": original_url, "error": str(error)[:300]})

        cur.execute(
            "INSERT INTO automation_logs (task_type, status, message) VALUES (%s, %s, %s)",
            ("rss_ai_publish" if auto_publish else "rss_ai_draft",
             "completed" if not errors else "completed_with_errors",
             json.dumps({"created": created, "drafts": drafts, "waiting": waiting, "duplicates": duplicates,
                         "skipped": skipped, "errors": len(errors)})),
        )
        conn.commit()
        return {
            "created": created,
            "drafts": drafts,
            "waiting": waiting,
            "duplicates": duplicates,
            "skipped": skipped,
            "errors": errors,
            "ran_at": datetime.now(timezone.utc),
        }
    finally:
        cur.close()
        conn.close()
