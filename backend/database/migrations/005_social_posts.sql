CREATE TABLE IF NOT EXISTS social_posts (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    article_id BIGINT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
    platform VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL,
    external_post_id TEXT,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(article_id, platform)
);
