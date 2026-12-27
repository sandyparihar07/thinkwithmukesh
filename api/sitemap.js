/**
 * ThinkWithM Dynamic Sitemap Generator (/sitemap.xml)
 * Auto-includes all public pages (excluding any set to noindex in page_content)
 * and all published blog posts from Supabase, with optional admin customisation.
 */
import { escapeHtml, getSettingsMap, getSupabase } from './_lib/core.js';

const STATIC_PAGES = [
  { key: 'home', path: '/', priority: '1.0', changefreq: 'weekly' },
  { key: 'about', path: '/about.html', priority: '0.8', changefreq: 'monthly' },
  { key: 'consulting', path: '/consulting.html', priority: '0.9', changefreq: 'monthly' },
  { key: 'services', path: '/services.html', priority: '0.9', changefreq: 'monthly' },
  { key: 'shopify', path: '/shopify-website-development.html', priority: '0.9', changefreq: 'monthly' },
  { key: 'wordpress', path: '/wordpress-website-development.html', priority: '0.9', changefreq: 'monthly' },
  { key: 'ai-website', path: '/ai-website-development.html', priority: '0.9', changefreq: 'monthly' },
  { key: 'ai-seo', path: '/ai-seo.html', priority: '0.9', changefreq: 'monthly' },
  { key: 'course', path: '/course.html', priority: '0.9', changefreq: 'monthly' },
  { key: 'corporate', path: '/corporate.html', priority: '0.8', changefreq: 'monthly' },
  { key: 'seo-audit', path: '/free-seo-audit.html', priority: '0.8', changefreq: 'monthly' },
  { key: 'insights', path: '/insights', priority: '0.9', changefreq: 'daily' },
  { key: 'contact', path: '/contact.html', priority: '0.8', changefreq: 'monthly' },
  { key: 'privacy', path: '/privacy.html', priority: '0.3', changefreq: 'yearly' },
  { key: 'terms', path: '/terms.html', priority: '0.3', changefreq: 'yearly' },
];

function toIsoDate(val) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

function xmlEscape(str) {
  return escapeHtml(String(str || '')).replace(/&#39;/g, '&apos;');
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');

  let baseUrl = 'https://www.thinkwithm.com';
  let settings = {};
  let pageOverrides = {};
  let posts = [];

  try {
    const supabase = getSupabase();
    settings = await getSettingsMap(supabase);
    if (settings.sitemap_base_url) {
      baseUrl = String(settings.sitemap_base_url).trim().replace(/\/+$/, '');
    } else if (settings.site_url) {
      baseUrl = String(settings.site_url).trim().replace(/\/+$/, '');
    }

    // If admin chose Custom XML mode, serve their custom XML directly
    if (settings.sitemap_mode === 'custom' && settings.sitemap_custom_xml && settings.sitemap_custom_xml.trim()) {
      res.statusCode = 200;
      res.end(settings.sitemap_custom_xml.trim());
      return;
    }

    // Fetch page SEO overrides (robots + updated_at) & published blog posts in parallel
    const [pagesRes, postsRes] = await Promise.all([
      supabase.from('page_content').select('page_key, robots, updated_at'),
      supabase
        .from('posts')
        .select('slug, published_at, updated_at, robots')
        .eq('status', 'published')
        .order('published_at', { ascending: false })
        .limit(1000),
    ]);

    if (!pagesRes.error && Array.isArray(pagesRes.data)) {
      for (const p of pagesRes.data) {
        pageOverrides[p.page_key] = p;
      }
    }
    if (!postsRes.error && Array.isArray(postsRes.data)) {
      posts = postsRes.data;
    }
  } catch {
    // Gracefully emit static sitemap if Supabase is briefly unavailable
  }

  const urls = [];
  const today = new Date().toISOString().split('T')[0];
  let pageSlugs = {};
  if (settings.page_slugs) {
    try { pageSlugs = JSON.parse(settings.page_slugs) || {}; } catch {}
  }

  for (const p of STATIC_PAGES) {
    const ov = pageOverrides[p.key];
    if (ov && /noindex/i.test(String(ov.robots || ''))) continue;
    const customSlug = pageSlugs[p.key] && String(pageSlugs[p.key]).trim();
    const finalPath = customSlug ? (customSlug.startsWith('/') ? customSlug : `/${customSlug}`) : p.path;
    urls.push({
      loc: `${baseUrl}${finalPath}`,
      lastmod: (ov && toIsoDate(ov.updated_at)) || today,
      changefreq: p.changefreq,
      priority: p.priority,
    });
  }

  // Include cloned custom pages
  if (settings.custom_pages) {
    try {
      const customPages = JSON.parse(settings.custom_pages);
      if (Array.isArray(customPages)) {
        for (const cp of customPages) {
          if (!cp || !cp.key) continue;
          const ov = pageOverrides[cp.key];
          if (ov && /noindex/i.test(String(ov.robots || ''))) continue;
          const cpSlug = (pageSlugs[cp.key] || cp.url || '').trim();
          if (!cpSlug) continue;
          urls.push({
            loc: `${baseUrl}${cpSlug.startsWith('/') ? cpSlug : `/${cpSlug}`}`,
            lastmod: (ov && toIsoDate(ov.updated_at)) || toIsoDate(cp.created_at) || today,
            changefreq: 'monthly',
            priority: '0.8',
          });
        }
      }
    } catch {}
  }

  for (const post of posts) {
    if (!post.slug) continue;
    if (/noindex/i.test(String(post.robots || ''))) continue;
    urls.push({
      loc: `${baseUrl}/insights/${encodeURIComponent(post.slug)}`,
      lastmod: toIsoDate(post.updated_at || post.published_at) || today,
      changefreq: 'weekly',
      priority: '0.7',
    });
  }

  // Append any extra URLs configured by admin (one per line)
  const extraRaw = String(settings.sitemap_extra_urls || '');
  const seenLocs = new Set(urls.map((u) => u.loc));
  for (const line of extraRaw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const loc = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `${baseUrl}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
    if (seenLocs.has(loc)) continue;
    seenLocs.add(loc);
    urls.push({
      loc,
      lastmod: today,
      changefreq: 'monthly',
      priority: '0.6',
    });
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (u) => `  <url>
    <loc>${xmlEscape(u.loc)}</loc>
    <lastmod>${xmlEscape(u.lastmod)}</lastmod>
    <changefreq>${xmlEscape(u.changefreq)}</changefreq>
    <priority>${xmlEscape(u.priority)}</priority>
  </url>`
    ),
    '</urlset>',
  ].join('\n');

  res.statusCode = 200;
  res.end(xml);
}
