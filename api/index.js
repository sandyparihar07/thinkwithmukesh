/**
 * ThinkWithM Blog CMS — Vercel Serverless API Router (/api/*)
 * Backed by Supabase Postgres + Supabase Storage.
 */
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import {
  ALLOWED_ROBOTS,
  ALLOWED_STATUSES,
  MAX_UPLOAD_BYTES,
  POST_SELECT_FULL,
  POST_SELECT_LIST,
  SESSION_TTL_HOURS,
  buildSessionCookie,
  ensureInitialAdmin,
  escapeHtml,
  estimateReadTime,
  extFromFilenameOrMime,
  formatPost,
  getBucketName,
  getCurrentUser,
  getSettingsMap,
  getSupabase,
  hashPassword,
  mimeFromExt,
  normalizeList,
  parseCookies,
  parseIsoToUtc,
  promoteScheduledPosts,
  readJsonBody,
  sanitizeRichHtml,
  sendJson,
  sendJsonCached,
  slugify,
  stripHtml,
  uniqueSlug,
  utcNowIso,
  verifyPassword,
} from './_lib/core.js';

function getApiPath(req) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const rewritten = url.searchParams.get('__path');
  const rawPath = rewritten || url.pathname;
  const qs = Object.fromEntries(url.searchParams.entries());
  delete qs.__path;
  return { path: rawPath.replace(/\/+$/, '') || '/', qs };
}

async function upsertPost(supabase, data, postId = null) {
  const title = String(data.title || '').trim();
  if (!title) throw Object.assign(new Error('Blog title is required.'), { status: 400 });

  const slug = await uniqueSlug(supabase, data.slug || title, postId);
  const content_html = sanitizeRichHtml(String(data.content_html || ''));
  let excerpt = String(data.excerpt || '').trim();
  if (!excerpt && content_html) {
    const plain = stripHtml(content_html);
    excerpt = plain.length > 180 ? `${plain.slice(0, 177).replace(/\s+\S*$/, '')}...` : plain;
  }

  let status = String(data.status || 'draft').trim().toLowerCase();
  if (!ALLOWED_STATUSES.has(status)) status = 'draft';

  const now = utcNowIso();
  let existing = null;
  if (postId !== null) {
    const { data: ex } = await supabase.from('posts').select('*').eq('id', postId).maybeSingle();
    if (!ex) throw Object.assign(new Error('Post not found.'), { status: 404 });
    existing = ex;
  }

  let scheduled_at = null;
  let published_at = existing ? existing.published_at : null;

  if (status === 'scheduled') {
    scheduled_at = parseIsoToUtc(data.scheduled_at);
    if (!scheduled_at) {
      throw Object.assign(new Error('Please select a valid schedule date and time.'), { status: 400 });
    }
    if (scheduled_at <= now) {
      status = 'published';
      published_at = scheduled_at;
      scheduled_at = null;
    }
  } else if (status === 'published') {
    published_at = parseIsoToUtc(data.published_at) || published_at || now;
    scheduled_at = null;
  } else {
    scheduled_at = null;
  }

  const category_id =
    data.category_id !== null && data.category_id !== undefined && data.category_id !== '' && data.category_id !== 'null'
      ? Number(data.category_id)
      : null;

  const tags = normalizeList(data.tags || []);
  let takeaways = [];
  if (typeof data.takeaways === 'string') {
    takeaways = data.takeaways.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  } else if (Array.isArray(data.takeaways)) {
    takeaways = data.takeaways.map((s) => String(s).trim()).filter(Boolean);
  }

  const settings = await getSettingsMap(supabase);
  const author = String(data.author || '').trim() || settings.default_author || 'Mukesh Singh Chouhan';
  const read_time = String(data.read_time || '').trim() || estimateReadTime(content_html);
  const robots = ALLOWED_ROBOTS.has(data.robots) ? data.robots : 'index, follow';

  const rowPayload = {
    title,
    slug,
    excerpt,
    content_html,
    status,
    scheduled_at,
    published_at,
    category_id: Number.isFinite(category_id) ? category_id : null,
    tags,
    takeaways,
    author,
    read_time,
    featured_image: String(data.featured_image || '').trim(),
    featured_image_alt: String(data.featured_image_alt || '').trim(),
    is_featured: Boolean(data.is_featured),
    allow_comments: data.allow_comments !== false,
    seo_title: String(data.seo_title || '').trim(),
    seo_description: String(data.seo_description || '').trim(),
    seo_keywords: String(data.seo_keywords || '').trim(),
    canonical_url: String(data.canonical_url || '').trim(),
    og_image: String(data.og_image || '').trim(),
    robots,
    updated_at: now,
  };

  let saved;
  if (postId === null) {
    const { data: ins, error } = await supabase
      .from('posts')
      .insert({ ...rowPayload, views: 0, created_at: now })
      .select(POST_SELECT_FULL)
      .single();
    if (error) throw error;
    saved = ins;
  } else {
    const { data: upd, error } = await supabase
      .from('posts')
      .update(rowPayload)
      .eq('id', postId)
      .select(POST_SELECT_FULL)
      .single();
    if (error) throw error;
    saved = upd;
  }
  return formatPost(saved, true);
}

export default async function handler(req, res) {
  try {
    const { path, qs } = getApiPath(req);
    const method = (req.method || 'GET').toUpperCase();
    const supabase = getSupabase();

    // Auto-publish any due scheduled posts before serving reads/writes
    await promoteScheduledPosts(supabase);

    // ------------------------------------------------------------------
    // AUTH ROUTES
    // ------------------------------------------------------------------
    if (path === '/api/auth/me' && method === 'GET') {
      const user = await getCurrentUser(req, supabase);
      return sendJson(res, { authenticated: Boolean(user), user });
    }

    if (path === '/api/auth/login' && method === 'POST') {
      await ensureInitialAdmin(supabase);
      const body = await readJsonBody(req);
      const username = String(body.username || '').trim();
      const password = String(body.password || '');
      const { data: userRow } = await supabase
        .from('users')
        .select('*')
        .eq('username', username)
        .maybeSingle();
      if (!userRow || !verifyPassword(password, userRow.password_hash)) {
        return sendJson(res, { error: 'Invalid username or password.' }, 401);
      }
      const token = crypto.randomBytes(32).toString('base64url');
      const now = Date.now();
      const expiresAt = new Date(now + SESSION_TTL_HOURS * 3600 * 1000).toISOString();
      await supabase.from('sessions').insert({
        token,
        user_id: userRow.id,
        expires_at: expiresAt,
        created_at: new Date(now).toISOString(),
      });
      return sendJson(
        res,
        {
          user: {
            id: userRow.id,
            username: userRow.username,
            display_name: userRow.display_name,
            role: userRow.role,
          },
        },
        200,
        { 'Set-Cookie': buildSessionCookie(token, SESSION_TTL_HOURS * 3600) }
      );
    }

    if (path === '/api/auth/logout' && method === 'POST') {
      const cookies = parseCookies(req);
      const token = cookies.twm_admin_session;
      if (token) {
        await supabase.from('sessions').delete().eq('token', token);
      }
      return sendJson(res, { ok: true }, 200, { 'Set-Cookie': buildSessionCookie('', 0) });
    }

    // ------------------------------------------------------------------
    // PUBLIC READ ROUTES (Published posts only, edge-cached)
    // ------------------------------------------------------------------
    if (path === '/api/settings/public' && method === 'GET') {
      const st = await getSettingsMap(supabase);
      return sendJsonCached(res, {
        blog_title: st.blog_title || "Knowledge Hub & Batti Sir's Gyaan",
        blog_tagline: st.blog_tagline || 'Practical Marketing Wisdom & Guides',
        posts_per_page: Number(st.posts_per_page || 6),
        default_author: st.default_author || 'Mukesh Singh Chouhan',
      }, 60, 300);
    }

    if (path === '/api/categories' && method === 'GET') {
      const [{ data: cats }, { data: pubPosts }] = await Promise.all([
        supabase.from('categories').select('id, name, slug, description').order('name'),
        supabase.from('posts').select('category_id').eq('status', 'published'),
      ]);
      const counts = {};
      for (const p of pubPosts || []) {
        if (p.category_id) counts[p.category_id] = (counts[p.category_id] || 0) + 1;
      }
      return sendJsonCached(res, {
        categories: (cats || []).map((c) => ({ ...c, post_count: counts[c.id] || 0 })),
      }, 30, 120);
    }

    if (path === '/api/tags' && method === 'GET') {
      const { data: pubPosts } = await supabase.from('posts').select('tags').eq('status', 'published');
      const counts = {};
      for (const p of pubPosts || []) {
        for (const t of Array.isArray(p.tags) ? p.tags : []) {
          counts[t] = (counts[t] || 0) + 1;
        }
      }
      const tags = Object.entries(counts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
      return sendJsonCached(res, { tags }, 30, 120);
    }

    if (path === '/api/posts' && method === 'GET') {
      const st = await getSettingsMap(supabase);
      const defaultLimit = Math.max(1, Math.min(50, Number(st.posts_per_page || 6)));
      const page = Math.max(1, parseInt(qs.page || '1', 10) || 1);
      const limit = Math.max(1, Math.min(50, parseInt(qs.limit || String(defaultLimit), 10) || defaultLimit));
      const category = (qs.category || '').trim();
      const tag = (qs.tag || '').trim();
      const search = (qs.q || '').trim();
      const sort = (qs.sort || 'newest').trim();

      let query = supabase
        .from('posts')
        .select(POST_SELECT_LIST, { count: 'exact' })
        .eq('status', 'published');

      if (category && category !== 'all') {
        const { data: cat } = await supabase
          .from('categories')
          .select('id')
          .eq('slug', category)
          .maybeSingle();
        if (!cat) {
          return sendJson(res, {
            posts: [],
            pagination: { page: 1, limit, total: 0, total_pages: 1, has_prev: false, has_next: false },
          });
        }
        query = query.eq('category_id', cat.id);
      }

      if (tag) {
        query = query.contains('tags', [tag]);
      }

      if (search) {
        const safe = search.replace(/[%_,]/g, ' ');
        query = query.or(`title.ilike.%${safe}%,excerpt.ilike.%${safe}%`);
      }

      if (sort === 'oldest') {
        query = query.order('published_at', { ascending: true, nullsFirst: false }).order('id', { ascending: true });
      } else if (sort === 'popular') {
        query = query.order('views', { ascending: false }).order('published_at', { ascending: false });
      } else if (sort === 'title') {
        query = query.order('title', { ascending: true });
      } else if (sort === 'featured') {
        query = query.order('is_featured', { ascending: false }).order('published_at', { ascending: false });
      } else {
        query = query.order('published_at', { ascending: false, nullsFirst: false }).order('id', { ascending: false });
      }

      const from = (page - 1) * limit;
      const to = from + limit - 1;
      const { data: rows, count, error } = await query.range(from, to);
      if (error) throw error;

      const total = count || 0;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      return sendJsonCached(res, {
        posts: (rows || []).map((r) => formatPost(r, false)),
        pagination: {
          page: Math.min(page, totalPages),
          limit,
          total,
          total_pages: totalPages,
          has_prev: page > 1,
          has_next: page < totalPages,
        },
      }, 30, 120);
    }

    if (path.startsWith('/api/posts/') && method === 'GET') {
      const slug = decodeURIComponent(path.slice('/api/posts/'.length)).replace(/^\/+|\/+$/g, '');
      const { data: row, error } = await supabase
        .from('posts')
        .select(POST_SELECT_FULL)
        .eq('slug', slug)
        .eq('status', 'published')
        .maybeSingle();
      if (error || !row) return sendJson(res, { error: 'Post not found.' }, 404);

      if (qs.track !== '0') {
        const { data: newViews } = await supabase.rpc('increment_post_views', {
          target_post_id: row.id,
        });
        if (typeof newViews === 'number') row.views = newViews;
      }

      const { data: relatedRows } = await supabase
        .from('posts')
        .select(POST_SELECT_LIST)
        .eq('status', 'published')
        .neq('id', row.id)
        .order('published_at', { ascending: false })
        .limit(6);

      const related = (relatedRows || [])
        .sort((a, b) => {
          const aMatch = a.category_id === row.category_id ? 0 : 1;
          const bMatch = b.category_id === row.category_id ? 0 : 1;
          return aMatch - bMatch;
        })
        .slice(0, 3)
        .map((r) => formatPost(r, false));

      return sendJson(res, { post: formatPost(row, true), related });
    }

    // ------------------------------------------------------------------
    // PUBLIC PAGE CONTENT OVERRIDES (Text, SEO & Links)
    // ------------------------------------------------------------------
    const publicPageMatch = path.match(/^\/api\/pages\/([a-z0-9-]+)$/);
    if (publicPageMatch && method === 'GET') {
      const pageKey = publicPageMatch[1];
      const allowedPageKeys = new Set([
        'home', 'about', 'services', 'shopify', 'wordpress', 'ai-website', 'ai-seo',
        'consulting', 'course', 'corporate', 'insights', 'contact', 'privacy', 'terms', 'seo-audit',
      ]);
      if (!allowedPageKeys.has(pageKey) && !pageKey.startsWith('custom-')) {
        return sendJson(res, { error: 'Page not found.' }, 404);
      }
      const { data: row, error } = await supabase
        .from('page_content')
        .select('page_key, seo_title, seo_description, robots, canonical_url, schema_json, blocks, updated_at')
        .eq('page_key', pageKey)
        .maybeSingle();
      if (error) {
        // Gracefully fall back if newer SEO columns aren't migrated yet
        const { data: fallbackRow, error: fbErr } = await supabase
          .from('page_content')
          .select('page_key, seo_title, seo_description, blocks, updated_at')
          .eq('page_key', pageKey)
          .maybeSingle();
        if (fbErr) {
          return sendJson(res, { page: null }, 200, {
            'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=30',
          });
        }
        return sendJson(res, { page: fallbackRow || null }, 200, {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
        });
      }
      return sendJson(res, { page: row || null }, 200, {
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
      });
    }

    // ------------------------------------------------------------------
    // PUBLIC ACTIVE REDIRECTS (Client-side fallback for existing HTML pages)
    // ------------------------------------------------------------------
    if (path === '/api/redirects/public' && method === 'GET') {
      const { data: rows, error } = await supabase
        .from('redirects')
        .select('from_path, to_url, status_code')
        .eq('is_active', true)
        .limit(500);
      if (error) {
        return sendJson(res, { redirects: [] }, 200, {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
        });
      }
      return sendJson(res, { redirects: rows || [] }, 200, {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      });
    }

    // ------------------------------------------------------------------
    // PUBLIC FREE SEO AUDIT ANALYSER (SSRF-safe on-page & technical check)
    // ------------------------------------------------------------------
    if (path === '/api/seo-audit' && method === 'POST') {
      const body = await readJsonBody(req);
      let rawUrl = String(body.url || '').trim();
      if (!rawUrl) return sendJson(res, { error: 'Please enter a website URL.' }, 400);
      if (!/^https?:\/\//i.test(rawUrl)) rawUrl = `https://${rawUrl}`;

      let parsed;
      try {
        parsed = new URL(rawUrl);
      } catch {
        return sendJson(res, { error: 'Please enter a valid website URL (e.g. https://example.com).' }, 400);
      }
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return sendJson(res, { error: 'Only http:// and https:// URLs are supported.' }, 400);
      }

      const isPrivateIp = (ip) => {
        if (!ip) return true;
        if (net.isIPv4(ip)) {
          const [a, b] = ip.split('.').map(Number);
          return (
            a === 0 || a === 10 || a === 127 ||
            (a === 169 && b === 254) ||
            (a === 172 && b >= 16 && b <= 31) ||
            (a === 192 && b === 168) ||
            a >= 224
          );
        }
        const low = ip.toLowerCase();
        return low === '::1' || low.startsWith('fc') || low.startsWith('fd') || low.startsWith('fe80');
      };

      const hostname = parsed.hostname.toLowerCase();
      if (
        hostname === 'localhost' ||
        hostname.endsWith('.localhost') ||
        hostname.endsWith('.local') ||
        hostname.endsWith('.internal') ||
        (net.isIP(hostname) && isPrivateIp(hostname))
      ) {
        return sendJson(res, { error: 'Private or local addresses cannot be audited.' }, 400);
      }

      try {
        const records = await dns.lookup(hostname, { all: true });
        if (!records.length || records.some((r) => isPrivateIp(r.address))) {
          return sendJson(res, { error: 'Target domain resolves to a restricted address.' }, 400);
        }
      } catch {
        return sendJson(res, { error: `Could not resolve domain "${hostname}". Please check the URL.` }, 400);
      }

      const fetchWithTimeout = async (targetUrl, timeoutMs = 9000) => {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
          return await fetch(targetUrl, {
            method: 'GET',
            redirect: 'follow',
            signal: ctrl.signal,
            headers: {
              'User-Agent': 'Mozilla/5.0 (compatible; ThinkWithM-SEO-Audit/1.0; +https://www.thinkwithm.com)',
              Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
            },
          });
        } finally {
          clearTimeout(timer);
        }
      };

      const t0 = Date.now();
      let response;
      let html = '';
      try {
        response = await fetchWithTimeout(parsed.toString(), 10000);
        html = await response.text();
      } catch (err) {
        return sendJson(res, {
          error: err.name === 'AbortError'
            ? 'The website took too long to respond (timed out after 10s).'
            : 'Could not reach that website. Please verify it is live and publicly accessible.',
        }, 502);
      }
      const loadMs = Date.now() - t0;
      const finalUrl = response.url || parsed.toString();
      const origin = new URL(finalUrl).origin;

      // Helper regex extractors
      const getMeta = (nameOrProp) => {
        const re = new RegExp(
          `<meta[^>]+(?:name|property)=["']${nameOrProp}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["']${nameOrProp}["']`,
          'i'
        );
        const m = html.match(re);
        return m ? (m[1] ?? m[2] ?? '').trim() : '';
      };

      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';
      const metaDesc = getMeta('description');
      const robotsMeta = getMeta('robots');
      const viewport = getMeta('viewport');
      const ogTitle = getMeta('og:title');
      const ogDesc = getMeta('og:description');
      const ogImage = getMeta('og:image');
      const twitterCard = getMeta('twitter:card');
      const canonMatch = html.match(/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']*)["']|<link[^>]+href=["']([^"']*)["'][^>]+rel=["']canonical["']/i);
      const canonical = canonMatch ? (canonMatch[1] ?? canonMatch[2] ?? '').trim() : '';
      const htmlLangMatch = html.match(/<html[^>]+lang=["']([^"']+)["']/i);
      const htmlLang = htmlLangMatch ? htmlLangMatch[1].trim() : '';

      const h1Matches = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => stripHtml(m[1]));
      const h2Count = (html.match(/<h2[^>]*>/gi) || []).length;
      const imgTags = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
      const missingAltCount = imgTags.filter((tag) => {
        const alt = tag.match(/\balt=["']([^"']*)["']/i);
        return !alt || !alt[1].trim();
      }).length;
      const schemaCount = (html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>/gi) || []).length;
      const linkHrefs = [...html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["']/gi)].map((m) => m[1].trim());
      let internalLinks = 0;
      let externalLinks = 0;
      for (const h of linkHrefs) {
        if (/^(mailto:|tel:|javascript:)/i.test(h)) continue;
        if (h.startsWith('/') || h.startsWith(origin) || !/^https?:\/\//i.test(h)) internalLinks += 1;
        else externalLinks += 1;
      }
      const plainText = stripHtml(html);
      const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;

      // Parallel check for robots.txt & sitemap.xml
      const [robotsOk, sitemapOk] = await Promise.all([
        fetchWithTimeout(`${origin}/robots.txt`, 4500).then((r) => r.ok).catch(() => false),
        fetchWithTimeout(`${origin}/sitemap.xml`, 4500).then((r) => r.ok).catch(() => false),
      ]);

      const checks = [];
      const addCheck = (category, name, status, weight, detail, fix) => {
        checks.push({ category, name, status, weight, detail, fix });
      };

      // Technical
      addCheck(
        'Technical',
        'HTTPS / SSL Security',
        finalUrl.startsWith('https://') ? 'pass' : 'error',
        10,
        finalUrl.startsWith('https://') ? 'Site is served securely over HTTPS.' : 'Site is not redirecting to HTTPS.',
        'Install an SSL certificate and force all HTTP traffic to redirect (301) to HTTPS.'
      );
      addCheck(
        'Technical',
        'HTTP Status Code',
        response.status >= 200 && response.status < 300 ? 'pass' : 'error',
        8,
        `Page returned HTTP ${response.status}.`,
        'Ensure your main landing pages return HTTP 200 OK without broken redirects.'
      );
      addCheck(
        'Technical',
        'Server Response Time',
        loadMs <= 1200 ? 'pass' : loadMs <= 2800 ? 'warning' : 'error',
        6,
        `Initial HTML responded in ${(loadMs / 1000).toFixed(2)}s.`,
        'Enable CDN caching, optimise server/database queries, and compress assets.'
      );
      addCheck(
        'Technical',
        'Mobile Viewport Tag',
        viewport ? 'pass' : 'error',
        8,
        viewport ? `Viewport set: ${viewport}` : 'Missing <meta name="viewport"> tag.',
        'Add <meta name="viewport" content="width=device-width, initial-scale=1.0"> inside <head>.'
      );
      addCheck(
        'Technical',
        'robots.txt File',
        robotsOk ? 'pass' : 'warning',
        4,
        robotsOk ? 'robots.txt is reachable.' : 'No robots.txt file found at the root.',
        'Add a valid /robots.txt file pointing search engines to your sitemap.'
      );
      addCheck(
        'Technical',
        'XML Sitemap',
        sitemapOk ? 'pass' : 'warning',
        5,
        sitemapOk ? 'sitemap.xml is reachable.' : 'No /sitemap.xml found.',
        'Generate an XML sitemap and submit it in Google Search Console.'
      );

      // On-Page SEO
      addCheck(
        'On-Page SEO',
        'Page Title Tag',
        !title ? 'error' : title.length >= 30 && title.length <= 65 ? 'pass' : 'warning',
        10,
        !title ? 'Missing <title> tag.' : `Title length is ${title.length} chars: "${title.slice(0, 90)}"`,
        'Write a unique, keyword-focused title between 50 and 60 characters.'
      );
      addCheck(
        'On-Page SEO',
        'Meta Description',
        !metaDesc ? 'error' : metaDesc.length >= 110 && metaDesc.length <= 165 ? 'pass' : 'warning',
        8,
        !metaDesc ? 'Missing meta description.' : `Meta description length is ${metaDesc.length} chars.`,
        'Add a compelling meta description between 140 and 160 characters to improve click-through rate.'
      );
      addCheck(
        'On-Page SEO',
        'Robots Indexing Directive',
        /noindex/i.test(robotsMeta) ? 'error' : 'pass',
        8,
        /noindex/i.test(robotsMeta)
          ? `Page blocks search indexing (${robotsMeta}).`
          : robotsMeta ? `Indexing allowed (${robotsMeta}).` : 'No blocking noindex directive found.',
        'Remove "noindex" from important public pages so Google can rank them.'
      );
      addCheck(
        'On-Page SEO',
        'Canonical URL',
        canonical ? 'pass' : 'warning',
        5,
        canonical ? `Canonical URL set: ${canonical}` : 'Missing canonical link tag.',
        'Add <link rel="canonical" href="YOUR-PREFERRED-URL" /> to prevent duplicate content issues.'
      );
      addCheck(
        'On-Page SEO',
        'H1 Main Heading',
        h1Matches.length === 1 ? 'pass' : h1Matches.length === 0 ? 'error' : 'warning',
        8,
        h1Matches.length === 0
          ? 'No <h1> heading found on the page.'
          : h1Matches.length === 1
            ? `Single H1 found: "${h1Matches[0].slice(0, 80)}"`
            : `Found ${h1Matches.length} H1 tags (recommended: exactly 1).`,
        'Use a single clear <h1> heading containing your primary topic/keyword.'
      );
      addCheck(
        'On-Page SEO',
        'H2 Subheadings Structure',
        h2Count >= 1 ? 'pass' : 'warning',
        4,
        h2Count >= 1 ? `Found ${h2Count} H2 subheading(s).` : 'No H2 subheadings found.',
        'Break long content into scannable sections using descriptive <h2> tags.'
      );
      addCheck(
        'On-Page SEO',
        'Content Depth (Word Count)',
        wordCount >= 300 ? 'pass' : wordCount >= 120 ? 'warning' : 'error',
        5,
        `Detected approximately ${wordCount} words of visible text.`,
        'Aim for 300–800+ helpful, original words on key landing pages (or confirm content is not JS-only).'
      );
      addCheck(
        'On-Page SEO',
        'HTML Language Attribute',
        htmlLang ? 'pass' : 'warning',
        2,
        htmlLang ? `Language set to "${htmlLang}".` : 'Missing lang attribute on <html>.',
        'Add lang="en" (or your site language) to the opening <html> tag.'
      );

      // Media, Links & Rich Data
      addCheck(
        'Media & Links',
        'Image Alt Attributes',
        imgTags.length === 0 || missingAltCount === 0 ? 'pass' : missingAltCount <= 2 ? 'warning' : 'error',
        4,
        imgTags.length === 0
          ? 'No <img> tags detected.'
          : missingAltCount === 0
            ? `All ${imgTags.length} images have alt text.`
            : `${missingAltCount} of ${imgTags.length} images are missing alt text.`,
        'Add descriptive alt="..." attributes to every meaningful image for accessibility and image SEO.'
      );
      addCheck(
        'Media & Links',
        'Internal & External Links',
        internalLinks >= 2 ? 'pass' : 'warning',
        3,
        `Found ${internalLinks} internal link(s) and ${externalLinks} external link(s).`,
        'Add clear internal links between your key service, blog, and contact pages.'
      );
      addCheck(
        'Social & AI SEO',
        'Open Graph / Twitter Tags',
        ogTitle && ogDesc ? 'pass' : ogTitle || ogDesc || ogImage || twitterCard ? 'warning' : 'error',
        3,
        ogTitle && ogDesc
          ? `Open Graph tags configured (${ogImage ? 'with image' : 'missing og:image'}).`
          : 'Missing complete Open Graph (og:title, og:description) tags.',
        'Add og:title, og:description, og:image, and twitter:card tags for rich social shares.'
      );
      addCheck(
        'Social & AI SEO',
        'Structured Data (JSON-LD Schema)',
        schemaCount > 0 ? 'pass' : 'warning',
        4,
        schemaCount > 0 ? `Detected ${schemaCount} JSON-LD schema block(s).` : 'No JSON-LD schema markup found.',
        'Add Organization, WebPage, Service, or FAQ JSON-LD schema to boost visibility in Google & AI search.'
      );

      let totalWeight = 0;
      let earnedWeight = 0;
      let errorsCount = 0;
      let warningsCount = 0;
      let passedCount = 0;
      for (const c of checks) {
        totalWeight += c.weight;
        if (c.status === 'pass') {
          earnedWeight += c.weight;
          passedCount += 1;
        } else if (c.status === 'warning') {
          earnedWeight += c.weight * 0.5;
          warningsCount += 1;
        } else {
          errorsCount += 1;
        }
      }
      const score = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;

      return sendJson(res, {
        url: finalUrl,
        domain: hostname,
        audited_at: utcNowIso(),
        load_ms: loadMs,
        score,
        errors_count: errorsCount,
        warnings_count: warningsCount,
        passed_count: passedCount,
        total_checks: checks.length,
        checks,
      });
    }

    // ------------------------------------------------------------------
    // PUBLIC EMAIL LEAD CAPTURE (Free SEO Audit PDF Download Gate)
    // ------------------------------------------------------------------
    if (path === '/api/email-leads' && method === 'POST') {
      const body = await readJsonBody(req);
      const email = String(body.email || '').trim().toLowerCase().slice(0, 200);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return sendJson(res, { error: 'Please enter a valid email address.' }, 400);
      }
      const website_url = String(body.website_url || '').trim().slice(0, 500);
      const seo_score = Math.max(0, Math.min(100, parseInt(body.seo_score, 10) || 0));
      const errors_count = Math.max(0, parseInt(body.errors_count, 10) || 0);
      const warnings_count = Math.max(0, parseInt(body.warnings_count, 10) || 0);
      const passed_count = Math.max(0, parseInt(body.passed_count, 10) || 0);
      const source = String(body.source || 'seo-audit').trim().slice(0, 60);
      const report_json =
        body.report_json && typeof body.report_json === 'object' && Array.isArray(body.report_json.checks)
          ? {
              url: String(body.report_json.url || website_url).slice(0, 500),
              domain: String(body.report_json.domain || '').slice(0, 200),
              audited_at: String(body.report_json.audited_at || utcNowIso()).slice(0, 60),
              load_ms: Number(body.report_json.load_ms) || 0,
              score: seo_score,
              errors_count,
              warnings_count,
              passed_count,
              total_checks: body.report_json.checks.length,
              checks: body.report_json.checks.slice(0, 40).map((c) => ({
                category: String(c.category || '').slice(0, 60),
                name: String(c.name || '').slice(0, 120),
                status: ['pass', 'warning', 'error'].includes(c.status) ? c.status : 'warning',
                weight: Number(c.weight) || 0,
                detail: String(c.detail || '').slice(0, 500),
                fix: String(c.fix || '').slice(0, 500),
              })),
            }
          : null;

      let saved = null;
      let insertRes = await supabase
        .from('email_leads')
        .insert({
          email,
          website_url,
          seo_score,
          errors_count,
          warnings_count,
          passed_count,
          source,
          report_json,
          created_at: utcNowIso(),
        })
        .select('id')
        .single();
      if (insertRes.error) {
        // Gracefully fall back if report_json column hasn't been added yet
        insertRes = await supabase
          .from('email_leads')
          .insert({
            email,
            website_url,
            seo_score,
            errors_count,
            warnings_count,
            passed_count,
            source,
            created_at: utcNowIso(),
          })
          .select('id')
          .single();
        if (insertRes.error) throw insertRes.error;
      }
      saved = insertRes.data;
      return sendJson(res, { ok: true, id: saved?.id }, 201);
    }

    // ------------------------------------------------------------------
    // PUBLIC ENQUIRY SUBMISSION (Saves to Supabase + Sends via Resend)
    // ------------------------------------------------------------------
    if (path === '/api/enquiries' && method === 'POST') {
      const body = await readJsonBody(req);
      // Silent honeypot drop for bots
      if (String(body.company_website_field || '').trim()) {
        return sendJson(res, { ok: true }, 200);
      }

      const full_name = String(body.full_name || '').trim();
      const email = String(body.email || '').trim();
      const phone = String(body.phone || '').trim();
      const organisation_or_role = String(body.organisation_or_role || '').trim();
      const goal = String(body.goal || '').trim();
      const page_url = String(body.page_url || '').trim().slice(0, 200);
      const validJourneys = new Set(['consulting', 'services', 'student', 'corporate']);
      const journey = validJourneys.has(body.journey) ? body.journey : 'consulting';

      if (full_name.length < 2) return sendJson(res, { error: 'Please enter your full name.' }, 400);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return sendJson(res, { error: 'Please enter a valid email address.' }, 400);
      }
      if (phone.replace(/\D/g, '').length < 8) {
        return sendJson(res, { error: 'Please enter a valid phone or WhatsApp number.' }, 400);
      }
      if (!goal) return sendJson(res, { error: 'Please share a brief note about your objective.' }, 400);

      const journeyLabels = {
        consulting: 'Business Consulting',
        services: 'Marketing Services',
        student: 'Digital Marketing Training',
        corporate: 'Corporate Training',
      };
      const trackLabel = journeyLabels[journey];
      const now = utcNowIso();

      // 1. Save to Supabase Postgres first so zero leads are ever lost
      const { data: savedRow, error: insErr } = await supabase
        .from('enquiries')
        .insert({
          journey,
          full_name,
          email,
          phone,
          organisation_or_role,
          goal,
          page_url,
          status: 'new',
          notes: '',
          email_sent: false,
          email_error: '',
          created_at: now,
          updated_at: now,
        })
        .select('id')
        .single();
      if (insErr) throw insErr;

      // 2. Send instant email notification via Resend REST API (reply_to = visitor)
      const resendKey = (process.env.RESEND_API_KEY || '').trim();
      const toRaw = (process.env.ENQUIRY_TO_EMAIL || '').trim();
      const fromEmail = (process.env.ENQUIRY_FROM_EMAIL || 'ThinkWithM Website <hello@thinkwithm.com>').trim();

      let emailSent = false;
      let emailError = '';

      if (resendKey && toRaw) {
        const recipients = toRaw.split(',').map((s) => s.trim()).filter(Boolean);
        const subject = `New ${trackLabel} Enquiry — ${full_name}`;
        const htmlBody = `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:2px solid #000000;border-radius:16px;overflow:hidden">
            <div style="background:#000000;color:#ffffff;padding:20px 24px">
              <div style="color:#FFCC00;font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase">ThinkWithM Website Enquiry</div>
              <h2 style="margin:6px 0 0;font-size:20px;color:#ffffff">${escapeHtml(trackLabel)}</h2>
            </div>
            <div style="padding:24px;font-size:14px;line-height:1.6;color:#111111">
              <table style="width:100%;border-collapse:collapse">
                <tr><td style="padding:6px 0;font-weight:bold;width:150px;color:#555">Name</td><td style="padding:6px 0">${escapeHtml(full_name)}</td></tr>
                <tr><td style="padding:6px 0;font-weight:bold;color:#555">Email</td><td style="padding:6px 0"><a href="mailto:${escapeHtml(email)}" style="color:#000;font-weight:bold">${escapeHtml(email)}</a></td></tr>
                <tr><td style="padding:6px 0;font-weight:bold;color:#555">Phone / WhatsApp</td><td style="padding:6px 0"><a href="tel:${escapeHtml(phone)}" style="color:#000;font-weight:bold">${escapeHtml(phone)}</a></td></tr>
                ${organisation_or_role ? `<tr><td style="padding:6px 0;font-weight:bold;color:#555">Role / Org</td><td style="padding:6px 0">${escapeHtml(organisation_or_role)}</td></tr>` : ''}
                ${page_url ? `<tr><td style="padding:6px 0;font-weight:bold;color:#555">Page</td><td style="padding:6px 0">${escapeHtml(page_url)}</td></tr>` : ''}
              </table>
              <div style="margin-top:16px;padding:16px;background:#F7F7F7;border-left:4px solid #FFCC00;border-radius:0 8px 8px 0">
                <div style="font-size:11px;font-weight:bold;text-transform:uppercase;color:#555;margin-bottom:6px">Objective / Message</div>
                <div style="white-space:pre-wrap">${escapeHtml(goal)}</div>
              </div>
              <p style="margin-top:18px;font-size:12px;color:#666">Hit <strong>Reply</strong> in Gmail to respond directly to ${escapeHtml(email)}.</p>
            </div>
          </div>
        `;
        const textBody = [
          `New ThinkWithM Enquiry (${trackLabel})`,
          `Name: ${full_name}`,
          `Email: ${email}`,
          `Phone / WhatsApp: ${phone}`,
          organisation_or_role ? `Role / Organisation: ${organisation_or_role}` : '',
          page_url ? `Page: ${page_url}` : '',
          '',
          `Message:`,
          goal,
        ].filter(Boolean).join('\n');

        try {
          const mailRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: fromEmail,
              to: recipients,
              reply_to: email,
              subject,
              html: htmlBody,
              text: textBody,
            }),
          });
          if (mailRes.ok) {
            emailSent = true;
          } else {
            const errTxt = await mailRes.text();
            emailError = `Resend ${mailRes.status}: ${errTxt.slice(0, 240)}`;
          }
        } catch (mailErr) {
          emailError = mailErr.message || 'Email send failed';
        }
      } else {
        emailError = 'RESEND_API_KEY or ENQUIRY_TO_EMAIL not configured.';
      }

      if (savedRow?.id) {
        await supabase
          .from('enquiries')
          .update({ email_sent: emailSent, email_error: emailError, updated_at: utcNowIso() })
          .eq('id', savedRow.id);
      }

      return sendJson(res, { ok: true, id: savedRow?.id, email_sent: emailSent }, 201);
    }

    // ------------------------------------------------------------------
    // PROTECTED ADMIN ROUTES
    // ------------------------------------------------------------------
    if (!path.startsWith('/api/admin/')) {
      return sendJson(res, { error: 'Endpoint not found.' }, 404);
    }

    const user = await getCurrentUser(req, supabase);
    if (!user) return sendJson(res, { error: 'Authentication required.' }, 401);

    // Dashboard
    if (path === '/api/admin/dashboard' && method === 'GET') {
      const [
        { count: total },
        { count: published },
        { count: scheduled },
        { count: drafts },
        { count: catCount },
        { count: mediaCount },
        { data: viewRows },
        { data: upcoming },
        { data: recent },
        { data: cats },
        { data: postCats },
      ] = await Promise.all([
        supabase.from('posts').select('id', { count: 'exact', head: true }),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'published'),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'scheduled'),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
        supabase.from('categories').select('id', { count: 'exact', head: true }),
        supabase.from('media').select('id', { count: 'exact', head: true }),
        supabase.from('posts').select('views'),
        supabase
          .from('posts')
          .select(POST_SELECT_LIST)
          .eq('status', 'scheduled')
          .order('scheduled_at', { ascending: true })
          .limit(6),
        supabase
          .from('posts')
          .select(POST_SELECT_LIST)
          .order('updated_at', { ascending: false })
          .limit(6),
        supabase.from('categories').select('id, name, slug').order('name'),
        supabase.from('posts').select('category_id'),
      ]);

      const totalViews = (viewRows || []).reduce((acc, r) => acc + Number(r.views || 0), 0);
      const catCounts = {};
      for (const p of postCats || []) {
        if (p.category_id) catCounts[p.category_id] = (catCounts[p.category_id] || 0) + 1;
      }
      const byCategory = (cats || [])
        .map((c) => ({ name: c.name, slug: c.slug, count: catCounts[c.id] || 0 }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

      return sendJson(res, {
        stats: {
          total_posts: total || 0,
          published: published || 0,
          scheduled: scheduled || 0,
          drafts: drafts || 0,
          total_views: totalViews,
          categories: catCount || 0,
          media: mediaCount || 0,
        },
        upcoming_scheduled: (upcoming || []).map((r) => formatPost(r, false)),
        recent_posts: (recent || []).map((r) => formatPost(r, false)),
        by_category: byCategory,
      });
    }

    // Admin Posts List
    if (path === '/api/admin/posts' && method === 'GET') {
      const page = Math.max(1, parseInt(qs.page || '1', 10) || 1);
      const limit = Math.max(1, Math.min(100, parseInt(qs.limit || '10', 10) || 10));
      const status = (qs.status || 'all').trim();
      const category = (qs.category || '').trim();
      const tag = (qs.tag || '').trim();
      const search = (qs.q || '').trim();
      const sort = (qs.sort || 'updated').trim();

      const [{ count: cAll }, { count: cPub }, { count: cSched }, { count: cDraft }] = await Promise.all([
        supabase.from('posts').select('id', { count: 'exact', head: true }),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'published'),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'scheduled'),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
      ]);

      let query = supabase.from('posts').select(POST_SELECT_LIST, { count: 'exact' });
      if (ALLOWED_STATUSES.has(status)) query = query.eq('status', status);
      if (category && category !== 'all') {
        const { data: cat } = await supabase.from('categories').select('id').eq('slug', category).maybeSingle();
        if (!cat) {
          return sendJson(res, {
            posts: [],
            counts: { all: cAll || 0, published: cPub || 0, scheduled: cSched || 0, draft: cDraft || 0 },
            pagination: { page: 1, limit, total: 0, total_pages: 1, has_prev: false, has_next: false },
          });
        }
        query = query.eq('category_id', cat.id);
      }
      if (tag) query = query.contains('tags', [tag]);
      if (search) {
        const safe = search.replace(/[%_,]/g, ' ');
        query = query.or(`title.ilike.%${safe}%,slug.ilike.%${safe}%,excerpt.ilike.%${safe}%`);
      }

      if (sort === 'newest') {
        query = query.order('published_at', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false });
      } else if (sort === 'scheduled') {
        query = query.order('scheduled_at', { ascending: true, nullsFirst: false });
      } else if (sort === 'views') {
        query = query.order('views', { ascending: false });
      } else if (sort === 'title') {
        query = query.order('title', { ascending: true });
      } else {
        query = query.order('updated_at', { ascending: false }).order('id', { ascending: false });
      }

      const from = (page - 1) * limit;
      const to = from + limit - 1;
      const { data: rows, count, error } = await query.range(from, to);
      if (error) throw error;
      const total = count || 0;
      const totalPages = Math.max(1, Math.ceil(total / limit));

      return sendJson(res, {
        posts: (rows || []).map((r) => formatPost(r, false)),
        counts: { all: cAll || 0, published: cPub || 0, scheduled: cSched || 0, draft: cDraft || 0 },
        pagination: {
          page: Math.min(page, totalPages),
          limit,
          total,
          total_pages: totalPages,
          has_prev: page > 1,
          has_next: page < totalPages,
        },
      });
    }

    // Create Post
    if (path === '/api/admin/posts' && method === 'POST') {
      const body = await readJsonBody(req);
      const post = await upsertPost(supabase, body, null);
      return sendJson(res, { post }, 201);
    }

    // Bulk Post Actions
    if (path === '/api/admin/posts/bulk' && method === 'POST') {
      const body = await readJsonBody(req);
      const action = String(body.action || '').trim();
      const ids = (Array.isArray(body.ids) ? body.ids : []).map(Number).filter(Number.isFinite);
      if (!ids.length) return sendJson(res, { error: 'No posts selected.' }, 400);
      const now = utcNowIso();
      if (action === 'publish') {
        for (const id of ids) {
          const { data: cur } = await supabase.from('posts').select('published_at').eq('id', id).maybeSingle();
          await supabase
            .from('posts')
            .update({
              status: 'published',
              published_at: cur?.published_at || now,
              scheduled_at: null,
              updated_at: now,
            })
            .eq('id', id);
        }
      } else if (action === 'draft') {
        await supabase
          .from('posts')
          .update({ status: 'draft', scheduled_at: null, updated_at: now })
          .in('id', ids);
      } else if (action === 'delete') {
        await supabase.from('posts').delete().in('id', ids);
      } else {
        return sendJson(res, { error: 'Unsupported bulk action.' }, 400);
      }
      return sendJson(res, { ok: true, affected: ids.length });
    }

    // Duplicate Post
    const dupMatch = path.match(/^\/api\/admin\/posts\/(\d+)\/duplicate$/);
    if (dupMatch && method === 'POST') {
      const srcId = Number(dupMatch[1]);
      const { data: src } = await supabase.from('posts').select('*').eq('id', srcId).maybeSingle();
      if (!src) return sendJson(res, { error: 'Post not found.' }, 404);
      const now = utcNowIso();
      const newSlug = await uniqueSlug(supabase, `${src.slug}-copy`);
      const { data: ins, error } = await supabase
        .from('posts')
        .insert({
          title: `${src.title} (Copy)`,
          slug: newSlug,
          excerpt: src.excerpt,
          content_html: src.content_html,
          status: 'draft',
          scheduled_at: null,
          published_at: null,
          category_id: src.category_id,
          tags: src.tags,
          takeaways: src.takeaways,
          author: src.author,
          read_time: src.read_time,
          featured_image: src.featured_image,
          featured_image_alt: src.featured_image_alt,
          is_featured: false,
          allow_comments: src.allow_comments,
          seo_title: src.seo_title,
          seo_description: src.seo_description,
          seo_keywords: src.seo_keywords,
          canonical_url: src.canonical_url,
          og_image: src.og_image,
          robots: src.robots,
          views: 0,
          created_at: now,
          updated_at: now,
        })
        .select(POST_SELECT_FULL)
        .single();
      if (error) throw error;
      return sendJson(res, { post: formatPost(ins, true) }, 201);
    }

    // Single Post GET / PUT / PATCH / DELETE
    const postMatch = path.match(/^\/api\/admin\/posts\/(\d+)$/);
    if (postMatch) {
      const postId = Number(postMatch[1]);
      if (method === 'GET') {
        const { data: row } = await supabase.from('posts').select(POST_SELECT_FULL).eq('id', postId).maybeSingle();
        if (!row) return sendJson(res, { error: 'Post not found.' }, 404);
        return sendJson(res, { post: formatPost(row, true) });
      }
      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const post = await upsertPost(supabase, body, postId);
        return sendJson(res, { post });
      }
      if (method === 'PATCH') {
        const body = await readJsonBody(req);
        const { data: cur } = await supabase.from('posts').select('*').eq('id', postId).maybeSingle();
        if (!cur) return sendJson(res, { error: 'Post not found.' }, 404);
        const now = utcNowIso();
        const updates = { updated_at: now };
        if ('is_featured' in body) updates.is_featured = Boolean(body.is_featured);
        if ('status' in body && ALLOWED_STATUSES.has(body.status)) {
          updates.status = body.status;
          if (body.status === 'published') {
            updates.published_at = cur.published_at || now;
            updates.scheduled_at = null;
          } else if (body.status === 'draft') {
            updates.scheduled_at = null;
          } else if (body.status === 'scheduled' && body.scheduled_at) {
            updates.scheduled_at = parseIsoToUtc(body.scheduled_at);
          }
        }
        const { data: upd, error } = await supabase
          .from('posts')
          .update(updates)
          .eq('id', postId)
          .select(POST_SELECT_LIST)
          .single();
        if (error) throw error;
        return sendJson(res, { post: formatPost(upd, false) });
      }
      if (method === 'DELETE') {
        const { error } = await supabase.from('posts').delete().eq('id', postId);
        if (error) throw error;
        return sendJson(res, { ok: true });
      }
    }

    // Categories CRUD
    if (path === '/api/admin/categories' && method === 'GET') {
      const [{ data: cats }, { data: postCats }] = await Promise.all([
        supabase.from('categories').select('*').order('name'),
        supabase.from('posts').select('category_id'),
      ]);
      const counts = {};
      for (const p of postCats || []) {
        if (p.category_id) counts[p.category_id] = (counts[p.category_id] || 0) + 1;
      }
      return sendJson(res, {
        categories: (cats || []).map((c) => ({ ...c, post_count: counts[c.id] || 0 })),
      });
    }
    if (path === '/api/admin/categories' && method === 'POST') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      if (!name) return sendJson(res, { error: 'Category name is required.' }, 400);
      const slug = slugify(body.slug || name);
      const description = String(body.description || '').trim();
      const { data: cat, error } = await supabase
        .from('categories')
        .insert({ name, slug, description, created_at: utcNowIso() })
        .select('*')
        .single();
      if (error) {
        return sendJson(res, { error: 'A category with this name or slug already exists.' }, 409);
      }
      return sendJson(res, { category: { ...cat, post_count: 0 } }, 201);
    }
    const catMatch = path.match(/^\/api\/admin\/categories\/(\d+)$/);
    if (catMatch) {
      const cid = Number(catMatch[1]);
      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const name = String(body.name || '').trim();
        if (!name) return sendJson(res, { error: 'Category name is required.' }, 400);
        const slug = slugify(body.slug || name);
        const description = String(body.description || '').trim();
        const { data: cat, error } = await supabase
          .from('categories')
          .update({ name, slug, description })
          .eq('id', cid)
          .select('*')
          .single();
        if (error) return sendJson(res, { error: 'Another category already uses this name or slug.' }, 409);
        const { count } = await supabase.from('posts').select('id', { count: 'exact', head: true }).eq('category_id', cid);
        return sendJson(res, { category: { ...cat, post_count: count || 0 } });
      }
      if (method === 'DELETE') {
        await supabase.from('categories').delete().eq('id', cid);
        return sendJson(res, { ok: true });
      }
    }

    // Tags Management
    if (path === '/api/admin/tags' && method === 'GET') {
      const { data: posts } = await supabase.from('posts').select('status, tags');
      const map = {};
      for (const p of posts || []) {
        for (const t of Array.isArray(p.tags) ? p.tags : []) {
          if (!map[t]) map[t] = { name: t, total: 0, published: 0, scheduled: 0, draft: 0 };
          map[t].total += 1;
          if (map[t][p.status] !== undefined) map[t][p.status] += 1;
        }
      }
      const tags = Object.values(map).sort(
        (a, b) => b.total - a.total || a.name.toLowerCase().localeCompare(b.name.toLowerCase())
      );
      return sendJson(res, { tags });
    }
    if (path === '/api/admin/tags/rename' && method === 'POST') {
      const body = await readJsonBody(req);
      const oldName = String(body.old_name || '').trim();
      const newName = String(body.new_name || '').trim();
      if (!oldName || !newName) return sendJson(res, { error: 'Both old and new tag names are required.' }, 400);
      const { data: posts } = await supabase.from('posts').select('id, tags');
      let updated = 0;
      for (const p of posts || []) {
        const list = Array.isArray(p.tags) ? p.tags : [];
        if (list.some((t) => t.toLowerCase() === oldName.toLowerCase())) {
          const next = normalizeList(list.map((t) => (t.toLowerCase() === oldName.toLowerCase() ? newName : t)));
          await supabase.from('posts').update({ tags: next }).eq('id', p.id);
          updated += 1;
        }
      }
      return sendJson(res, { ok: true, updated_posts: updated });
    }
    if (path === '/api/admin/tags/delete' && method === 'POST') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      if (!name) return sendJson(res, { error: 'Tag name is required.' }, 400);
      const { data: posts } = await supabase.from('posts').select('id, tags');
      let updated = 0;
      for (const p of posts || []) {
        const list = Array.isArray(p.tags) ? p.tags : [];
        const next = list.filter((t) => t.toLowerCase() !== name.toLowerCase());
        if (next.length !== list.length) {
          await supabase.from('posts').update({ tags: next }).eq('id', p.id);
          updated += 1;
        }
      }
      return sendJson(res, { ok: true, updated_posts: updated });
    }

    // Media Library (Supabase Storage)
    if (path === '/api/admin/media' && method === 'GET') {
      let query = supabase.from('media').select('*').order('created_at', { ascending: false });
      if (qs.q) {
        const safe = qs.q.replace(/[%_,]/g, ' ');
        query = query.or(`original_name.ilike.%${safe}%,alt_text.ilike.%${safe}%`);
      }
      const { data: media, error } = await query;
      if (error) throw error;
      return sendJson(res, { media: media || [] });
    }
    if (path === '/api/admin/media' && method === 'POST') {
      const body = await readJsonBody(req);
      const originalName = String(body.filename || 'image.png').slice(0, 180);
      const altText = String(body.alt_text || '').trim();
      let b64 = String(body.data_base64 || '');
      let mimeType = String(body.mime_type || '');
      if (b64.startsWith('data:') && b64.includes(',')) {
        const [hdr, payload] = b64.split(',', 2);
        const m = hdr.match(/^data:([^;]+);/);
        if (m) mimeType = m[1];
        b64 = payload;
      }
      const buffer = Buffer.from(b64, 'base64');
      if (!buffer.length) return sendJson(res, { error: 'No image data received.' }, 400);
      if (buffer.length > MAX_UPLOAD_BYTES) return sendJson(res, { error: 'Image exceeds 10 MB limit.' }, 400);

      const ext = extFromFilenameOrMime(originalName, mimeType);
      if (!ext) return sendJson(res, { error: 'Allowed formats: PNG, JPG, WEBP, GIF, SVG.' }, 400);
      const contentType = mimeType && mimeType.startsWith('image/') ? mimeType : mimeFromExt(ext);
      const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const filename = `${datePrefix}-${crypto.randomBytes(5).toString('hex')}${ext}`;
      const bucket = getBucketName();

      const { error: upErr } = await supabase.storage
        .from(bucket)
        .upload(filename, buffer, { contentType, upsert: false });
      if (upErr) throw upErr;

      const { data: pub } = supabase.storage.from(bucket).getPublicUrl(filename);
      const { data: mediaRow, error: dbErr } = await supabase
        .from('media')
        .insert({
          filename,
          original_name: originalName,
          mime_type: contentType,
          size_bytes: buffer.length,
          url: pub.publicUrl,
          alt_text: altText,
          created_at: utcNowIso(),
        })
        .select('*')
        .single();
      if (dbErr) throw dbErr;
      return sendJson(res, { media: mediaRow }, 201);
    }
    const mediaMatch = path.match(/^\/api\/admin\/media\/(\d+)$/);
    if (mediaMatch) {
      const mid = Number(mediaMatch[1]);
      if (method === 'PUT') {
        const body = await readJsonBody(req);
        const { data: mediaRow, error } = await supabase
          .from('media')
          .update({ alt_text: String(body.alt_text || '').trim() })
          .eq('id', mid)
          .select('*')
          .single();
        if (error) return sendJson(res, { error: 'Media not found.' }, 404);
        return sendJson(res, { media: mediaRow });
      }
      if (method === 'DELETE') {
        const { data: mediaRow } = await supabase.from('media').select('*').eq('id', mid).maybeSingle();
        if (!mediaRow) return sendJson(res, { error: 'Media not found.' }, 404);
        await supabase.storage.from(getBucketName()).remove([mediaRow.filename]);
        await supabase.from('media').delete().eq('id', mid);
        return sendJson(res, { ok: true });
      }
    }

    // Settings
    if (path === '/api/admin/settings' && method === 'GET') {
      return sendJson(res, { settings: await getSettingsMap(supabase) });
    }
    if (path === '/api/admin/settings' && method === 'PUT') {
      const body = await readJsonBody(req);
      const allowed = new Set(['blog_title', 'blog_tagline', 'posts_per_page', 'default_author', 'site_url']);
      for (const [k, v] of Object.entries(body)) {
        if (!allowed.has(k)) continue;
        const val =
          k === 'posts_per_page'
            ? String(Math.max(1, Math.min(50, parseInt(v, 10) || 6)))
            : String(v ?? '').trim();
        await supabase.from('settings').upsert({ key: k, value: val }, { onConflict: 'key' });
      }
      return sendJson(res, { settings: await getSettingsMap(supabase) });
    }

    // Password Change
    if (path === '/api/admin/password' && method === 'POST') {
      const body = await readJsonBody(req);
      const currentPw = String(body.current_password || '');
      const newPw = String(body.new_password || '');
      if (newPw.length < 8) return sendJson(res, { error: 'New password must be at least 8 characters long.' }, 400);
      const { data: uRow } = await supabase.from('users').select('*').eq('id', user.id).single();
      if (!uRow || !verifyPassword(currentPw, uRow.password_hash)) {
        return sendJson(res, { error: 'Current password is incorrect.' }, 403);
      }
      await supabase.from('users').update({ password_hash: hashPassword(newPw) }).eq('id', user.id);
      return sendJson(res, { ok: true });
    }

    // Export Backup JSON
    if (path === '/api/admin/export' && method === 'GET') {
      const [{ data: categories }, { data: postRows }, settings] = await Promise.all([
        supabase.from('categories').select('*').order('id'),
        supabase.from('posts').select(POST_SELECT_FULL).order('id'),
        getSettingsMap(supabase),
      ]);
      const payload = {
        exported_at: utcNowIso(),
        settings,
        categories: categories || [],
        posts: (postRows || []).map((r) => formatPost(r, true)),
      };
      return sendJson(res, payload, 200, {
        'Content-Disposition': 'attachment; filename="thinkwithm-blog-backup.json"',
      });
    }

    // Import Backup JSON
    if (path === '/api/admin/import' && method === 'POST') {
      const body = await readJsonBody(req);
      const catsIn = Array.isArray(body.categories) ? body.categories : [];
      const postsIn = Array.isArray(body.posts) ? body.posts : [];
      const now = utcNowIso();

      for (const c of catsIn) {
        const name = String(c.name || '').trim();
        if (!name) continue;
        const slug = slugify(c.slug || name);
        await supabase
          .from('categories')
          .upsert({ name, slug, description: String(c.description || ''), created_at: now }, { onConflict: 'slug', ignoreDuplicates: true });
      }
      const { data: allCats } = await supabase.from('categories').select('id, slug');
      const catSlugToId = {};
      for (const c of allCats || []) catSlugToId[c.slug] = c.id;

      let imported = 0;
      for (const p of postsIn) {
        if (!String(p.title || '').trim()) continue;
        const catId = catSlugToId[slugify(p.category_slug || p.category_name || '')] || null;
        await upsertPost(supabase, { ...p, category_id: catId }, null);
        imported += 1;
      }
      return sendJson(res, { ok: true, imported_posts: imported });
    }

    // ------------------------------------------------------------------
    // ADMIN ENQUIRIES / LEADS ROUTES
    // ------------------------------------------------------------------
    if (path === '/api/admin/enquiries' && method === 'GET') {
      const status = (qs.status || 'all').trim();
      const search = (qs.q || '').trim();
      const page = Math.max(1, parseInt(qs.page || '1', 10) || 1);
      const limit = Math.max(1, Math.min(100, parseInt(qs.limit || '20', 10) || 20));

      const [{ count: cAll }, { count: cNew }, { count: cContacted }, { count: cClosed }] = await Promise.all([
        supabase.from('enquiries').select('id', { count: 'exact', head: true }),
        supabase.from('enquiries').select('id', { count: 'exact', head: true }).eq('status', 'new'),
        supabase.from('enquiries').select('id', { count: 'exact', head: true }).eq('status', 'contacted'),
        supabase.from('enquiries').select('id', { count: 'exact', head: true }).eq('status', 'closed'),
      ]);

      let query = supabase.from('enquiries').select('*', { count: 'exact' });
      if (['new', 'contacted', 'closed'].includes(status)) query = query.eq('status', status);
      if (search) {
        const safe = search.replace(/[%_,]/g, ' ');
        query = query.or(`full_name.ilike.%${safe}%,email.ilike.%${safe}%,phone.ilike.%${safe}%,goal.ilike.%${safe}%`);
      }
      query = query.order('created_at', { ascending: false });
      const from = (page - 1) * limit;
      const to = from + limit - 1;
      const { data: rows, count, error } = await query.range(from, to);
      if (error) throw error;
      const total = count || 0;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      return sendJson(res, {
        enquiries: rows || [],
        counts: { all: cAll || 0, new: cNew || 0, contacted: cContacted || 0, closed: cClosed || 0 },
        pagination: {
          page: Math.min(page, totalPages),
          limit,
          total,
          total_pages: totalPages,
          has_prev: page > 1,
          has_next: page < totalPages,
        },
      });
    }

    if (path === '/api/admin/enquiries/export' && method === 'GET') {
      const { data: rows, error } = await supabase
        .from('enquiries')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      const csvEsc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const header = ['ID', 'Date', 'Track', 'Name', 'Email', 'Phone', 'Role/Org', 'Page', 'Status', 'Email Sent', 'Message', 'Notes'];
      const lines = [
        header.join(','),
        ...(rows || []).map((r) =>
          [
            r.id, r.created_at, r.journey, r.full_name, r.email, r.phone,
            r.organisation_or_role, r.page_url, r.status, r.email_sent ? 'Yes' : 'No',
            r.goal, r.notes,
          ].map(csvEsc).join(',')
        ),
      ];
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="thinkwithm-enquiries.csv"');
      res.end(lines.join('\n'));
      return;
    }

    const enqMatch = path.match(/^\/api\/admin\/enquiries\/(\d+)$/);
    if (enqMatch) {
      const eid = Number(enqMatch[1]);
      if (method === 'PATCH') {
        const body = await readJsonBody(req);
        const updates = { updated_at: utcNowIso() };
        if (['new', 'contacted', 'closed'].includes(body.status)) updates.status = body.status;
        if ('notes' in body) updates.notes = String(body.notes || '').trim();
        const { data: row, error } = await supabase
          .from('enquiries')
          .update(updates)
          .eq('id', eid)
          .select('*')
          .single();
        if (error) return sendJson(res, { error: 'Enquiry not found.' }, 404);
        return sendJson(res, { enquiry: row });
      }
      if (method === 'DELETE') {
        const { error } = await supabase.from('enquiries').delete().eq('id', eid);
        if (error) throw error;
        return sendJson(res, { ok: true });
      }
    }

    // ------------------------------------------------------------------
    // ADMIN PAGE CONTENT ROUTES (Text, SEO & Links)
    // ------------------------------------------------------------------
    const allowedAdminPageKeys = new Set([
      'home', 'about', 'services', 'shopify', 'wordpress', 'ai-website', 'ai-seo',
      'consulting', 'course', 'corporate', 'insights', 'contact', 'privacy', 'terms', 'seo-audit',
    ]);
    const defaultPagePaths = {
      home: '/',
      about: '/about.html',
      services: '/services.html',
      shopify: '/shopify-website-development.html',
      wordpress: '/wordpress-website-development.html',
      'ai-website': '/ai-website-development.html',
      'ai-seo': '/ai-seo.html',
      consulting: '/consulting.html',
      course: '/course.html',
      corporate: '/corporate.html',
      'seo-audit': '/free-seo-audit.html',
      insights: '/insights',
      contact: '/contact.html',
      privacy: '/privacy.html',
      terms: '/terms.html',
    };
    const normalizeSlugPath = (raw) => {
      let s = String(raw || '').trim().toLowerCase();
      if (!s) return '';
      s = s.split('?')[0].split('#')[0];
      s = s.replace(/[^a-z0-9/_\-.]/g, '-').replace(/-+/g, '-').replace(/\/+/g, '/');
      if (!s.startsWith('/')) s = `/${s}`;
      if (s.length > 1 && s.endsWith('/')) s = s.slice(0, -1);
      return s;
    };
    const getPageSlugsMap = async () => {
      try {
        const st = await getSettingsMap(supabase);
        return st.page_slugs ? (JSON.parse(st.page_slugs) || {}) : {};
      } catch {
        return {};
      }
    };
    const sanitizePageHref = (raw) => {
      const v = String(raw ?? '').trim();
      if (!v) return '';
      if (/^(javascript|vbscript|data):/i.test(v)) return '#';
      return v.slice(0, 500);
    };

    const getCustomPagesList = async () => {
      try {
        const st = await getSettingsMap(supabase);
        const list = st.custom_pages ? JSON.parse(st.custom_pages) : [];
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    };

    if (path === '/api/admin/pages' && method === 'GET') {
      const [{ data: rows, error }, slugMap, customPages] = await Promise.all([
        supabase
          .from('page_content')
          .select('page_key, seo_title, seo_description, robots, canonical_url, schema_json, blocks, updated_by, updated_at')
          .order('updated_at', { ascending: false }),
        getPageSlugsMap(),
        getCustomPagesList(),
      ]);
      if (error) throw error;
      const summary = (rows || []).map((r) => ({
        page_key: r.page_key,
        seo_title: r.seo_title,
        seo_description: r.seo_description,
        robots: r.robots || 'index, follow',
        canonical_url: r.canonical_url || '',
        has_schema: Boolean(r.schema_json && String(r.schema_json).trim()),
        custom_slug: slugMap[r.page_key] || '',
        block_count: Array.isArray(r.blocks) ? r.blocks.length : 0,
        updated_by: r.updated_by || '',
        updated_at: r.updated_at,
      }));
      return sendJson(res, { pages: summary, slugs: slugMap, custom_pages: customPages });
    }

    const dupPageMatch = path.match(/^\/api\/admin\/pages\/([a-z0-9-]+)\/duplicate$/);
    if (dupPageMatch && method === 'POST') {
      const srcKey = dupPageMatch[1];
      const customPages = await getCustomPagesList();
      const srcClone = customPages.find((c) => c && c.key === srcKey);
      if (!allowedAdminPageKeys.has(srcKey) && !srcClone) {
        return sendJson(res, { error: 'Source page not found.' }, 404);
      }
      const body = await readJsonBody(req);
      const sourceFile = srcClone
        ? srcClone.source_file
        : (defaultPagePaths[srcKey] === '/' ? 'index.html' : String(defaultPagePaths[srcKey] || '').replace(/^\/+/, ''));
      if (!sourceFile) return sendJson(res, { error: 'Could not determine source HTML file.' }, 400);

      const newLabel = String(body.label || `${srcClone ? srcClone.label : srcKey} (Copy)`).trim().slice(0, 120);
      const slugMap = await getPageSlugsMap();
      let newSlug = normalizeSlugPath(body.slug || `${srcKey}-copy`);
      if (!newSlug || newSlug === '/' || newSlug.startsWith('/api') || newSlug.startsWith('/insights/twm-admin') || newSlug.startsWith('/assets')) {
        return sendJson(res, { error: 'Please enter a valid, non-reserved URL slug (e.g. /shopify-offer).' }, 400);
      }
      // Ensure unique slug
      const usedSlugs = new Set(Object.values(slugMap).map((v) => normalizeSlugPath(v)));
      if (usedSlugs.has(newSlug)) {
        return sendJson(res, { error: `URL slug "${newSlug}" is already in use.` }, 409);
      }

      const newKey = `custom-${slugify(newSlug.replace(/^\/+/, ''))}-${crypto.randomBytes(2).toString('hex')}`;
      const now = utcNowIso();

      // Copy existing page_content overrides if present
      try {
        const { data: srcRow } = await supabase
          .from('page_content')
          .select('seo_title, seo_description, robots, canonical_url, schema_json, blocks')
          .eq('page_key', srcKey)
          .maybeSingle();
        if (srcRow) {
          await supabase.from('page_content').upsert(
            {
              page_key: newKey,
              seo_title: srcRow.seo_title || newLabel,
              seo_description: srcRow.seo_description || null,
              robots: srcRow.robots || 'index, follow',
              canonical_url: null,
              schema_json: srcRow.schema_json || null,
              blocks: Array.isArray(srcRow.blocks) ? srcRow.blocks : [],
              updated_by: user.username || 'admin',
              updated_at: now,
            },
            { onConflict: 'page_key' }
          );
        }
      } catch {}

      const newClone = {
        key: newKey,
        label: newLabel,
        source_key: srcClone ? srcClone.source_key : srcKey,
        source_file: sourceFile,
        url: newSlug,
        group: 'Cloned Pages',
        created_at: now,
      };
      customPages.unshift(newClone);
      slugMap[newKey] = newSlug;

      await Promise.all([
        supabase.from('settings').upsert({ key: 'custom_pages', value: JSON.stringify(customPages) }, { onConflict: 'key' }),
        supabase.from('settings').upsert({ key: 'page_slugs', value: JSON.stringify(slugMap) }, { onConflict: 'key' }),
      ]);

      return sendJson(res, { ok: true, page: newClone }, 201);
    }

    const adminPageMatch = path.match(/^\/api\/admin\/pages\/([a-z0-9-]+)$/);
    if (adminPageMatch) {
      const pageKey = adminPageMatch[1];
      if (!allowedAdminPageKeys.has(pageKey) && !pageKey.startsWith('custom-')) {
        return sendJson(res, { error: 'Unknown page key.' }, 404);
      }

      if (method === 'GET') {
        const [{ data: row, error }, slugMap] = await Promise.all([
          supabase
            .from('page_content')
            .select('page_key, seo_title, seo_description, robots, canonical_url, schema_json, blocks, updated_by, updated_at')
            .eq('page_key', pageKey)
            .maybeSingle(),
          getPageSlugsMap(),
        ]);
        if (error) throw error;
        return sendJson(res, { page: row || null, custom_slug: slugMap[pageKey] || '' });
      }

      if (method === 'PUT') {
        const body = await readJsonBody(req);
        // Handle custom URL slug (stored in public.settings.page_slugs)
        let savedCustomSlug = null;
        if (body.custom_slug !== undefined) {
          const slugMap = await getPageSlugsMap();
          const prevSlug = slugMap[pageKey] || '';
          const nextSlug = normalizeSlugPath(body.custom_slug);
          if (nextSlug) {
            if (pageKey === 'home') {
              return sendJson(res, { error: 'The Home page URL slug (/) cannot be changed.' }, 400);
            }
            if (nextSlug === '/' || nextSlug.startsWith('/api') || nextSlug.startsWith('/insights/twm-admin') || nextSlug.startsWith('/assets')) {
              return sendJson(res, { error: 'That URL slug is reserved by the system.' }, 400);
            }
            const collision = Object.entries(slugMap).find(([k, v]) => k !== pageKey && normalizeSlugPath(v) === nextSlug);
            if (collision) {
              return sendJson(res, { error: `That URL slug is already used by page "${collision[0]}".` }, 409);
            }
            slugMap[pageKey] = nextSlug;
            savedCustomSlug = nextSlug;
            // Optionally auto-create a 301 redirect from the old URL to the new custom slug
            if (body.auto_redirect !== false) {
              const oldPath = prevSlug && prevSlug !== nextSlug ? prevSlug : defaultPagePaths[pageKey];
              if (oldPath && oldPath !== '/' && oldPath !== nextSlug) {
                try {
                  await supabase.from('redirects').upsert(
                    {
                      from_path: normalizeSlugPath(oldPath),
                      to_url: nextSlug,
                      status_code: 301,
                      is_active: true,
                      note: `Auto-redirect from ${pageKey} slug update`,
                      updated_by: user.username || 'admin',
                      updated_at: utcNowIso(),
                    },
                    { onConflict: 'from_path' }
                  );
                } catch {}
              }
            }
          } else {
            delete slugMap[pageKey];
            savedCustomSlug = '';
          }
          await supabase
            .from('settings')
            .upsert({ key: 'page_slugs', value: JSON.stringify(slugMap) }, { onConflict: 'key' });
        }
        const seo_title = body.seo_title != null ? String(body.seo_title).trim().slice(0, 200) : null;
        const seo_description = body.seo_description != null ? String(body.seo_description).trim().slice(0, 400) : null;
        const rawRobots = String(body.robots || 'index, follow').trim();
        const robots = ALLOWED_ROBOTS.has(rawRobots) ? rawRobots : 'index, follow';
        const rawCanonical = body.canonical_url != null ? String(body.canonical_url).trim() : '';
        const canonical_url = rawCanonical ? sanitizePageHref(rawCanonical) : null;
        let schema_json = null;
        if (body.schema_json != null && String(body.schema_json).trim()) {
          const rawSchema = String(body.schema_json).trim().slice(0, 30000);
          try {
            JSON.parse(rawSchema);
            schema_json = rawSchema;
          } catch {
            return sendJson(res, { error: 'Schema JSON is invalid. Please fix syntax errors before saving.' }, 400);
          }
        }
        const rawBlocks = Array.isArray(body.blocks) ? body.blocks : [];
        const blocks = rawBlocks
          .slice(0, 500)
          .map((b) => {
            if (!b || typeof b !== 'object') return null;
            const type = b.type === 'link' ? 'link' : 'text';
            const selector = String(b.selector || '').trim().slice(0, 300);
            if (!selector) return null;
            if (type === 'link') {
              const out = {
                type: 'link',
                selector,
                tag: 'a',
                originalText: String(b.originalText ?? '').slice(0, 1000),
                originalHref: String(b.originalHref ?? '').slice(0, 500),
              };
              if (b.hidden === true) out.hidden = true;
              if (b.text !== undefined) out.text = String(b.text).trim().slice(0, 1000);
              if (b.href !== undefined) out.href = sanitizePageHref(b.href);
              return out;
            }
            const textOut = {
              type: 'text',
              selector,
              tag: String(b.tag || 'p').toLowerCase().slice(0, 10),
              original: String(b.original ?? '').slice(0, 4000),
              value: String(b.value ?? '').trim().slice(0, 4000),
            };
            if (b.hidden === true) textOut.hidden = true;
            return textOut;
          })
          .filter(Boolean);

        const now = utcNowIso();
        const payload = {
          page_key: pageKey,
          seo_title: seo_title || null,
          seo_description: seo_description || null,
          robots,
          canonical_url,
          schema_json,
          blocks,
          updated_by: user.username || 'admin',
          updated_at: now,
        };
        const { data: saved, error } = await supabase
          .from('page_content')
          .upsert(payload, { onConflict: 'page_key' })
          .select('page_key, seo_title, seo_description, robots, canonical_url, schema_json, blocks, updated_by, updated_at')
          .single();
        if (error) throw error;
        return sendJson(res, { ok: true, page: saved });
      }

      if (method === 'DELETE') {
        const { error } = await supabase.from('page_content').delete().eq('page_key', pageKey);
        if (error) throw error;
        if (qs.remove_clone === '1' && pageKey.startsWith('custom-')) {
          const [customPages, slugMap] = await Promise.all([getCustomPagesList(), getPageSlugsMap()]);
          const nextPages = customPages.filter((c) => c && c.key !== pageKey);
          delete slugMap[pageKey];
          await Promise.all([
            supabase.from('settings').upsert({ key: 'custom_pages', value: JSON.stringify(nextPages) }, { onConflict: 'key' }),
            supabase.from('settings').upsert({ key: 'page_slugs', value: JSON.stringify(slugMap) }, { onConflict: 'key' }),
          ]);
        }
        return sendJson(res, { ok: true });
      }
    }

    // ------------------------------------------------------------------
    // ADMIN 301 / 302 REDIRECTS ROUTES
    // ------------------------------------------------------------------
    const normalizeFromPath = (raw) => {
      let p = String(raw || '').trim();
      if (!p) return '';
      try {
        if (/^https?:\/\//i.test(p)) p = new URL(p).pathname;
      } catch {}
      p = p.split('?')[0].split('#')[0];
      if (!p.startsWith('/')) p = `/${p}`;
      p = p.replace(/\/+/g, '/');
      if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
      return p.toLowerCase().slice(0, 300);
    };

    if (path === '/api/admin/redirects' && method === 'GET') {
      const { data: rows, error } = await supabase
        .from('redirects')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw error;
      return sendJson(res, { redirects: rows || [] });
    }

    if (path === '/api/admin/redirects' && method === 'POST') {
      const body = await readJsonBody(req);
      const from_path = normalizeFromPath(body.from_path);
      const to_url = sanitizePageHref(body.to_url);
      const status_code = Number(body.status_code) === 302 ? 302 : 301;
      const is_active = body.is_active !== false;
      const note = String(body.note || '').trim().slice(0, 300);

      if (!from_path || from_path === '/') {
        return sendJson(res, { error: 'Please enter a valid old URL path (e.g. /old-page).' }, 400);
      }
      if (!to_url || to_url === '#') {
        return sendJson(res, { error: 'Please enter a valid destination URL (e.g. /new-page or https://...).' }, 400);
      }
      if (normalizeFromPath(to_url) === from_path && !/^https?:\/\//i.test(to_url)) {
        return sendJson(res, { error: 'From URL and To URL cannot be the same.' }, 400);
      }
      const now = utcNowIso();
      const { data: saved, error } = await supabase
        .from('redirects')
        .insert({
          from_path,
          to_url,
          status_code,
          is_active,
          note,
          updated_by: user.username || 'admin',
          created_at: now,
          updated_at: now,
        })
        .select('*')
        .single();
      if (error) {
        if (error.code === '23505') {
          return sendJson(res, { error: `A redirect from "${from_path}" already exists.` }, 409);
        }
        throw error;
      }
      return sendJson(res, { ok: true, redirect: saved }, 201);
    }

    const redirMatch = path.match(/^\/api\/admin\/redirects\/(\d+)$/);
    if (redirMatch) {
      const rid = Number(redirMatch[1]);
      if (method === 'PATCH') {
        const body = await readJsonBody(req);
        const updates = { updated_at: utcNowIso(), updated_by: user.username || 'admin' };
        if (body.from_path !== undefined) {
          const fp = normalizeFromPath(body.from_path);
          if (!fp || fp === '/') return sendJson(res, { error: 'Please enter a valid old URL path.' }, 400);
          updates.from_path = fp;
        }
        if (body.to_url !== undefined) {
          const tu = sanitizePageHref(body.to_url);
          if (!tu || tu === '#') return sendJson(res, { error: 'Please enter a valid destination URL.' }, 400);
          updates.to_url = tu;
        }
        if (body.status_code !== undefined) updates.status_code = Number(body.status_code) === 302 ? 302 : 301;
        if (body.is_active !== undefined) updates.is_active = Boolean(body.is_active);
        if (body.note !== undefined) updates.note = String(body.note || '').trim().slice(0, 300);

        const { data: saved, error } = await supabase
          .from('redirects')
          .update(updates)
          .eq('id', rid)
          .select('*')
          .single();
        if (error) {
          if (error.code === '23505') {
            return sendJson(res, { error: 'A redirect with that From URL already exists.' }, 409);
          }
          return sendJson(res, { error: 'Redirect not found.' }, 404);
        }
        return sendJson(res, { ok: true, redirect: saved });
      }
      if (method === 'DELETE') {
        const { error } = await supabase.from('redirects').delete().eq('id', rid);
        if (error) throw error;
        return sendJson(res, { ok: true });
      }
    }

    // ------------------------------------------------------------------
    // ADMIN SITEMAP.XML & ROBOTS.TXT ROUTES (stored in public.settings)
    // ------------------------------------------------------------------
    const defaultRobotsTxt = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /insights/twm-admin/',
      'Disallow: /api/',
      '',
      'Sitemap: https://www.thinkwithm.com/sitemap.xml',
    ].join('\n');

    if (path === '/api/admin/seo-files' && method === 'GET') {
      const settings = await getSettingsMap(supabase);
      let publishedPostCount = 0;
      let noindexPageCount = 0;
      try {
        const [{ count: pc }, { count: nc }] = await Promise.all([
          supabase.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'published'),
          supabase.from('page_content').select('page_key', { count: 'exact', head: true }).ilike('robots', '%noindex%'),
        ]);
        publishedPostCount = pc || 0;
        noindexPageCount = nc || 0;
      } catch {}
      return sendJson(res, {
        seo_files: {
          robots_txt: settings.robots_txt || defaultRobotsTxt,
          default_robots_txt: defaultRobotsTxt,
          sitemap_mode: settings.sitemap_mode === 'custom' ? 'custom' : 'auto',
          sitemap_base_url: settings.sitemap_base_url || settings.site_url || 'https://www.thinkwithm.com',
          sitemap_extra_urls: settings.sitemap_extra_urls || '',
          sitemap_custom_xml: settings.sitemap_custom_xml || '',
          llms_mode: settings.llms_mode === 'custom' ? 'custom' : 'auto',
          llms_custom_txt: settings.llms_custom_txt || '',
        },
        stats: {
          static_pages: 15,
          published_posts: publishedPostCount,
          noindex_excluded: noindexPageCount,
        },
      });
    }

    if (path === '/api/admin/seo-files' && method === 'PUT') {
      const body = await readJsonBody(req);
      const robots_txt = String(body.robots_txt ?? '').trim().slice(0, 10000);
      const sitemap_mode = body.sitemap_mode === 'custom' ? 'custom' : 'auto';
      const sitemap_base_url = String(body.sitemap_base_url || 'https://www.thinkwithm.com').trim().replace(/\/+$/, '').slice(0, 300);
      const sitemap_extra_urls = String(body.sitemap_extra_urls ?? '').trim().slice(0, 20000);
      const sitemap_custom_xml = String(body.sitemap_custom_xml ?? '').trim().slice(0, 200000);
      const llms_mode = body.llms_mode === 'custom' ? 'custom' : 'auto';
      const llms_custom_txt = String(body.llms_custom_txt ?? '').trim().slice(0, 100000);

      if (sitemap_mode === 'custom' && sitemap_custom_xml && !sitemap_custom_xml.includes('<urlset')) {
        return sendJson(res, { error: 'Custom sitemap XML must contain a valid <urlset> root element.' }, 400);
      }

      const entries = [
        ['robots_txt', robots_txt],
        ['sitemap_mode', sitemap_mode],
        ['sitemap_base_url', sitemap_base_url],
        ['sitemap_extra_urls', sitemap_extra_urls],
        ['sitemap_custom_xml', sitemap_custom_xml],
        ['llms_mode', llms_mode],
        ['llms_custom_txt', llms_custom_txt],
      ];
      for (const [key, value] of entries) {
        const { error } = await supabase.from('settings').upsert({ key, value }, { onConflict: 'key' });
        if (error) throw error;
      }
      return sendJson(res, { ok: true });
    }

    // ------------------------------------------------------------------
    // ADMIN EMAIL DATA (SEO AUDIT LEADS) ROUTES
    // ------------------------------------------------------------------
    if (path === '/api/admin/email-leads' && method === 'GET') {
      const search = (qs.q || '').trim();
      const page = Math.max(1, parseInt(qs.page || '1', 10) || 1);
      const limit = Math.max(1, Math.min(100, parseInt(qs.limit || '25', 10) || 25));

      let query = supabase.from('email_leads').select('*', { count: 'exact' });
      if (search) {
        const safe = search.replace(/[%_,]/g, ' ');
        query = query.or(`email.ilike.%${safe}%,website_url.ilike.%${safe}%`);
      }
      query = query.order('created_at', { ascending: false });
      const from = (page - 1) * limit;
      const to = from + limit - 1;
      const { data: rows, count, error } = await query.range(from, to);
      if (error) throw error;
      const total = count || 0;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      return sendJson(res, {
        leads: rows || [],
        total,
        pagination: {
          page: Math.min(page, totalPages),
          limit,
          total,
          total_pages: totalPages,
          has_prev: page > 1,
          has_next: page < totalPages,
        },
      });
    }

    if (path === '/api/admin/email-leads/export' && method === 'GET') {
      const { data: rows, error } = await supabase
        .from('email_leads')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      const csvEsc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const header = ['ID', 'Date', 'Email', 'Website URL', 'SEO Score', 'Errors', 'Warnings', 'Passed', 'Source'];
      const lines = [
        header.join(','),
        ...(rows || []).map((r) =>
          [r.id, r.created_at, r.email, r.website_url, r.seo_score, r.errors_count, r.warnings_count, r.passed_count, r.source]
            .map(csvEsc).join(',')
        ),
      ];
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="thinkwithm-email-data.csv"');
      res.end(lines.join('\n'));
      return;
    }

    const emailLeadMatch = path.match(/^\/api\/admin\/email-leads\/(\d+)$/);
    if (emailLeadMatch && method === 'DELETE') {
      const lid = Number(emailLeadMatch[1]);
      const { error } = await supabase.from('email_leads').delete().eq('id', lid);
      if (error) throw error;
      return sendJson(res, { ok: true });
    }

    return sendJson(res, { error: 'Endpoint not found.' }, 404);
  } catch (err) {
    const status = Number(err.status) || 500;
    return sendJson(res, { error: err.message || 'Internal server error.' }, status);
  }
}
