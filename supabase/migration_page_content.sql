-- ThinkWithM Editable Page Content Table Migration
-- Safe to run on an existing ThinkWithM Supabase project (uses IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS public.page_content (
  page_key TEXT PRIMARY KEY,
  seo_title TEXT,
  seo_description TEXT,
  blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_page_content_updated_at ON public.page_content(updated_at DESC);

ALTER TABLE public.page_content ENABLE ROW LEVEL SECURITY;
