ALTER TABLE sources
    ADD COLUMN IF NOT EXISTS feed_url TEXT,
    ADD COLUMN IF NOT EXISTS ai_processing_allowed BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_sources_active_feed
    ON sources (is_active) WHERE feed_url IS NOT NULL AND ai_processing_allowed = TRUE;
