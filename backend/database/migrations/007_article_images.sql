ALTER TABLE sources
    ADD COLUMN IF NOT EXISTS images_allowed BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE articles
    ADD COLUMN IF NOT EXISTS image_url TEXT;

CREATE INDEX IF NOT EXISTS idx_articles_published
    ON articles (published_at DESC, id DESC) WHERE status = 'published';
