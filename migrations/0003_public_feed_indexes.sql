-- Replace legacy status/bookmarked indexes (moved to per-browser localStorage) with public feed indexes
DROP INDEX IF EXISTS idx_items_status_order;
DROP INDEX IF EXISTS idx_items_status_engagement;
DROP INDEX IF EXISTS idx_items_bookmarked_order;
DROP INDEX IF EXISTS idx_items_category_status;

CREATE INDEX IF NOT EXISTS idx_items_feed_newest
  ON items (is_starter ASC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_items_feed_popular
  ON items (engagement_score DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_items_category_newest
  ON items (category, is_starter ASC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_items_updated_at
  ON items (updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_sync_runs_started_at
  ON sync_runs (started_at DESC);

CREATE INDEX IF NOT EXISTS idx_push_subs_active
  ON push_subscriptions (last_pushed_at DESC, created_at DESC);
