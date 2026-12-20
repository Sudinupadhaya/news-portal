ALTER TABLE articles
    ADD COLUMN IF NOT EXISTS fact_check_status VARCHAR(30) NOT NULL DEFAULT 'pending',
    ADD COLUMN IF NOT EXISTS fact_check_confidence NUMERIC(4, 3),
    ADD COLUMN IF NOT EXISTS fact_check_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_articles_fact_check_status
    ON articles (fact_check_status);
