/**
 * ThinkWithM — Server-Side SEO Injector for /insights/<slug> on Vercel
 * Reads blog-post.html, queries Supabase Postgres, and injects dynamic
 * <title>, meta description/keywords, robots, canonical, OG tags, & JSON-LD.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  escapeHtml,
  formatPost,
  getSettingsMap,
  getSupabase,
  POST_SELECT_LIST,
  promoteScheduledPosts,
} from './_lib/core.js';

export default async function handler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const slug = String(url.searchParams.get('slug') || '').trim().replace(/^\/+|\/+$/g, '');

  const templatePath = path.join(process.cwd(), 'blog-post.html');
  let html = await fs.readFile(templatePath, 'utf8');

  try {
    const supabase = getSupabase();
    await promoteScheduledPosts(supabase);

    const [{ data: row }, settings] = await Promise.all([
      supabase
        .from('posts')
        .select(POST_SELECT_LIST)
        .eq('slug', slug)
        .eq('status', 'published')
        .maybeSingle(),
      getSettingsMap(supabase),
    ]);

    if (row) {
      const post = formatPost(row, false);
      const siteUrl = (process.env.SITE_URL || settings.site_url || 'https://thinkwithm.com').replace(/\/+$/, '');
      const seoTitle = post.seo_title || `${post.title} — ThinkWithM`;
      const seoDesc = post.seo_description || post.excerpt || '';
      const rawOg = post.og_image || post.featured_image || '';
      const ogAbs = rawOg && rawOg.startsWith('/') ? `${siteUrl}${rawOg}` : rawOg;
      const canonical = post.canonical_url || `${siteUrl}/insights/${post.slug}`;
      const ldJson = {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: post.title,
        description: seoDesc,
        author: { '@type': 'Person', name: post.author },
        datePublished: post.published_at || post.created_at,
        dateModified: post.updated_at,
        mainEntityOfPage: canonical,
        publisher: { '@type': 'Organization', name: 'ThinkWithM' },
      };
      if (ogAbs) ldJson.image = ogAbs;

      const seoBlock = [
        `<title>${escapeHtml(seoTitle)}</title>`,
        `<meta name="description" content="${escapeHtml(seoDesc)}" />`,
        `<meta name="keywords" content="${escapeHtml(post.seo_keywords)}" />`,
        `<meta name="robots" content="${escapeHtml(post.robots)}" />`,
        `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
        `<meta property="og:type" content="article" />`,
        `<meta property="og:title" content="${escapeHtml(seoTitle)}" />`,
        `<meta property="og:description" content="${escapeHtml(seoDesc)}" />`,
        `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
        ogAbs ? `<meta property="og:image" content="${escapeHtml(ogAbs)}" />` : '',
        `<meta name="twitter:card" content="summary_large_image" />`,
        `<script type="application/ld+json">${JSON.stringify(ldJson)}</script>`,
        `<script>window.__TWM_INITIAL_SLUG__ = ${JSON.stringify(slug)};</script>`,
      ]
        .filter(Boolean)
        .join('\n  ');

      html = html.replace('<!-- TWM_SEO_META -->', seoBlock);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
      res.end(html);
      return;
    }
  } catch (err) {
    console.error('[blog-page SSR]', err.message);
  }

  const notFoundMeta = [
    '<title>Article Not Found — ThinkWithM</title>',
    '<meta name="robots" content="noindex, nofollow" />',
    `<script>window.__TWM_INITIAL_SLUG__ = ${JSON.stringify(slug)};</script>`,
  ].join('\n  ');
  html = html.replace('<!-- TWM_SEO_META -->', notFoundMeta);
  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(html);
}
