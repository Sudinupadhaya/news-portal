"""Bring the database up to date. Every migration is safe to run again."""

from pathlib import Path

from database.connection import get_db_connection

MIGRATIONS = Path(__file__).parent / "migrations"

CATEGORIES = [
    ("Politics", "politics"),
    ("Business", "business"),
    ("Technology", "technology"),
    ("Sports", "sports"),
    ("Entertainment", "entertainment"),
    ("National", "national"),
    ("International", "international"),
    ("Health", "health"),
    ("Education", "education"),
    ("Science", "science"),
]


def migrate() -> None:
    conn = get_db_connection()
    cur = conn.cursor()
    try:
        for path in sorted(MIGRATIONS.glob("*.sql")):
            # Migrations hold plain DDL, with no semicolons inside a statement.
            for statement in path.read_text(encoding="utf-8-sig").split(";"):
                if statement.strip():
                    cur.execute(statement)
        for name, slug in CATEGORIES:
            cur.execute(
                "INSERT INTO categories (name, slug) VALUES (%s, %s) ON CONFLICT DO NOTHING",
                (name, slug),
            )
        conn.commit()
    finally:
        cur.close()
        conn.close()


if __name__ == "__main__":
    migrate()
    print("Database is up to date.")
