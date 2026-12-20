import asyncio
import json
import os

from fastapi import APIRouter, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from fastapi import Depends
from pydantic import BaseModel, Field, HttpUrl

from database.connection import get_db_connection
from typing import Literal
from security import (
    verify_admin_credentials,
    create_access_token,
    get_current_admin,
)
from services import ai
from services.facebook_publisher import share_article
from services.news_ingestion import run_ingestion
from services.rate_limit import client_ip, login_limiter

router = APIRouter(
    prefix="/api/admin",
    tags=["Admin Authentication"]
)


class NewsSourceCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    website_url: HttpUrl
    feed_url: HttpUrl
    language: str = Field(default="ne", min_length=2, max_length=10)
    ai_processing_allowed: bool = False
    images_allowed: bool = False
    is_trusted: bool = False
    category_slug: Literal[
        "politics",
        "business",
        "technology",
        "sports",
        "entertainment",
        "national",
        "international",
        "health",
        "education",
        "science",
    ] = "national"


@router.post("/login")
def admin_login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends()
):
    ip = client_ip(request)
    login_limiter.hit(ip)
    is_valid = verify_admin_credentials(
        form_data.username,
        form_data.password
    )

    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    login_limiter.clear(ip)
    access_token = create_access_token(form_data.username)

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "username": form_data.username
    }


@router.get("/me")
def admin_profile(
    current_admin: str = Depends(get_current_admin)
):
    return {
        "status": "success",
        "username": current_admin,
        "role": "admin"
    }


@router.get("/sources")
def list_sources(current_admin: str = Depends(get_current_admin)):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "SELECT s.id, s.name, s.website_url, s.feed_url, s.language, s.is_active, "
            "s.ai_processing_allowed, c.slug, s.images_allowed, s.is_trusted "
            "FROM sources s LEFT JOIN categories c ON c.id = s.category_id "
            "ORDER BY s.name"
        )
        return [
            {"id": row[0], "name": row[1], "website_url": row[2], "feed_url": row[3],
             "language": row[4], "is_active": row[5], "ai_processing_allowed": row[6],
             "category": row[7], "images_allowed": row[8], "is_trusted": row[9]}
            for row in cur.fetchall()
        ]
    finally:
        cur.close()
        conn.close()


@router.post("/sources", status_code=201)
def add_source(source: NewsSourceCreate, current_admin: str = Depends(get_current_admin)):
    if source.website_url.scheme != "https" or source.feed_url.scheme != "https":
        raise HTTPException(status_code=422, detail="Source and feed URLs must use HTTPS.")
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "INSERT INTO sources "
            "(name, website_url, feed_url, language, ai_processing_allowed, images_allowed, is_trusted, category_id) "
            "SELECT %s, %s, %s, %s, %s, %s, %s, id FROM categories WHERE slug = %s "
            "RETURNING id",
            (source.name.strip(), str(source.website_url), str(source.feed_url),
             source.language, source.ai_processing_allowed, source.images_allowed,
             source.is_trusted, source.category_slug),
        )
        source_id = cur.fetchone()[0]
        conn.commit()
        return {"id": source_id, "name": source.name, "ai_processing_allowed": source.ai_processing_allowed}
    except Exception as error:
        conn.rollback()
        raise HTTPException(status_code=409, detail="Could not add source; its website may already exist.") from error
    finally:
        cur.close()
        conn.close()


class TrustUpdate(BaseModel):
    is_trusted: bool


@router.post("/sources/{source_id}/trust")
def set_source_trust(
    source_id: int,
    update: TrustUpdate,
    current_admin: str = Depends(get_current_admin),
):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "UPDATE sources SET is_trusted = %s WHERE id = %s RETURNING id",
            (update.is_trusted, source_id),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Source not found.")
        conn.commit()
        return {"id": source_id, "is_trusted": update.is_trusted}
    finally:
        cur.close()
        conn.close()


@router.post("/automation/run")
async def run_news_automation(
    language: str = "ne",
    auto_publish: bool = True,
    current_admin: str = Depends(get_current_admin),
):
    return await asyncio.to_thread(run_ingestion, language, auto_publish)


@router.get("/automation/status")
def automation_status(current_admin: str = Depends(get_current_admin)):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            SELECT COUNT(*)
            FROM sources
            WHERE is_active = TRUE
              AND ai_processing_allowed = TRUE
              AND feed_url IS NOT NULL
            """
        )
        source_count = cur.fetchone()[0]
        api_key_configured = ai.is_configured()
        enabled = os.getenv("AUTOMATION_ENABLED", "true").strip().lower() in {
            "1",
            "true",
            "yes",
            "on",
        }
        ready = enabled and api_key_configured and source_count > 0
        return {
            "ready": ready,
            "scheduler_enabled": enabled,
            "auto_publish": os.getenv("AUTO_PUBLISH", "true").strip().lower() in {"1", "true", "yes", "on"},
            "facebook_configured": bool(
                os.getenv("FACEBOOK_PAGE_ID") and os.getenv("FACEBOOK_PAGE_ACCESS_TOKEN")
            ),
            "ai_configured": api_key_configured,
            "approved_source_count": source_count,
            "missing": [
                item
                for item, present in (
                    ("AI API key", api_key_configured),
                    ("approved RSS source", source_count > 0),
                )
                if not present
            ],
        }
    finally:
        cur.close()
        conn.close()

@router.get("/articles")
def list_admin_articles(
    article_status: Literal[
        "draft",
        "published",
        "processing",
        "failed",
        "fact_check_failed",
        "needs_confirmation",
        "rejected_safety",
    ] = "draft",
    language: str = "ne",
    current_admin: str = Depends(get_current_admin),
):
    conn = get_db_connection()
    cur = conn.cursor()

    try:
        cur.execute(
            """
            SELECT a.id, t.headline, t.summary, t.content, t.language,
                   a.original_url, a.created_at, a.status, c.slug,
                   a.fact_check_status, a.fact_check_confidence,
                   a.safety_status, a.is_breaking, f.status, a.fact_check_notes,
                   EXISTS (SELECT 1 FROM article_sources x
                           WHERE x.article_id = a.id AND x.verdict = 'contradicts'),
                   s.name
            FROM articles a
            JOIN article_translations t ON a.id = t.article_id
            LEFT JOIN categories c ON a.category_id = c.id
            LEFT JOIN sources s ON s.id = a.source_id
            LEFT JOIN social_posts f ON f.article_id = a.id AND f.platform = 'facebook'
            WHERE a.status = %s AND t.language = %s
            ORDER BY COALESCE(a.published_at, a.created_at) DESC
            LIMIT 50
            """,
            (article_status, language),
        )
        rows = cur.fetchall()
        return [
            {
                "id": row[0],
                "headline": row[1],
                "summary": row[2],
                "content": row[3],
                "language": row[4],
                "original_url": row[5],
                "created_at": row[6],
                "status": row[7],
                "category": row[8],
                "fact_check_status": row[9],
                "fact_check_confidence": float(row[10]) if row[10] is not None else None,
                "safety_status": row[11],
                "is_breaking": row[12],
                "facebook_status": row[13],
                "notes": json.loads(row[14] or "[]"),
                "disputed": row[15],
                "source_name": row[16],
            }
            for row in rows
        ]
    finally:
        cur.close()
        conn.close()


@router.post("/articles/{article_id}/publish")
def publish_article(
    article_id: int,
    language: str = "ne",
    current_admin: str = Depends(get_current_admin),
):
    conn = get_db_connection()
    cur = conn.cursor()

    try:
        cur.execute(
            "SELECT id FROM article_translations WHERE article_id = %s AND language = %s",
            (article_id, language),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Article translation not found.")

        cur.execute(
            "SELECT fact_check_status FROM articles WHERE id = %s",
            (article_id,),
        )
        article = cur.fetchone()
        if not article or article[0] != "passed":
            raise HTTPException(
                status_code=409,
                detail="Article must pass fact-check before publication.",
            )

        cur.execute(
            "SELECT safety_status FROM articles WHERE id = %s",
            (article_id,),
        )
        safety = cur.fetchone()
        if not safety or safety[0] != "passed":
            raise HTTPException(
                status_code=409,
                detail="Article must pass safety review before publication.",
            )

        cur.execute(
            "UPDATE articles SET status = 'published', published_at = CURRENT_TIMESTAMP WHERE id = %s",
            (article_id,),
        )
        cur.execute(
            "UPDATE article_translations SET is_published = TRUE WHERE article_id = %s AND language = %s",
            (article_id, language),
        )
        conn.commit()
        return {
            "status": "success",
            "article_id": article_id,
            "language": language,
            "message": "Article published successfully.",
        }
    except HTTPException:
        conn.rollback()
        raise
    except Exception as error:
        conn.rollback()
        raise HTTPException(status_code=500, detail="Unable to publish article.") from error
    finally:
        cur.close()
        conn.close()


class BreakingUpdate(BaseModel):
    is_breaking: bool


@router.post("/articles/{article_id}/breaking")
def set_breaking(
    article_id: int,
    update: BreakingUpdate,
    current_admin: str = Depends(get_current_admin),
):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "UPDATE articles SET is_breaking = %s WHERE id = %s RETURNING id",
            (update.is_breaking, article_id),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Article not found.")
        conn.commit()
        return {"article_id": article_id, "is_breaking": update.is_breaking}
    finally:
        cur.close()
        conn.close()


@router.post("/articles/{article_id}/unpublish")
def unpublish_article(article_id: int, current_admin: str = Depends(get_current_admin)):
    """Take an article off the site and put it back in the draft queue."""
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "UPDATE articles SET status = 'draft', published_at = NULL, is_breaking = FALSE "
            "WHERE id = %s AND status = 'published' RETURNING id",
            (article_id,),
        )
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Published article not found.")
        cur.execute(
            "UPDATE article_translations SET is_published = FALSE WHERE article_id = %s",
            (article_id,),
        )
        conn.commit()
        return {"article_id": article_id, "status": "draft"}
    finally:
        cur.close()
        conn.close()


@router.post("/articles/{article_id}/facebook")
def share_on_facebook(
    article_id: int,
    language: str = "ne",
    current_admin: str = Depends(get_current_admin),
):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            SELECT t.headline, COALESCE(NULLIF(t.summary, ''), LEFT(t.content, 280)), f.status
            FROM articles a
            JOIN article_translations t ON t.article_id = a.id AND t.language = %s
            LEFT JOIN social_posts f ON f.article_id = a.id AND f.platform = 'facebook'
            WHERE a.id = %s AND a.status = 'published'
            """,
            (language, article_id),
        )
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Published article not found.")
        if row[2] == "published":
            raise HTTPException(status_code=409, detail="Article is already on Facebook.")
        result = share_article(conn, article_id, row[0], row[1])
        if result["status"] != "published":
            raise HTTPException(status_code=502, detail=result["reason"])
        return result
    finally:
        cur.close()
        conn.close()
