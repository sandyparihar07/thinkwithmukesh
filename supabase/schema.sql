-- ThinkWithM Blog CMS — Supabase Postgres Schema + Seed Data
-- Run this once in Supabase Dashboard -> SQL Editor -> New Query -> Run.
-- Safe to re-run (uses IF NOT EXISTS and ON CONFLICT DO NOTHING).

-- ============================================================================
-- 1. TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.users (
  id BIGSERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL DEFAULT 'ThinkWithM Admin',
  role TEXT NOT NULL DEFAULT 'admin',
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sessions (
  token TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.categories (
  id BIGSERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.posts (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  content_html TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published')),
  scheduled_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  category_id BIGINT REFERENCES public.categories(id) ON DELETE SET NULL,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  takeaways JSONB NOT NULL DEFAULT '[]'::jsonb,
  author TEXT NOT NULL DEFAULT 'Mukesh Singh Chouhan',
  read_time TEXT NOT NULL DEFAULT '1 min read',
  featured_image TEXT NOT NULL DEFAULT '',
  featured_image_alt TEXT NOT NULL DEFAULT '',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  allow_comments BOOLEAN NOT NULL DEFAULT TRUE,
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  seo_keywords TEXT NOT NULL DEFAULT '',
  canonical_url TEXT NOT NULL DEFAULT '',
  og_image TEXT NOT NULL DEFAULT '',
  robots TEXT NOT NULL DEFAULT 'index, follow',
  views INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.media (
  id BIGSERIAL PRIMARY KEY,
  filename TEXT UNIQUE NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  url TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Indexes for fast pagination, filtering, and scheduled auto-publishing
CREATE INDEX IF NOT EXISTS idx_posts_status_pub ON public.posts(status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_scheduled ON public.posts(status, scheduled_at) WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS idx_posts_category ON public.posts(category_id);
CREATE INDEX IF NOT EXISTS idx_posts_tags_gin ON public.posts USING GIN(tags);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON public.sessions(expires_at);

-- Helper RPC for atomic view counter increment
CREATE OR REPLACE FUNCTION public.increment_post_views(target_post_id BIGINT)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  new_views INTEGER;
BEGIN
  UPDATE public.posts
  SET views = views + 1
  WHERE id = target_post_id
  RETURNING views INTO new_views;
  RETURN COALESCE(new_views, 0);
END;
$$;

-- ============================================================================
-- 2. ROW LEVEL SECURITY (RLS)
-- Enable RLS with NO public policies: only the server-side Vercel API using
-- SUPABASE_SERVICE_ROLE_KEY can read/write these tables.
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. STORAGE BUCKET (Public read for images; writes only via service_role)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'blog-media',
  'blog-media',
  TRUE,
  10485760,
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml']
)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 4. DEFAULT SETTINGS, CATEGORIES & 3 SEEDED GUIDES
-- ============================================================================
INSERT INTO public.settings (key, value) VALUES
  ('blog_title', 'Knowledge Hub & Batti Sir''s Gyaan'),
  ('blog_tagline', 'Practical Marketing Wisdom & Guides'),
  ('posts_per_page', '6'),
  ('default_author', 'Mukesh Singh Chouhan'),
  ('site_url', 'https://thinkwithm.com')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.categories (name, slug, description) VALUES
  ('Business Strategy', 'business-strategy', 'Growth clarity, positioning, funnels, and ROI frameworks.'),
  ('Career & Learning', 'career-learning', 'Practical roadmaps for students, graduates, and marketers.'),
  ('AI & Analytics', 'ai-analytics', 'Responsible AI workflows, GA4 tracking, and measurement.'),
  ('SEO & Content', 'seo-content', 'Technical SEO, intent clustering, and organic authority.'),
  ('Paid Ads & PPC', 'paid-ads-ppc', 'Google Ads, Meta Ads, and conversion-focused acquisition.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.posts (
  title, slug, excerpt, content_html, status, published_at, category_id,
  tags, takeaways, author, read_time, is_featured, seo_title, seo_description, seo_keywords
)
VALUES
(
  'Why Most Small Business Marketing Fails Before the First Ad Runs',
  'why-small-business-marketing-fails-before-first-ad',
  'Before choosing between Google Ads or Instagram Reels, every business needs clarity on three fundamentals: positioning, offer structure and follow-up speed.',
  $$<p>Most business owners start digital marketing with a channel question: <em>“Should we run Instagram Reels or Google Ads?”</em> That is usually the third question—not the first. When campaigns underperform, the platform rarely deserves the blame.</p>
<h2>1. Channel-First Thinking Wastes Early Budget</h2>
<p>Amplifying a vague message simply brings the wrong visitors faster. Before investing a single rupee in paid acquisition, answer two plain questions:</p>
<ul>
  <li>Who is your highest-value buyer, and what urgent problem are they trying to solve?</li>
  <li>Why should they choose you over the three competitors they opened in other tabs?</li>
</ul>
<h2>2. Diagnose Traffic vs. Conversion Problems</h2>
<p>Open your analytics and lead inbox side by side. If people click your ads and leave within seconds, you have a <strong>landing-page clarity problem</strong>. If leads enquire but never buy, you have an <strong>offer or follow-up speed problem</strong>.</p>
<blockquote>“Socho mat, Batti jalao! Fix the leaky bucket before pouring more water into it.” — Batti Sir</blockquote>
<h2>3. The 15-Minute Pre-Ad Self-Audit</h2>
<ol>
  <li>Can a first-time visitor understand what you sell within 5 seconds on mobile?</li>
  <li>Is your primary call-to-action obvious above the fold with zero competing clutter?</li>
  <li>Do you respond to new enquiries within 15 minutes during business hours?</li>
  <li>Is GA4 conversion tracking verifying real form submissions and WhatsApp clicks?</li>
</ol>
<p>When these fundamentals align, every marketing channel becomes dramatically more profitable—and far easier to scale.</p>$$,
  'published',
  '2026-12-10T09:00:00Z',
  (SELECT id FROM public.categories WHERE slug = 'business-strategy' LIMIT 1),
  '["Strategy", "Small Business", "Paid Ads", "Positioning"]'::jsonb,
  '["Why channel-first thinking wastes early budget", "How to diagnose whether you have a traffic problem or a conversion problem", "A 15-minute self-audit checklist for business owners"]'::jsonb,
  'Mukesh Singh Chouhan',
  '6 min read',
  TRUE,
  'Why Small Business Marketing Fails Before the First Ad Runs | ThinkWithM',
  'Learn the 3 fundamentals—positioning, offer structure, and follow-up speed—every small business must fix before spending on Google or Instagram ads.',
  'small business marketing, ad spend, marketing strategy, lead generation'
),
(
  'The Practical Digital Marketing Roadmap for Fresh Graduates in India',
  'practical-digital-marketing-roadmap-fresh-graduates-india',
  'How to move beyond passive video tutorials and build proof-of-work projects that hiring managers genuinely respect.',
  $$<p>Every year thousands of graduates collect digital marketing certificates—yet struggle in interviews when asked one simple question: <em>“Show me something you built and measured.”</em></p>
<h2>Build T-Shaped Foundations First</h2>
<p>Rather than dabbling randomly in twenty tools, develop working literacy across four core pillars and go deep into one:</p>
<ul>
  <li><strong>Search Intent &amp; SEO:</strong> Keyword research, on-page structure, and technical health.</li>
  <li><strong>Performance Marketing:</strong> Search campaign structure, ad copy testing, and CPL economics.</li>
  <li><strong>Content &amp; Positioning:</strong> Writing clear, buyer-focused copy for landing pages and social feeds.</li>
  <li><strong>Analytics (GA4):</strong> Setting up events, funnels, and readable weekly dashboards.</li>
</ul>
<h2>Create a Live Sandbox Project</h2>
<p>Pick a niche you care about, launch a clean website or blog, publish five genuinely helpful guides, connect Google Search Console and GA4, and track your real impressions over 60 days.</p>
<blockquote>“Certificates sit in folders; live projects win interviews.” — Batti Sir</blockquote>
<h2>Walk Into Interviews with Case Notes</h2>
<p>Document your hypothesis, what you changed, what worked, and what failed. Hiring managers value honest analytical thinking far more than memorised buzzwords.</p>$$,
  'published',
  '2026-12-14T09:00:00Z',
  (SELECT id FROM public.categories WHERE slug = 'career-learning' LIMIT 1),
  '["Career", "Students", "Digital Marketing", "Portfolio"]'::jsonb,
  '["Core T-shaped skills every modern marketer needs", "How to build a sandbox website and run real experiments", "Preparing for practical case-study interviews"]'::jsonb,
  'Mukesh Singh Chouhan',
  '5 min read',
  TRUE,
  'Digital Marketing Roadmap for Fresh Graduates in India | ThinkWithM',
  'A step-by-step practical guide for fresh graduates in India to build live digital marketing proof-of-work projects and land high-growth roles.',
  'digital marketing career India, fresh graduates, digital marketing portfolio, SEO training'
),
(
  'Using AI Responsibly in SEO and Content Without Losing Brand Trust',
  'using-ai-responsibly-in-seo-content-brand-trust',
  'Search engines reward genuine expertise and helpfulness. Here is how to pair AI research workflows with human experience.',
  $$<p>AI tools have made publishing fast—which also means the internet is flooding with interchangeable articles that say nothing new. Readers skim right past them, and search engines increasingly filter them out.</p>
<h2>Where AI Shines as a Co-Pilot</h2>
<p>Use AI to accelerate the structural heavy lifting rather than replace your perspective:</p>
<ul>
  <li>Clustering buyer-intent keywords into clean topic hubs</li>
  <li>Auditing competitor outlines for missing customer questions</li>
  <li>Checking draft clarity, tone consistency, and FAQ completeness</li>
  <li>Summarising GA4 anomalies and campaign CSV exports</li>
</ul>
<h2>Why Generic AI Copy Hurts Conversion</h2>
<p>Real buyers look for proof that you have actually solved their problem. Phrases like <em>“in today’s fast-paced digital landscape”</em> signal filler—not mastery.</p>
<h2>Add the Human Layer Every Time</h2>
<ol>
  <li>Include one real example, objection, or anonymised audit observation per section.</li>
  <li>Share specific trade-offs: when a tactic works and when it should be skipped.</li>
  <li>Verify every statistic, tool setting, and recommendation before hitting publish.</li>
</ol>
<p>Pair AI speed with authentic practitioner insight and your content will both rank sustainably and convert readers into enquiries.</p>$$,
  'published',
  '2026-12-18T09:00:00Z',
  (SELECT id FROM public.categories WHERE slug = 'ai-analytics' LIMIT 1),
  '["AI", "SEO", "Content Strategy", "Google Analytics"]'::jsonb,
  '["Where AI accelerates research and structuring", "Why generic AI copy hurts conversion rates", "Adding first-hand insights that differentiate your brand"]'::jsonb,
  'Mukesh Singh Chouhan',
  '7 min read',
  TRUE,
  'Using AI Responsibly in SEO & Content Strategy | ThinkWithM',
  'Discover how to combine AI research speed with first-hand human expertise to grow organic SEO visibility without sacrificing brand trust.',
  'AI in SEO, AI content marketing, brand trust, E-E-A-T, organic growth'
)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 5. ENQUIRIES / LEADS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.enquiries (
  id BIGSERIAL PRIMARY KEY,
  journey TEXT NOT NULL DEFAULT 'consulting',
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  organisation_or_role TEXT NOT NULL DEFAULT '',
  goal TEXT NOT NULL,
  page_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
  notes TEXT NOT NULL DEFAULT '',
  email_sent BOOLEAN NOT NULL DEFAULT FALSE,
  email_error TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_enquiries_status_created ON public.enquiries(status, created_at DESC);

ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;

-- Editable Page Content (text, SEO & links overrides for public pages)
CREATE TABLE IF NOT EXISTS public.page_content (
  page_key TEXT PRIMARY KEY,
  seo_title TEXT,
  seo_description TEXT,
  robots TEXT DEFAULT 'index, follow',
  canonical_url TEXT,
  schema_json TEXT,
  blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_page_content_updated_at ON public.page_content(updated_at DESC);

ALTER TABLE public.page_content ENABLE ROW LEVEL SECURITY;

-- Dynamic 301 / 302 URL Redirects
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

-- Email Data (Free SEO Audit & Lead Magnets)
CREATE TABLE IF NOT EXISTS public.email_leads (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  website_url TEXT NOT NULL,
  seo_score INTEGER NOT NULL DEFAULT 0,
  errors_count INTEGER NOT NULL DEFAULT 0,
  warnings_count INTEGER NOT NULL DEFAULT 0,
  passed_count INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'seo-audit',
  report_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_leads_created ON public.email_leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_leads_email ON public.email_leads(email);

ALTER TABLE public.email_leads ENABLE ROW LEVEL SECURITY;
