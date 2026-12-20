ALTER TABLE sources
    ADD COLUMN IF NOT EXISTS category_id BIGINT REFERENCES categories(id);

CREATE INDEX IF NOT EXISTS idx_sources_category
    ON sources (category_id);
