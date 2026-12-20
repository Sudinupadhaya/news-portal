import json
import os
import urllib.parse
import urllib.request


def publish_to_facebook(
    *,
    headline: str,
    summary: str,
    article_url: str,
) -> dict:
    page_id = os.getenv("FACEBOOK_PAGE_ID")
    access_token = os.getenv("FACEBOOK_PAGE_ACCESS_TOKEN")
    if not page_id or not access_token:
        return {
            "status": "skipped",
            "reason": "Facebook credentials are not configured.",
        }

    message = f"{headline}\n\n{summary}".strip()
    payload = urllib.parse.urlencode(
        {
            "message": message,
            "link": article_url,
            "access_token": access_token,
        }
    ).encode()
    request = urllib.request.Request(
        f"https://graph.facebook.com/v22.0/{page_id}/feed",
        data=payload,
        method="POST",
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )

    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            data = json.loads(response.read().decode())
        if not data.get("id"):
            raise RuntimeError("Facebook did not return a post ID.")
        return {
            "status": "published",
            "post_id": data["id"],
        }
    except Exception as error:
        return {
            "status": "failed",
            "reason": str(error)[:300],
        }


def share_article(conn, article_id: int, headline: str, summary: str) -> dict:
    """Post a published article to the Facebook Page and record the outcome."""
    site = os.getenv("PUBLIC_SITE_URL", "http://localhost:3000").rstrip("/")
    result = publish_to_facebook(
        headline=headline,
        summary=summary,
        article_url=f"{site}/news/{article_id}",
    )
    cur = conn.cursor()
    try:
        cur.execute(
            """
            INSERT INTO social_posts
            (article_id, platform, status, external_post_id, error_message)
            VALUES (%s, 'facebook', %s, %s, %s)
            ON CONFLICT (article_id, platform) DO UPDATE SET
                status = EXCLUDED.status,
                external_post_id = EXCLUDED.external_post_id,
                error_message = EXCLUDED.error_message
            """,
            (article_id, result["status"], result.get("post_id"), result.get("reason")),
        )
        conn.commit()
    finally:
        cur.close()
    return result
