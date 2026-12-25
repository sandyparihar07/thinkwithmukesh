-- ThinkWithM Page SEO Fields & 301 Redirects Migration
-- Safe to run on an existing ThinkWithM Supabase project.

ALTER TABLE public.page_content
  ADD COLUMN IF NOT EXISTS robots TEXT DEFAULT 'index, follow',
  ADD COLUMN IF NOT EXISTS canonical_url TEXT,
  ADD COLUMN IF NOT EXISTS schema_json TEXT;

CREATE TABLE IF NOT EXISTS public.redirects (
  id BIGSERIAL PRIMARY KEY,
  from_path TEXT NOT NULL UNIQUE,
  to_url TEXT NOT NULL,
  status_code INTEGER NOT NULL DEFAULT 301 CHECK (status_code IN (301, 302)),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  note TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_redirects_active_path ON public.redirects(is_active, from_path);

ALTER TABLE public.redirects ENABLE ROW LEVEL SECURITY;
