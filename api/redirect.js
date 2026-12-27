/**
 * ThinkWithM Dynamic 301/302 Redirect & Custom Page Slug Handler (Vercel Serverless)
 * Invoked when no static file or explicit route matches a requested path:
 *   1. Checks custom page URL slugs stored in public.settings (`page_slugs`) -> serves HTML (HTTP 200)
 *   2. Checks dynamic redirects stored in public.redirects -> returns HTTP 301/302
 *   3. Otherwise returns a clean 404 page
 */
import fs from 'node:fs';
import path from 'node:path';
import { escapeHtml, getSettingsMap, getSupabase } from './_lib/core.js';

const PAGE_KEY_FILES = {
  home: 'index.html',
  about: 'about.html',
  consulting: 'consulting.html',
  services: 'services.html',
  shopify: 'shopify-website-development.html',
  wordpress: 'wordpress-website-development.html',
  'ai-website': 'ai-website-development.html',
  'ai-seo': 'ai-seo.html',
  course: 'course.html',
  corporate: 'corporate.html',
  'seo-audit': 'free-seo-audit.html',
  insights: 'insights.html',
  contact: 'contact.html',
  privacy: 'privacy.html',
  terms: 'terms.html',
};

function normalizePath(raw) {
  let p = String(raw || '/').trim();
  p = p.split('?')[0].split('#')[0];
  if (!p.startsWith('/')) p = `/${p}`;
  p = p.replace(/\/+/g, '/');
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p.toLowerCase();
}

function send404(res, reqPath) {
  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
  res.end(`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Page Not Found — ThinkWithM</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#F7F7F7;color:#000;margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;}
    .card{background:#fff;border:2px solid #000;border-radius:20px;max-width:480px;width:100%;padding:32px;text-align:center;box-shadow:0 12px 32px rgba(0,0,0,.08);}
    .code{display:inline-block;background:#FFCC00;color:#000;font-weight:800;font-size:12px;padding:4px 12px;border-radius:999px;margin-bottom:12px;}
    h1{margin:0 0 8px;font-size:24px;}
    p{color:#555;font-size:14px;line-height:1.5;margin:0 0 20px;word-break:break-word;}
    a{display:inline-block;background:#000;color:#FFCC00;text-decoration:none;font-weight:800;font-size:13px;padding:12px 22px;border-radius:12px;}
  </style>
</head>
<body>
  <div class="card">
    <div class="code">404</div>
    <h1>Page not found</h1>
    <p>We couldn't find <strong>${escapeHtml(reqPath)}</strong>.</p>
    <a href="/">Back to Home</a>
  </div>
</body>
</html>`);
}

export default async function handler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const rawPath = url.searchParams.get('path') || url.pathname || '/';
  const normalized = normalizePath(rawPath);

  try {
    const supabase = getSupabase();

    // 1. Check custom page slugs & cloned custom pages (serve HTML with HTTP 200)
    const settings = await getSettingsMap(supabase);
    let customPages = [];
    if (settings.custom_pages) {
      try {
        const parsed = JSON.parse(settings.custom_pages);
        if (Array.isArray(parsed)) customPages = parsed;
      } catch {}
    }
    const customPageByKey = {};
    for (const cp of customPages) {
      if (cp && cp.key && cp.source_file) customPageByKey[cp.key] = cp;
    }

    if (settings.page_slugs) {
      let slugMap = {};
      try { slugMap = JSON.parse(settings.page_slugs) || {}; } catch {}
      for (const [pageKey, customSlug] of Object.entries(slugMap)) {
        const cp = customPageByKey[pageKey];
        const targetFile = PAGE_KEY_FILES[pageKey] || (cp && cp.source_file);
        if (!targetFile || !customSlug) continue;
        if (normalizePath(customSlug) === normalized) {
          const fullPath = path.join(process.cwd(), targetFile);
          if (fs.existsSync(fullPath)) {
            let html = fs.readFileSync(fullPath, 'utf8');
            // Inject <base href="/"> if custom slug is nested (so relative css/js/assets resolve cleanly)
            if (normalized.split('/').length > 2 && !/<base\b/i.test(html)) {
              html = html.replace(/<head[^>]*>/i, (m) => `${m}\n  <base href="/" />`);
            }
            // Replace data-page so cloned pages load their own independent overrides
            if (cp) {
              html = html.replace(/data-page="[^"]*"/i, `data-page="${escapeHtml(pageKey)}"`);
            }
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
            res.end(html);
            return;
          }
        }
      }
    }

    // 2. Check dynamic 301 / 302 redirects
    const candidates = normalized === '/' ? ['/'] : [normalized, `${normalized}/`];
    const { data: rows, error } = await supabase
      .from('redirects')
      .select('from_path, to_url, status_code, is_active')
      .in('from_path', candidates)
      .eq('is_active', true)
      .limit(1);

    if (!error && rows && rows.length > 0) {
      const rule = rows[0];
      const target = String(rule.to_url || '').trim();
      if (target && !/^(javascript|vbscript|data):/i.test(target)) {
        const code = rule.status_code === 302 ? 302 : 301;
        res.statusCode = code;
        res.setHeader('Location', target);
        res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
        res.end();
        return;
      }
    }
  } catch {
    // Fall through to clean 404 if Supabase is unavailable
  }

  send404(res, normalized);
}
