/**
 * ThinkWithM Dynamic 301/302 Redirect Handler (Vercel Serverless)
 * Invoked only when no static file or explicit route matches a requested path.
 */
import { escapeHtml, getSupabase } from './_lib/core.js';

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
    // Fall through to clean 404 if Supabase is unavailable or migration not yet run
  }

  send404(res, normalized);
}
