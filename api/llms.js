/**
 * ThinkWithM Dynamic llms.txt Generator (/llms.txt)
 * Helps AI engines (ChatGPT, Claude, Perplexity, Gemini) understand ThinkWithM's
 * offerings, pages, and published Insights articles.
 */
import { getSettingsMap, getSupabase } from './_lib/core.js';

const STATIC_PAGES = [
  { key: 'home', path: '/', title: 'Home', desc: 'ThinkWithM — Digital Marketing Training, Consulting & Growth Agency in Ahmedabad, India.' },
  { key: 'about', path: '/about.html', title: 'About & Founder', desc: 'About ThinkWithM and founder Mukesh Singh Chouhan (14+ years in digital marketing).' },
  { key: 'consulting', path: '/consulting.html', title: 'Business Growth & Consulting', desc: 'Turn business chaos into structured digital growth with senior strategic oversight.' },
  { key: 'services', path: '/services.html', title: 'Digital Marketing Services', desc: 'Strategy-led SEO, PPC, Social Media, Content, Lead Generation, and GA4 Analytics.' },
  { key: 'shopify', path: '/shopify-website-development.html', title: 'Shopify Web Development', desc: 'High-converting custom Shopify stores built to scale e-commerce revenue.' },
  { key: 'wordpress', path: '/wordpress-website-development.html', title: 'WordPress Web Development', desc: 'Fast, secure, and SEO-ready bespoke WordPress business websites.' },
  { key: 'ai-website', path: '/ai-website-development.html', title: 'AI Web Development', desc: 'Intelligent web experiences with AI chatbots, personalisation, and automation.' },
  { key: 'ai-seo', path: '/ai-seo.html', title: 'AI SEO', desc: 'Search visibility across Google AI Overviews, ChatGPT, Perplexity, and generative search.' },
  { key: 'course', path: '/course.html', title: 'Digital Marketing Training', desc: 'Hands-on digital marketing course with live projects and career mentorship.' },
  { key: 'corporate', path: '/corporate.html', title: 'Corporate Training', desc: 'Customised digital marketing workshops for corporate teams and institutions.' },
  { key: 'seo-audit', path: '/free-seo-audit.html', title: 'Free SEO Audit', desc: 'Instant website SEO audit tool checking 18 technical, on-page, and AI SEO signals.' },
  { key: 'insights', path: '/insights', title: 'Knowledge Hub (Insights)', desc: 'Practical articles, guides, and digital marketing insights from ThinkWithM.' },
  { key: 'contact', path: '/contact.html', title: 'Contact & Enquiries', desc: 'Connect with ThinkWithM — hello@thinkwithm.com | Ahmedabad, Gujarat, India.' },
];

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');

  let baseUrl = 'https://www.thinkwithm.com';
  let settings = {};
  let pageSlugs = {};
  let noindexKeys = new Set();
  let posts = [];

  try {
    const supabase = getSupabase();
    settings = await getSettingsMap(supabase);
    if (settings.sitemap_base_url || settings.site_url) {
      baseUrl = String(settings.sitemap_base_url || settings.site_url).trim().replace(/\/+$/, '');
    }
    if (settings.llms_mode === 'custom' && settings.llms_custom_txt && settings.llms_custom_txt.trim()) {
      res.statusCode = 200;
      res.end(`${settings.llms_custom_txt.trim()}\n`);
      return;
    }
    if (settings.page_slugs) {
      try { pageSlugs = JSON.parse(settings.page_slugs) || {}; } catch {}
    }

    const [pagesRes, postsRes] = await Promise.all([
      supabase.from('page_content').select('page_key, robots'),
      supabase
        .from('posts')
        .select('title, slug, excerpt, robots')
        .eq('status', 'published')
        .order('published_at', { ascending: false })
        .limit(50),
    ]);
    if (!pagesRes.error && Array.isArray(pagesRes.data)) {
      for (const p of pagesRes.data) {
        if (/noindex/i.test(String(p.robots || ''))) noindexKeys.add(p.page_key);
      }
    }
    if (!postsRes.error && Array.isArray(postsRes.data)) {
      posts = postsRes.data.filter((p) => p.slug && !/noindex/i.test(String(p.robots || '')));
    }
  } catch {
    // Emit clean static fallback if Supabase is briefly unavailable
  }

  const lines = [
    '# ThinkWithM',
    '',
    '> Marketing. Mindset. Mastery. ThinkWithM simplifies digital marketing, empowers individuals with practical training, builds high-converting Shopify, WordPress, and AI websites, and helps businesses achieve sustainable growth.',
    '',
    `- Website: ${baseUrl}`,
    '- Email: hello@thinkwithm.com',
    '- Location: Ahmedabad, Gujarat, India',
    `- Sitemap: ${baseUrl}/sitemap.xml`,
    '',
    '## Core Pages & Services',
    '',
  ];

  for (const p of STATIC_PAGES) {
    if (noindexKeys.has(p.key)) continue;
    const customPath = pageSlugs[p.key] && String(pageSlugs[p.key]).trim();
    const finalPath = customPath ? (customPath.startsWith('/') ? customPath : `/${customPath}`) : p.path;
    lines.push(`- [${p.title}](${baseUrl}${finalPath}): ${p.desc}`);
  }

  if (settings.custom_pages) {
    try {
      const customPages = JSON.parse(settings.custom_pages);
      if (Array.isArray(customPages)) {
        for (const cp of customPages) {
          if (!cp || !cp.key || noindexKeys.has(cp.key)) continue;
          const cpPath = (pageSlugs[cp.key] || cp.url || '').trim();
          if (!cpPath) continue;
          lines.push(`- [${cp.label || cp.key}](${baseUrl}${cpPath.startsWith('/') ? cpPath : `/${cpPath}`})`);
        }
      }
    } catch {}
  }

  if (posts.length > 0) {
    lines.push('', '## Latest Insights Articles', '');
    for (const post of posts) {
      const summary = post.excerpt ? `: ${String(post.excerpt).replace(/\s+/g, ' ').trim()}` : '';
      lines.push(`- [${post.title}](${baseUrl}/insights/${encodeURIComponent(post.slug)})${summary}`);
    }
  }

  res.statusCode = 200;
  res.end(`${lines.join('\n')}\n`);
}
