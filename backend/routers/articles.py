from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from typing import Optional
from database.connection import get_db_connection
from security import get_current_admin

router = APIRouter(prefix="/api/articles", tags=["Articles"])


class ArticleCreate(BaseModel):
    original_url: str
    original_language: str = "ne"
    category_id: Optional[int] = None
    source_id: Optional[int] = None
    headline: str = Field(min_length=1)
    summary: Optional[str] = None
    content: str = Field(min_length=1)
    language: str = "ne"


@router.post("/", dependencies=[Depends(get_current_admin)])
def create_article(article: ArticleCreate):
    conn = get_db_connection()
    cur = conn.cursor()

    try:
        cur.execute(
            """
            INSERT INTO articles
            (source_id, category_id, original_url, original_language)
            VALUES (%s, %s, %s, %s)
            RETURNING id
            """,
            (
                article.source_id,
                article.category_id,
                article.original_url,
                article.original_language
            )
        )

        article_id = cur.fetchone()[0]

        cur.execute(
            """
            INSERT INTO article_translations
            (article_id, language, headline, summary, content)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (
                article_id,
                article.language,
                article.headline,
                article.summary,
                article.content
            )
        )

        conn.commit()

        return {
            "status": "success",
            "message": "Article created successfully",
            "article_id": article_id
        }

    except Exception as error:
        conn.rollback()
        raise HTTPException(status_code=400, detail=str(error))

    finally:
        cur.close()
        conn.close()


PUBLISHED_FROM = """
    FROM articles a
    JOIN article_translations t ON a.id = t.article_id
    LEFT JOIN categories c ON a.category_id = c.id
    LEFT JOIN sources s ON a.source_id = s.id
    WHERE t.language = %s
        AND a.status = 'published'
        AND t.is_published = TRUE
"""

PUBLISHED_COLUMNS = """
    a.id, t.headline, t.summary, t.language, a.original_url,
    COALESCE(a.published_at, a.created_at), c.slug, a.fact_check_status,
    a.image_url, s.name, a.is_breaking
"""


def _serialize(row) -> dict:
    return {
        "id": row[0],
        "headline": row[1],
        "summary": row[2],
        "language": row[3],
        "original_url": row[4],
        "published_at": row[5],
        "category": row[6],
        "fact_check_status": row[7],
        "image_url": row[8],
        "source_name": row[9],
        "is_breaking": row[10],
    }


@router.get("/")
def get_articles(
    language: str = "ne",
    category: Optional[str] = Query(default=None, max_length=120),
    q: Optional[str] = Query(default=None, max_length=100),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    """List published articles, newest first. Full text is only in the detail endpoint."""
    where = PUBLISHED_FROM
    params = [language]
    if category:
        where += " AND c.slug = %s"
        params.append(category)
    if q and q.strip():
        escaped = q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        where += " AND (t.headline ILIKE %s OR t.summary ILIKE %s OR t.content ILIKE %s)"
        params += [f"%{escaped}%"] * 3

    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(f"SELECT COUNT(*) {where}", params)
        total = cur.fetchone()[0]
        # Drafts created without a summary fall back to the start of the text.
        columns = PUBLISHED_COLUMNS.replace(
            "t.summary", "COALESCE(NULLIF(t.summary, ''), LEFT(t.content, 220))"
        )
        cur.execute(
            f"SELECT {columns} {where} "
            "ORDER BY COALESCE(a.published_at, a.created_at) DESC, a.id DESC "
            "LIMIT %s OFFSET %s",
            params + [limit, offset],
        )
        return {
            "items": [_serialize(row) for row in cur.fetchall()],
            "total": total,
            "limit": limit,
            "offset": offset,
        }
    finally:
        cur.close()
        conn.close()


@router.get("/breaking")
def get_breaking(language: str = "ne"):
    """The newest breaking story, for three hours after publication."""
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            f"SELECT {PUBLISHED_COLUMNS} {PUBLISHED_FROM} AND a.is_breaking = TRUE "
            "AND a.published_at > CURRENT_TIMESTAMP - INTERVAL '3 hours' "
            "ORDER BY a.published_at DESC LIMIT 1",
            (language,),
        )
        return [_serialize(row) for row in cur.fetchall()]
    finally:
        cur.close()
        conn.close()


@router.get("/trending")
def get_trending(language: str = "ne", limit: int = Query(default=5, ge=1, le=20)):
    """Most read today and yesterday; stories covered by more sources win ties."""
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            f"""
            SELECT * FROM (
                SELECT {PUBLISHED_COLUMNS},
                    (SELECT COALESCE(SUM(v.views), 0) FROM article_views v
                     WHERE v.article_id = a.id AND v.day >= CURRENT_DATE - 1) AS views,
                    (SELECT COUNT(*) FROM article_sources x WHERE x.article_id = a.id) AS coverage
                {PUBLISHED_FROM}
                    AND a.published_at > CURRENT_TIMESTAMP - INTERVAL '7 days'
            ) ranked
            WHERE views > 0 OR coverage > 0
            ORDER BY views DESC, coverage DESC, id DESC
            LIMIT %s
            """,
            (language, limit),
        )
        return [_serialize(row) for row in cur.fetchall()]
    finally:
        cur.close()
        conn.close()


@router.post("/{article_id}/view", status_code=204)
def count_view(article_id: int):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            "INSERT INTO article_views (article_id, views) "
            "SELECT id, 1 FROM articles WHERE id = %s AND status = 'published' "
            "ON CONFLICT (article_id, day) DO UPDATE SET views = article_views.views + 1",
            (article_id,),
        )
        conn.commit()
    finally:
        cur.close()
        conn.close()


@router.get("/{article_id}")
def get_article(article_id: int, language: str = "ne"):
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            f"SELECT {PUBLISHED_COLUMNS}, t.content {PUBLISHED_FROM} AND a.id = %s",
            (language, article_id),
        )
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Article not found")
        cur.execute(
            "SELECT s.name, x.url, x.verdict FROM article_sources x LEFT JOIN sources s ON s.id = x.source_id "
            "WHERE x.article_id = %s ORDER BY x.id",
            (article_id,),
        )
        other_sources = [{"name": name, "url": url, "confirms": verdict == "confirms"}
                         for name, url, verdict in cur.fetchall()]
        return {**_serialize(row), "content": row[11], "other_sources": other_sources}
    finally:
        cur.close()
        conn.close()
