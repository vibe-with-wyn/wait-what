-- Composite indexes matching paginated feed queries, popular sort, bookmarks, and cleanup
CREATE INDEX IF NOT EXISTS idx_items_status_order
  ON items (status, is_starter ASC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_items_status_engagement
  ON items (status, engagement_score DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_items_bookmarked_order
  ON items (bookmarked, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_raw_signals_fetched
  ON raw_signals (processed, fetched_at);
