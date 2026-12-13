-- ============================================================================
-- Cholen Cha Khai (চলেন চা খাই) — Persistent Rate Limiting & Anti-Spam Events
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.rate_limit_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  action TEXT NOT NULL,
  actor_hash TEXT NOT NULL,
  target_id TEXT,
  content_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_events_lookup
  ON public.rate_limit_events (action, actor_hash, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_rate_limit_events_target
  ON public.rate_limit_events (action, target_id, created_at DESC);

ALTER TABLE public.rate_limit_events ENABLE ROW LEVEL SECURITY;
-- No public policies: accessed exclusively by server-side service_role key.
