-- ThinkWithM Email Data (SEO Audit Leads) Table Migration
-- Safe to run on an existing ThinkWithM Supabase project.

CREATE TABLE IF NOT EXISTS public.email_leads (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  website_url TEXT NOT NULL,
  seo_score INTEGER NOT NULL DEFAULT 0,
  errors_count INTEGER NOT NULL DEFAULT 0,
  warnings_count INTEGER NOT NULL DEFAULT 0,
  passed_count INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'seo-audit',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_leads_created ON public.email_leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_leads_email ON public.email_leads(email);

ALTER TABLE public.email_leads ENABLE ROW LEVEL SECURITY;
