-- ThinkWithM Email Data: Store Full SEO Audit Report JSON
-- Safe to run on an existing ThinkWithM Supabase project.

ALTER TABLE public.email_leads
  ADD COLUMN IF NOT EXISTS report_json JSONB;
